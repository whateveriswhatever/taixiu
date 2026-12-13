# Thiết Kế Chi Tiết Dịch Vụ Realtime Gateway (Realtime Service)

Tài liệu này dựa trên kiến trúc hệ thống tại [system-design.md](file:///home/admin/taixiu/architecture/system-design.md), chi tiết hóa thiết kế, giao thức và giải pháp kỹ thuật cho **Realtime Service (Port 8004)** trong hệ sinh thái Microservices Game Tài Xỉu trực tuyến.

---

## 1. Mục Tiêu & Yêu Cầu Thiết Kế

### 1.1 Mục tiêu hệ thống
- **Quản lý kết nối quy mô lớn**: Duy trì đồng thời hàng chục ngàn kết nối WebSocket (`10,000+ CCU`) từ Web (React/Vue/Phaser) và Mobile (Flutter/React Native).
- **Độ trễ cực thấp (Sub-100ms Latency)**: Đảm bảo thời gian lan truyền (broadcast) nhịp đếm ngược và kết quả xí ngầu đến người chơi gần như tức thì.
- **Phân tách hoàn toàn (Decoupled Architecture)**: Realtime Service đóng vai trò Gateway phân phối thông điệp (Event Dispatcher/Broadcaster). Service không truy vấn trực tiếp cơ sở dữ liệu giao dịch của Game Service hay Wallet Service, mà tiêu thụ sự kiện thông qua **Redis Pub/Sub Event Bus**.
- **Mở rộng ngang linh hoạt (Horizontal Scalability)**: Cho phép tăng số lượng Realtime Pods/Instances tự do đằng sau Nginx/Envoy API Gateway mà không làm mất thông điệp nhờ Redis Backplane.
- **Hỗ trợ người chơi đa chế độ (Dual Player Mode)**: Khách vãng lai chưa đăng nhập vẫn có thể xem luồng cược và lắc đĩa (Anonymous Watcher), trong khi người chơi đăng nhập (Authenticated Player) nhận thêm thông báo kết quả vé cược cá nhân và biến động số dư tức thời.

---

## 2. Sơ Đồ Kiến Trúc Realtime Service

```mermaid
flowchart TD
    subgraph Clients["Tầng Thiết Bị Người Dùng"]
        Client1["Web Player A (Authenticated)"]
        Client2["Web Player B (Authenticated)"]
        Client3["Mobile Player C (Anonymous Watcher)"]
    end

    subgraph LoadBalancer["Tầng API Gateway & Reverse Proxy"]
        NginxGateway["Nginx / Envoy Gateway\n(WebSocket Upgrade /ws)"]
    end

    subgraph RealtimeCluster["Cụm Dịch Vụ Realtime Service (Port 8004)"]
        subgraph Pod1["Realtime Instance #1"]
            ConnMgr1["Connection Manager\n- 5,000 WebSockets\n- User/Room Mappings"]
            Sub1["Redis Async Subscriber\n(Broadcast & User Channels)"]
            WSHandler1["WebSocket Handler\n(Ping/Pong & Chat)"]
        end

        subgraph Pod2["Realtime Instance #2"]
            ConnMgr2["Connection Manager\n- 5,000 WebSockets\n- User/Room Mappings"]
            Sub2["Redis Async Subscriber\n(Broadcast & User Channels)"]
            WSHandler2["WebSocket Handler\n(Ping/Pong & Chat)"]
        end
    end

    subgraph EventBackplane["Tầng Phân Phối Sự Kiện (Event Bus)"]
        RedisBus[("Redis Cluster / Redis PubSub\n- taixiu:events:broadcast\n- taixiu:events:user:{id}\n- taixiu:events:admin")]
    end

    subgraph UpstreamServices["Dịch Vụ Nghiệp Vụ Phát Sự Kiện"]
        GameSvc["Game Engine Service\n(Phát Round, Ticks, Kết Quả)"]
        WalletSvc["Wallet Service\n(Phát Biến Động Số Dư)"]
    end

    Clients -->|WSS Connection| NginxGateway
    NginxGateway -->|Sticky / Round-Robin| Pod1
    NginxGateway -->|Sticky / Round-Robin| Pod2

    GameSvc -->|Publish Event| RedisBus
    WalletSvc -->|Publish Event| RedisBus

    RedisBus -->|Fanout Pub/Sub| Sub1
    RedisBus -->|Fanout Pub/Sub| Sub2

    Sub1 --> ConnMgr1 --> Client1
    Sub1 --> ConnMgr1 --> Client2
    Sub2 --> ConnMgr2 --> Client3
```

---

## 3. Vòng Đời Kết Nối WebSocket (Connection Lifecycle)

```mermaid
stateDiagram-v2
    [*] --> HANDSHAKE: Client gửi yêu cầu HTTP Upgrade WebSocket (/ws?token=...)
    HANDSHAKE --> TOKEN_VALIDATION: Kiểm tra JWT Token (nếu có)
    
    state TOKEN_VALIDATION {
        [*] --> CheckQueryToken: Đọc tham số query 'token'
        CheckQueryToken --> ValidToken: Token hợp lệ -> Đánh dấu Authenticated (Gán User ID)
        CheckQueryToken --> NoTokenOrInvalid: Không token -> Chế độ Guest/Anonymous
    }

    TOKEN_VALIDATION --> CONNECTED: Chấp thuận kết nối (Accept Connection)
    
    state CONNECTED {
        [*] --> SendWelcome: Server gửi gói tin WELCOME (Server Time, Room State)
        SendWelcome --> IDLE: Sẵn sàng nhận/gửi thông điệp
        
        IDLE --> HandlePing: Client gửi PING -> Server gửi PONG
        IDLE --> HandleAuth: Khách gửi gói tin AUTH sau khi kết nối -> Nâng cấp thành Authenticated
        IDLE --> HandleChat: Người chơi gửi tin nhắn bàn chơi -> Broadcast chat
        IDLE --> ReceiveEvent: Redis gửi sự kiện cược/lắc -> Push xuống Client
    }

    CONNECTED --> DISCONNECTING: Client đóng tab / mất mạng / quá thời gian Heartbeat
    DISCONNECTING --> CLEANUP: Xóa khỏi Room, xóa User Mapping, giảm chỉ số Online
    CLEANUP --> [*]
```

---

## 4. Chuẩn Giao Thức Trao Đổi Thông Điệp (JSON Messaging Protocol)

Tất cả các gói tin trao đổi qua WebSocket đều được đóng gói theo định dạng envelope JSON chuẩn:

```json
{
  "event": "<TÊN_SỰ_KIỆN>",
  "timestamp": "2026-11-10T19:15:00.000000+00:00",
  "data": { ... }
}
```

### 4.1 Chi tiết các sự kiện từ Server gửi xuống Client (Server-to-Client)

#### 1. `CONNECTED` (Chào mừng khi kết nối thành công)
```json
{
  "event": "CONNECTED",
  "timestamp": "2026-11-10T19:15:00Z",
  "data": {
    "connection_id": "conn_f8a920b1_93b2",
    "authenticated": true,
    "user_id": 101,
    "username": "player_pro_99",
    "room": "taixiu_main",
    "server_time": "2026-11-10T19:15:00Z"
  }
}
```

#### 2. `ROUND_START` (Bắt đầu phiên cược mới)
Phát khi Game Engine khởi tạo phiên với chuỗi băm Provably Fair cam kết.
```json
{
  "event": "ROUND_START",
  "timestamp": "2026-11-10T19:15:05Z",
  "data": {
    "round_id": 100452,
    "status": "BETTING",
    "betting_duration_seconds": 35,
    "time_remaining": 35,
    "server_seed_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "client_seed": "taixiu_client_seed_v1",
    "total_tai_amount": 0,
    "total_xiu_amount": 0,
    "total_bets_count": 0
  }
}
```

#### 3. `COUNTDOWN_TICK` (Nhịp đếm ngược mỗi giây)
Giúp đồng bộ kim đồng hồ giao diện Web/Mobile chính xác tới từng giây.
```json
{
  "event": "COUNTDOWN_TICK",
  "timestamp": "2026-11-10T19:15:20Z",
  "data": {
    "round_id": 100452,
    "status": "BETTING",
    "time_remaining": 20,
    "total_tai_amount": 145000000,
    "total_xiu_amount": 162500000,
    "total_bets_count": 87
  }
}
```

#### 4. `BET_UPDATE` (Cập nhật khi có lượt cược mới nhảy số)
Phát khi có người chơi đặt cược thành công để bảng tiền hai bên Tài/Xỉu cập nhật động.
```json
{
  "event": "BET_UPDATE",
  "timestamp": "2026-11-10T19:15:21Z",
  "data": {
    "round_id": 100452,
    "bet_type": "TAI",
    "added_amount": 500000,
    "total_tai_amount": 145500000,
    "total_xiu_amount": 162500000,
    "total_bets_count": 88
  }
}
```

#### 5. `ROUND_SHAKING` (Đóng cược & Bắt đầu lắc bát)
Phát khi hết 35 giây đặt cược. Client hiển thị hiệu ứng bát xóc đĩa lắc 10 giây.
```json
{
  "event": "ROUND_SHAKING",
  "timestamp": "2026-11-10T19:15:40Z",
  "data": {
    "round_id": 100452,
    "status": "SHAKING",
    "shaking_duration_seconds": 10,
    "time_remaining": 10
  }
}
```

#### 6. `ROUND_RESULT` (Mở bát, công bố điểm & mở seed Provably Fair)
Phát khi hết 10 giây lắc. Công bố 3 mặt xí ngầu, tổng điểm, cửa thắng và giải mã `server_seed`.
```json
{
  "event": "ROUND_RESULT",
  "timestamp": "2026-11-10T19:15:50Z",
  "data": {
    "round_id": 100452,
    "status": "SETTLED",
    "dice1": 4,
    "dice2": 5,
    "dice3": 6,
    "total_points": 15,
    "result_type": "TAI",
    "server_seed": "9f83c18b76e2f1708845bc7967f50b698f12a3d0b2",
    "server_seed_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "settled_at": "2026-11-10T19:15:50Z"
  }
}
```

#### 7. `USER_PAYOUT` (Thông báo trả thưởng riêng cho từng người chơi)
Gửi unicast đến riêng `user_id` sở hữu vé cược thắng hoặc thua.
```json
{
  "event": "USER_PAYOUT",
  "timestamp": "2026-11-10T19:15:51Z",
  "data": {
    "round_id": 100452,
    "bet_id": 50123,
    "user_id": 101,
    "result": "WIN",
    "bet_type": "TAI",
    "bet_amount": 500000,
    "payout_amount": 1000000,
    "net_profit": 500000,
    "message": "Chúc mừng! Bạn đã thắng 1,000,000 VND cửa TÀI"
  }
}
```

#### 8. `CHAT_MESSAGE` (Tin nhắn chat trên bàn cược)
```json
{
  "event": "CHAT_MESSAGE",
  "timestamp": "2026-11-10T19:15:30Z",
  "data": {
    "user_id": 101,
    "username": "player_pro_99",
    "content": "Cầu Tài đẹp quá anh em ơi, bệt 4 tay rồi!"
  }
}
```

#### 9. `ROOM_STATS` (Thống kê số lượng người xem/đang cược)
```json
{
  "event": "ROOM_STATS",
  "timestamp": "2026-11-10T19:15:10Z",
  "data": {
    "online_count": 1845,
    "authenticated_count": 1210
  }
}
```

---

### 4.2 Chi tiết các sự kiện từ Client gửi lên Server (Client-to-Server)

1. **`PING` (Heartbeat Keepalive)**:
   ```json
   { "action": "PING" }
   ```
   Server phản hồi:
   ```json
   { "event": "PONG", "timestamp": "2026-11-10T19:15:00Z" }
   ```

2. **`AUTH` (Xác thực tài khoản sau khi kết nối)**:
   Dành cho trường hợp client kết nối dạng ẩn danh, sau đó người dùng đăng nhập tài khoản.
   ```json
   {
     "action": "AUTH",
     "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
   }
   ```

3. **`CHAT` (Gửi tin nhắn chat)**:
   ```json
   {
     "action": "CHAT",
     "content": "Theo cầu Tài 500k nào!"
   }
   ```

---

## 5. Thiết Kế Redis Pub/Sub Event Backbone

Realtime Service sử dụng cơ chế Pub/Sub của Redis để nhận diện sự kiện phân tán:

| Kênh Redis (Channel / Pattern) | Người phát (Publisher) | Nội dung sự kiện | Phạm vi phân phối |
| :--- | :--- | :--- | :--- |
| `taixiu:events:broadcast` | Game Service | `ROUND_START`, `COUNTDOWN_TICK`, `BET_UPDATE`, `ROUND_SHAKING`, `ROUND_RESULT` | Broadcast tới 100% Client đang kết nối |
| `taixiu:events:user:*` | Game Service / Wallet Service | `USER_PAYOUT`, `WALLET_UPDATE` | Gửi riêng tới WebSocket của `user_id` tương ứng |
| `taixiu:events:admin` | Admin Dashboard | `SYSTEM_ALERT`, `MAINTENANCE` | Thông báo khẩn tới toàn bàn chơi |

### Cơ chế tự phục hồi Redis Subscriber:
- Chạy dưới dạng asynchronous background task gắn liền với `lifespan` của FastAPI.
- Khi kết nối Redis bị gián đoạn (network hiccup hoặc Redis failover), subscriber kích hoạt cơ chế lũy thừa thời gian chờ (exponential backoff: 1s, 2s, 4s, 8s, tối đa 30s) và tự động subscribe lại kênh ngay khi Redis sẵn sàng.

---

## 6. Kiến Trúc Bộ Quản Lý Kết Nối (ConnectionManager)

Bộ quản lý `ConnectionManager` được thiết kế dưới dạng singleton bất đồng bộ hiệu năng cao:

1. **`active_connections: Dict[str, WebSocket]`**:
   - Lưu trữ các socket đang mở theo UUID duy nhất (`connection_id`).
2. **`user_connections: Dict[int, Set[str]]`**:
   - Ánh xạ `user_id -> Set[connection_id]`.
   - Cho phép một người chơi đăng nhập trên nhiều tab trình duyệt hoặc vừa mở điện thoại vừa mở máy tính. Khi có thông báo trả thưởng, mọi tab của người đó đều nhận được thông báo đồng bộ.
3. **`room_connections: Dict[str, Set[str]]`**:
   - Phân chia kết nối theo phòng (ví dụ: `taixiu_classic`, `taixiu_vip`).
4. **Broadcast song song không nghẽn (Concurrent Non-blocking Fanout)**:
   - Sử dụng `asyncio.gather(*tasks, return_exceptions=True)` khi gửi dữ liệu tới hàng ngàn socket.
   - Nếu một socket bị đứt đột ngột hoặc nghẽn mạng (slow client), ngoại lệ được cô lập và socket đó được tự động dọn dẹp (cleanup) mà không làm chậm các kết nối của người chơi khác.

---

## 7. Khả Năng Mở Rộng Ngang & Khả Năng Chịu Tải (Scalability)

```mermaid
flowchart LR
    LB["Layer 4/7 Load Balancer\n(Nginx with IP Hash / Least Conn)"]
    
    subgraph RealtimeWorkers["Realtime Service Cluster"]
        Worker1["Realtime Worker #1\n(Port 8004 - 10k Conns)"]
        Worker2["Realtime Worker #2\n(Port 8004 - 10k Conns)"]
        WorkerN["Realtime Worker #N\n(Port 8004 - 10k Conns)"]
    end
    
    RedisCluster[("Redis Pub/Sub Cluster")]
    
    LB --> Worker1
    LB --> Worker2
    LB --> WorkerN
    
    RedisCluster -.->|Publish Event| Worker1
    RedisCluster -.->|Publish Event| Worker2
    RedisCluster -.->|Publish Event| WorkerN
```

1. **Không lưu trạng thái cược ở Realtime Service (Stateless Hub)**:
   - Realtime Service không lưu trạng thái tài chính hay cơ sở dữ liệu cược, chỉ giữ kết nối socket. Vì vậy việc tăng/giảm số lượng instance (Autoscaling qua Kubernetes HPA) diễn ra mượt mà.
2. **Tối ưu hóa tài nguyên mạng**:
   - Tin nhắn nhịp đếm `COUNTDOWN_TICK` chỉ gửi 1 lần mỗi giây.
   - Các gói cược có thể gom cụm (batching/throttling 100-200ms) nếu tần suất cược quá cao vào giây cuối.
3. **Tối ưu hóa Linux Kernel**:
   - Cấu hình file descriptor `ulimit -n 65535` cho container.
   - Tinh chỉnh `net.core.somaxconn = 65535` và `net.ipv4.tcp_max_syn_backlog = 65535`.

---

## 8. Bảo Mật & Chống Lạm Dụng

1. **Bảo vệ chống Spam/DDoS**:
   - Giới hạn số kết nối tối đa trên 1 địa chỉ IP (`MAX_CONNECTIONS_PER_IP = 50`).
   - Rate limit tin nhắn chat: Tối đa 1 tin nhắn mỗi 2 giây đối với mỗi người chơi.
2. **Xác thực JWT Token bảo mật**:
   - Sử dụng chung khóa bí mật `SECRET_KEY` và thuật toán `HS256` đồng bộ với Auth Service và Game Service.
   - Hết hạn token không ngắt socket xem cược, nhưng sẽ từ chối quyền gửi chat hoặc nhận thông tin tài chính cá nhân.
3. **Internal REST API Security**:
   - Các API điều khiển nội bộ như `/api/v1/realtime/broadcast` và `/api/v1/realtime/notify-user` được bảo vệ bằng header bí mật `X-Internal-Service-Key` hoặc JWT Admin Token.

---

## 9. Danh Sách REST Endpoints Bổ Trợ

| Method | Endpoint | Mô tả | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| `GET` | `/ws` hoặc `/api/v1/ws` | Endpoint nâng cấp WebSocket cho người chơi | Công khai (Hỗ trợ kèm query `?token=...`) |
| `GET` | `/api/v1/health` | Kiểm tra tình trạng sống (Liveness Probe) | Công khai |
| `GET` | `/api/v1/ready` | Kiểm tra tình trạng kết nối Redis (Readiness Probe) | Công khai |
| `GET` | `/api/v1/realtime/stats` | Lấy thống kê số lượng kết nối đang online | Công khai / Giám sát hệ thống |
| `POST` | `/api/v1/realtime/broadcast` | Phát sự kiện broadcast khẩn cấp | Nội bộ (`X-Internal-Service-Key` hoặc Admin) |
| `POST` | `/api/v1/realtime/notify-user/{user_id}` | Gửi thông báo trực tiếp tới 1 người dùng | Nội bộ (`X-Internal-Service-Key` hoặc Admin) |

