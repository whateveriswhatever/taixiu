# 🎲 Nền Tảng Trò Chơi Tài Xỉu Hoàng Gia (Vietnamese Style Sic Bo Web Platform)

Hệ thống ứng dụng web và cụm microservices hiệu năng cao phục vụ trò chơi **Tài Xỉu trực tuyến**, được thiết kế giao diện và trải nghiệm tương tác đậm chất **truyền thống của người Việt Nam** (phong cách bàn cược hoàng gia đỏ - vàng rồng, cơ chế nặn bát 3D hồi hộp, hệ thống soi cầu bệt/bảng vị chuyên nghiệp, âm thanh Web Audio chân thực và thuật toán minh bạch công bằng Provably Fair).

## CI/CD với GitHub Actions và Argo CD

Xem [hướng dẫn triển khai Kubernetes](deploy/README.md) để cấu hình GHCR, Secret, đồng bộ và rollback.

---

## 🌟 Các Tính Năng Đậm Phong Cách Việt Nam

1. **Giao Diện Đỏ Hoàng Gia - Rồng Vàng - Kim Tuyến**:
   - Tông màu đen huyền bí kết hợp đỏ son và viền vàng kim sang trọng chuẩn sòng bạc VIP.
   - Bát Vàng Long Phụng úp trên đĩa sứ viền hoa sen chạm nổi 3D.
2. **Cơ Chế NẶN BÁT Tương Tác 3D (Interactive Squeeze)**:
   - Cho phép người chơi dùng chuột hoặc chạm vuốt cảm ứng trên điện thoại để **kéo hé mở chiếc bát** từ mọi hướng.
   - Cảm nhận sự hồi hộp tột độ khi nặn từng nút xí ngầu (nhất đỏ, nút đen...).
   - Có tùy chọn **Bật/Tắt nặn** và nút **Mở Nhanh** tùy theo phong cách chơi.
3. **Bộ 3 Xí Ngầu Chuẩn Việt Nam**:
   - Mặt 1: Điểm đỏ to chính giữa (**Nhất đỏ**).
   - Mặt 4: 4 chấm đỏ cân xứng.
   - Mặt 2, 3, 5, 6: Các chấm đen bóng bẩy đổ bóng 3D chân thực.
4. **Hệ Thống Bàn Cược & Phỉnh Chuẩn Mệnh Giá**:
   - Cửa **TÀI** (11 - 17, Tỷ lệ 1:1) và **XỈU** (4 - 10, Tỷ lệ 1:1) cực đại hiển thị nhảy số tiền và người cược thời gian thực.
   - Cửa **BÃO BẤT KỲ** (1:30) và **BÃO CỤ THỂ** (1:180).
   - Dàn phỉnh cược casino: `1K`, `5K`, `10K`, `50K`, `100K`, `500K`, `1M`, `5M`, `10M`.
   - Các nút thao tác nhanh: **Cược Lại**, **Gấp Đôi (x2)**, **Tất Tay (All-in)**, **Hủy Cược**.
5. **Hệ Thống SOI CẦU Đẳng Cấp**:
   - Thanh hạt mini dưới bàn cược cập nhật ngay lập tức kết quả từng phiên.
   - Bảng Soi Cầu Chi Tiết: **Bảng Vị** (6 hàng x 15 cột), **Cầu Đường Thẳng / Cầu Bệt** (Big Road), **Biểu Đồ Biến Thiên Điểm Số** (3 - 18) có đường trung bình 10.5.
   - Thống kê tỷ lệ % Tài / Xỉu, chuỗi bệt dài nhất và thuật toán gợi ý xu hướng cầu.
6. **Khung Chat Trực Tuyến & Thông Báo Nổ Thưởng**:
   - Khung chat mô phỏng cộng đồng game thủ Việt sôi động với danh hiệu VIP 1 - VIP 8, Đại Gia.
   - Người chơi có thể tự gõ chat và tương tác trực tiếp.
   - Thanh chạy chữ vàng vinh danh những người chơi thắng lớn.
7. **Âm Thanh Chân Thực (Web Audio API Thuần)**:
   - Tiếng lắc xúc xắc xóc bát giòn tan, tiếng đặt phỉnh casino, tiếng đồng hồ tích tắc 5s cuối, tiếng mở bát lướt gió và âm vang hợp âm nổ hũ khi chiến thắng.
8. **Minh Bạch Tuyệt Đối (Provably Fair HMAC-SHA256)**:
   - Công khai mã băm `server_seed_hash` trước khi cược.
   - Công cụ xác minh tích hợp giúp người chơi tự kiểm tra tính ngẫu nhiên sau phiên.

---

## 🚀 Khởi Chạy Nhanh Ứng Dụng Web

### Cách 1: Chạy Web Server Hợp Nhất (Khuyên Dùng)

```bash
# Kích hoạt môi trường và khởi động server (Port 8000)
/home/admin/taixiu/.venv/bin/python server.py

# Truy cập trình duyệt:
# http://localhost:8000
```

### Cách 2: Mở Trực Tiếp File HTML

Giao diện frontend được tối ưu hóa để có thể mở và hoạt động độc lập ngay cả khi không có mạng hoặc chưa bật backend:
- Mở file [frontend/index.html](file:///home/admin/taixiu/frontend/index.html) bằng bất kỳ trình duyệt nào.
- Ứng dụng sẽ tự động kích hoạt engine Provably Fair nội bộ, mô phỏng đầy đủ vòng lặp đặt cược, nặn bát và chat cộng đồng!

---

## 📁 Cấu Trúc Dự Án

```
taixiu/
├── frontend/                      # Ứng dụng Web Tài Xỉu Hoàng Gia (HTML5/CSS3/ES6+)
│   ├── index.html                 # Giao diện chính bàn cược, modal, chat & soi cầu
│   ├── css/
│   │   └── style.css              # Theme đỏ hoàng gia, rồng vàng, hiệu ứng 3D & animation
│   └── js/
│       ├── audio.js               # Bộ tổng hợp âm thanh Web Audio API
│       ├── dice.js                # Render 3 viên xí ngầu chuẩn Việt Nam (SVG/Canvas)
│       ├── bowl.js                # Cơ chế Bát Đĩa Úp & Nặn Bát tương tác kéo vuốt
│       ├── soicau.js              # Bảng Vị 6x15, Cầu Bệt Big Road & Biểu đồ điểm
│       ├── chat.js                # Khung chat cộng đồng & ticker vinh danh đại gia
│       ├── provably-fair.js       # Thuật toán kiểm chứng minh bạch HMAC-SHA256
│       └── app.js                 # Điều phối vòng lặp game, phỉnh cược và ví tiền
├── server.py                      # FastAPI Web Server & WebSocket Hub hợp nhất
├── architecture/
│   └── system-design.md          # Tài liệu thiết kế kiến trúc toàn hệ thống
├── docker-compose.yml             # Docker Compose chạy toàn bộ cụm services
├── README.md                      # Hướng dẫn tổng quan & cài đặt
└── services/
    ├── auth-service/              # [Port 8001] Service Xác thực & Tài khoản (FastAPI)
    │   ├── app/
    │   │   ├── api/               # Router, Endpoints & Dependencies
    │   │   ├── core/              # Config, Security (bcrypt, jwt), Database (Async SQLAlchemy)
    │   │   ├── models/            # SQLAlchemy ORM Models (User)
    │   │   ├── schemas/           # Pydantic v2 validation models
    │   │   ├── services/          # Business logic xác thực
    │   │   └── main.py            # FastAPI Entrypoint
    │   ├── tests/                 # 14 Automated Unit & Integration Tests
    │   ├── Dockerfile
    │   └── requirements.txt
    ├── wallet-service/            # [Port 8002] Service Quản lý Ví, Sổ cái & Cược (FastAPI)
    │   ├── app/
    │   │   ├── api/               # Endpoints: /me, /transactions, /deposit, /withdraw, /hold, /settle
    │   │   ├── core/              # Config, Security (JWT + Service Key), Database
    │   │   ├── models/            # Models: Wallet, WalletTransaction
    │   │   ├── schemas/           # Pydantic Schemas: HoldBet, SettleBet, Deposit, Withdraw
    │   │   ├── services/          # Business logic: Pessimistic Row Locking, Idempotency
    │   │   └── main.py            # FastAPI Entrypoint
    │   ├── tests/                 # 13 Automated Unit & Integration Tests
    │   ├── Dockerfile
    │   └── requirements.txt
    ├── game-service/              # [Port 8003] Game Engine & Thuật Toán Provably Fair (FastAPI)
    │   ├── app/
    │   │   ├── api/               # Endpoints: /current-round, /bet, /my-bets, /rounds/history, /rounds/verify
    │   │   ├── clients/           # Async WalletClient kết nối Wallet Service
    │   │   ├── core/              # Thuật toán Provably Fair HMAC-SHA256, Config, Database
    │   │   ├── models/            # Models: GameRound, Bet
    │   │   ├── schemas/           # Pydantic Schemas: BetRequest, RoundResponse, VerifyFairness
    │   │   ├── services/          # GameEngine: State Machine (BETTING -> SHAKING -> SETTLED), Payouts
    │   │   └── main.py            # FastAPI Entrypoint
    │   ├── tests/                 # 11 Automated Unit & Integration Tests
    │   ├── Dockerfile
    │   └── requirements.txt
    └── realtime-service/          # [Port 8004] WebSocket Hub broadcast nhịp cược & kết quả xí ngầu (FastAPI)
        ├── app/
        │   ├── api/               # Endpoints: /ws, /health, /ready, /realtime/stats, /broadcast, /notify-user
        │   ├── core/              # Config, Security (JWT + Service Key), Redis Async Engine
        │   ├── schemas/           # Pydantic Schemas: ServerEnvelope, ClientIncomingMessage, BroadcastRequest
        │   ├── services/          # ConnectionManager (Concurrent Fanout), RedisSubscriber (Auto Reconnect)
        │   └── main.py            # FastAPI Entrypoint (Lifespan Pub/Sub)
        ├── tests/                 # 13 Automated Unit & Integration Tests (WebSocket, Auth, Broadcast)
        ├── Dockerfile
        └── requirements.txt
```

---

## 🎲 Quy Tắc Trò Chơi Tài Xỉu & Tỷ Lệ Ăn Thưởng

1. **Dụng cụ**: 3 viên xúc xắc 6 mặt (1 đến 6). Tổng điểm từ 3 đến 18.
2. **Các Cửa Cược Hỗ Trợ**:
   - **TÀI (`TAI`)**: Tổng 11 - 17 (không bão). Tỷ lệ **1 : 1** (cược 10k nhận 20k).
   - **XỈU (`XIU`)**: Tổng 4 - 10 (không bão). Tỷ lệ **1 : 1** (cược 10k nhận 20k).
   - **BÃO BẤT KỲ (`TRIPLE_ANY`)**: 3 mặt xúc xắc ra cùng 1 số bất kỳ. Tỷ lệ **1 : 30** (cược 10k nhận 310k). *(Lưu ý: Khi ra Bão, cả cửa Tài và Xỉu đều thua theo luật nhà cái).*
   - **BÃO CỤ THỂ (`TRIPLE_SPECIFIC`)**: Chọn chính xác bộ ba (ví dụ: 6-6-6). Tỷ lệ **1 : 180** (cược 10k nhận 1,810k).
   - **CẶP SỐ (`PAIR`)**: Xuất hiện ít nhất 2 viên cùng điểm (ví dụ: cặp 4). Tỷ lệ **1 : 10** (cược 10k nhận 110k).
   - **ĐIỂM CHÍNH XÁC (`EXACT_POINT`)**: Đoán đúng tổng điểm từ 4 đến 17 (Tỷ lệ lên tới 1:60 cho điểm 4 hoặc 17).
3. **Thuật Toán Minh Bạch Provably Fair**:
   - Trước khi mở cược: Server sinh `ServerSeed` bí mật và băm SHA-256 thành `server_seed_hash` công khai cho người chơi.
   - Khi lắc xúc xắc: Tính `HMAC-SHA256(ServerSeed, ClientSeed + RoundID)`. Lấy 12 bytes đầu chia làm 3 cụm modulo 6 + 1 để ra 3 mặt xí ngầu.
   - Sau khi kết thúc phiên: `ServerSeed` được công khai. Người chơi gọi API `/rounds/verify` để kiểm chứng kết quả độc lập.

---

## 🚀 Khởi Chạy Các Microservices (FastAPI)

### 1. Khởi Chạy Local Development

```bash
# Auth Service (Port 8001)
cd /home/admin/taixiu/services/auth-service
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload

# Wallet Service (Port 8002)
cd /home/admin/taixiu/services/wallet-service
uvicorn app.main:app --host 0.0.0.0 --port 8002 --reload

# Game Service (Port 8003)
cd /home/admin/taixiu/services/game-service
uvicorn app.main:app --host 0.0.0.0 --port 8003 --reload

# Realtime Service (Port 8004)
cd /home/admin/taixiu/services/realtime-service
uvicorn app.main:app --host 0.0.0.0 --port 8004 --reload
```

- **Swagger UI Game Service**: [http://localhost:8003/api/v1/docs](http://localhost:8003/api/v1/docs)
- **Swagger UI Realtime Service**: [http://localhost:8004/api/v1/docs](http://localhost:8004/api/v1/docs)
- **WebSocket Endpoint**: `ws://localhost:8004/ws` (hoặc `ws://localhost:8004/ws?token=<jwt>`)

---

### 2. Khởi Chạy Bằng Docker Compose (Toàn bộ Cụm Dịch Vụ)

Chạy đồng thời **Auth Service**, **Wallet Service**, **Game Service**, **Realtime Service**, 3 cơ sở dữ liệu **PostgreSQL** và **Redis**:

```bash
cd /home/admin/taixiu
docker compose up -d --build
```

---

## 🧪 Kiểm Thử Tự Động Toàn Bộ Hệ Thống (51 Test Cases)

Hệ thống có bộ 51 test cases bao phủ toàn bộ luồng nghiệp vụ trên cả 4 microservices:

```bash
# Test toàn bộ 4 microservices
PYTHONPATH=/home/admin/taixiu/services/auth-service /home/admin/taixiu/.venv/bin/pytest /home/admin/taixiu/services/auth-service/tests/ -v
PYTHONPATH=/home/admin/taixiu/services/wallet-service /home/admin/taixiu/.venv/bin/pytest /home/admin/taixiu/services/wallet-service/tests/ -v
PYTHONPATH=/home/admin/taixiu/services/game-service /home/admin/taixiu/.venv/bin/pytest /home/admin/taixiu/services/game-service/tests/ -v
PYTHONPATH=/home/admin/taixiu/services/realtime-service /home/admin/taixiu/.venv/bin/pytest /home/admin/taixiu/services/realtime-service/tests/ -v
```

---

## 🔑 Danh Sách API Endpoints của Realtime Service (Port 8004)

Chi tiết thiết kế kiến trúc xem tại [architecture/realtime-service-design.md](file:///home/admin/taixiu/architecture/realtime-service-design.md).

| Giao thức | Endpoint | Mô tả | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| `WS` | `/ws` hoặc `/api/v1/ws` | Kênh WebSocket song công cho client (hỗ trợ `?token=<jwt>` và `?room=<room>`) | Khách ẩn danh & Người chơi |
| `GET` | `/api/v1/health` | Kiểm tra tình trạng sống (Liveness Probe) | Công khai |
| `GET` | `/api/v1/ready` | Kiểm tra tình trạng kết nối Redis Pub/Sub (Readiness Probe) | Công khai |
| `GET` | `/api/v1/realtime/stats` | Thống kê số lượng kết nối đang online, người chơi xác thực | Công khai |
| `POST` | `/api/v1/realtime/broadcast` | Kích hoạt broadcast sự kiện khẩn cấp tới bàn chơi | Nội bộ (`X-Internal-Service-Key` hoặc Admin) |
| `POST` | `/api/v1/realtime/notify-user/{user_id}` | Gửi thông báo trúng thưởng / biến động ví riêng cho 1 user | Nội bộ (`X-Internal-Service-Key` hoặc Admin) |

---

## 🔑 Danh Sách API Endpoints của Game Service (Port 8003)

| Method | Endpoint | Mô tả | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/game/current-round` | Xem phiên cược hiện tại (Countdown & Server Seed Hash) | Công khai |
| `POST` | `/api/v1/game/bet` | Đặt cược vào phiên hiện tại (Khóa số dư qua Wallet Service) | Người chơi (`Bearer Token`) |
| `GET` | `/api/v1/game/my-bets` | Xem lịch sử các vé cược cá nhân | Người chơi (`Bearer Token`) |
| `GET` | `/api/v1/game/rounds/history` | Xem lịch sử các phiên trước (Dữ liệu soi cầu & seed) | Công khai |
| `POST` | `/api/v1/game/rounds/verify` | Công cụ tự kiểm chứng tính minh bạch Provably Fair | Công khai |
| `POST` | `/api/v1/game/admin/advance` | **[Admin/Worker]** Chuyển nhịp game (Đóng cược -> Lắc -> Trả thưởng) | Quản trị viên (`Admin Token`) |
| `GET` | `/api/v1/health` | Kiểm tra sức khỏe dịch vụ | Công khai |
| `GET` | `/api/v1/ready` | Kiểm tra kết nối Database | Công khai |

---

## 📋 Các Bước Tiếp Theo Của Hệ Thống

1. **History & Analytics Service (Port 8005)**: Phân tích thuật toán soi cầu (cầu bệt, 1-1, cầu nghiêng), bảng xếp hạng cược thắng lớn và thống kê phiên.
2. **API Gateway (Nginx / Envoy)**: Hợp nhất định tuyến các routes `/api/v1/auth`, `/api/v1/wallet`, `/api/v1/game`, `/ws` qua một cổng duy nhất cho Web/Mobile.

## Nạp tiền qua chuyển khoản ngân hàng

Wallet Service lưu yêu cầu vào bảng `deposits` tự tạo khi khởi động. Ví tài khoản dùng chung với Game Service. Bàn chơi thử trên trình duyệt vẫn dùng số dư riêng. Nút **+** mở cả hai chế độ.

### Cấu hình và chạy

Đặt các biến sau trong tệp `.env` ở thư mục gốc khi dùng Docker Compose.

| Biến | Giá trị |
| --- | --- |
| `DEPOSIT_BANK`, `DEPOSIT_ACCOUNT`, `DEPOSIT_BENEFICIARY` | Tên ngắn của ngân hàng trùng với trường `gateway` của SePay (ví dụ `MBBank`), số tài khoản nhận (giữ số 0 đầu), tên chủ tài khoản |
| `SEPAY_WEBHOOK_SECRET` | Khóa ký HMAC-SHA256 lấy từ cấu hình webhook SePay, chỉ đặt trên Wallet Service |
| `DEPOSIT_CONFIRM_KEY` | Tùy chọn khi dùng SePay. Khóa ngẫu nhiên riêng cho hệ thống đối soát và Wallet Service |
| `SECRET_KEY`, `INTERNAL_API_KEY` | Hai khóa ngẫu nhiên khác nhau dùng chung giữa các dịch vụ. Thay các giá trị mẫu trước khi triển khai |
| `INITIAL_WELCOME_BONUS` | Thưởng khi tạo ví, mặc định 100000. Đặt 0 nếu không áp dụng |

Khi thiếu thông tin ngân hàng hoặc thiếu cả hai khóa xác nhận, API tạo yêu cầu trả về HTTP 503. Dùng thông tin giả trong môi trường thử nghiệm. Khi chạy trực tiếp từng dịch vụ, đặt các biến trong môi trường của dịch vụ tương ứng và dùng cùng `SECRET_KEY` cho Auth và Wallet.

```bash
docker compose up -d --build auth-service wallet-service
cd frontend
npm run dev
```

Mở http://localhost:5173, chọn **+ → Ví tài khoản**, đăng nhập hoặc tạo tài khoản. Bấm một mệnh giá để hiện mã QR ngay, hoặc nhập từ 10.000 đến 50.000.000 VND và chọn **Hiện mã QR chuyển khoản**. Kiểm tra người nhận trước khi chuyển tiền. Có thể mở lại yêu cầu đang chờ trong lịch sử.

### Cấu hình VietQR và xác nhận tự động

1. Kết nối tài khoản nhận VND với SePay. Trình duyệt lấy [ảnh VietQR](https://docs.sepay.vn/tao-qr-code-vietqr-dong.html) từ `vietqr.app`, gửi tên ngân hàng, số tài khoản, số tiền và mã yêu cầu. Kiểm tra tên ngân hàng được cả dịch vụ QR và webhook hỗ trợ.
2. Cấu hình [webhook SePay](https://developer.sepay.vn/en/sepay-webhooks/bat-dau-nhanh) nhận giao dịch **tiền vào** của tài khoản này tại `https://<tên-miền>/api/v1/wallet/deposits/sepay/webhook` (POST JSON). Chuyển tiếp tới Wallet Service và giữ nguyên nội dung HTTP cùng hai header `X-SePay-Timestamp` và `X-SePay-Signature`. Chọn [HMAC-SHA256](https://developer.sepay.vn/en/sepay-webhooks/xac-thuc), đặt `SEPAY_WEBHOOK_SECRET` tương ứng và khởi động lại dịch vụ. Dùng khóa và cơ sở dữ liệu riêng cho môi trường thử nghiệm.
3. Wallet Service kiểm tra chữ ký, thời gian (sai lệch tối đa 5 phút), chiều giao dịch, ngân hàng, số tài khoản, số tiền và mã TX trong nội dung. Mỗi ID giao dịch SePay chỉ được ghi nhận một lần. Nếu thông tin không khớp, kiểm tra sao kê và nhật ký webhook trước khi xử lý thủ công.
4. Khi cửa sổ nạp tiền đang mở, trình duyệt kiểm tra `GET /api/v1/wallet/deposits/{code}` mỗi 3 giây. Khi trạng thái là `COMPLETED`, mã QR và thông tin chuyển khoản biến mất, cửa sổ thông báo hiển thị số tiền đã cộng và số dư khả dụng. Đóng cửa sổ không hủy giao dịch.

### API người chơi và đối soát thủ công

- `POST /api/v1/wallet/deposit` yêu cầu access token, số tiền VND nguyên `amount` và UUID `request_id`. Thay đổi này thay thế API cộng tiền trực tiếp. Gửi lại cùng UUID và số tiền sẽ trả về yêu cầu cũ của người chơi.
- `GET /api/v1/wallet/deposits?skip=0&limit=10` trả về các yêu cầu gần nhất của người chơi. Mỗi yêu cầu lưu thông tin ngân hàng tại thời điểm tạo.
- Sau khi kiểm tra tiền đã vào đúng tài khoản nhận, đối chiếu mã nội dung và số tiền trên sao kê. Từ hệ thống đối soát riêng, gọi `POST /api/v1/wallet/deposits/{code}/confirm` với header `X-Deposit-Key` và JSON như `{"amount":100000,"receipt":"BANK-12345"}`. Dùng mã giao dịch duy nhất của ngân hàng làm `receipt`. Không đưa khóa vào frontend. Giới hạn đường dẫn xác nhận ở mạng nội bộ khi triển khai.
- Xác nhận đổi trạng thái từ `PENDING` sang `COMPLETED`, cộng số dư và ghi sổ cái trong cùng giao dịch. Gửi lại cùng dữ liệu không cộng lần hai. Số tiền sai hoặc mã giao dịch đã dùng cho yêu cầu khác trả về HTTP 409.

Nếu chỉ đặt `DEPOSIT_CONFIRM_KEY`, cần xác nhận thủ công. Yêu cầu chưa được xác nhận vẫn ở trạng thái chờ. Khi phục vụ bản build, chuyển tiếp `/api/v1/auth` và `/api/v1/wallet` tới các dịch vụ tương ứng qua HTTPS.
