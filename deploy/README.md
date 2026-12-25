# Triển khai Tài Xỉu lên Kubernetes

[GitHub Actions](../.github/workflows/ci-cd.yml) kiểm tra Helm, build frontend Vite với Nginx và chạy pytest trong image của từng dịch vụ FastAPI. Pull request vào `main` chỉ chạy kiểm tra. Khi push hoặc chạy thủ công trên `main`, từng job thành công đẩy image lên GHCR với tag `<commit SHA>-<run ID>`. Sau khi cả năm job thành công, workflow cập nhật chart và `release.yaml` trên nhánh `gitops`. Argo CD theo dõi nhánh này.

Bản triển khai dùng kiến trúc microservice của Docker Compose. Không chạy `server.py` hay tự tạo PostgreSQL và Redis. Cần cluster Linux amd64 với Argo CD trong namespace `argocd`, ba database PostgreSQL riêng và một Redis mà các pod kết nối được.

## 1. Chuẩn bị GitHub

- Bật Actions và cho phép `GITHUB_TOKEN` ghi package và push vào nhánh `gitops`. Dành riêng nhánh này cho workflow. Nếu package đã tồn tại, cấp quyền ghi cho repo trong phần Manage Actions access của package.
- Đưa thay đổi lên `main` và kiểm tra job `release` thành công. Workflow tự tạo nhánh `gitops`. Không cần lưu kubeconfig hoặc token Argo CD trong GitHub.
- Nếu dùng fork, sửa `repoURL` trong [application.yaml](application.yaml). Với repo private, thêm thông tin xác thực chỉ đọc cho repo trong Argo CD.

## 2. Tạo Secret một lần

Kiểm tra context trước khi chạy. Dùng Bash và nhập URL khi được hỏi. PostgreSQL dùng dạng `postgresql+asyncpg://user:password@host:5432/database`, Redis dùng `redis://user:password@host:6379/0`. Mã hóa URL cho ký tự đặc biệt trong mật khẩu. Tài khoản database cần quyền tạo bảng.

```bash
kubectl config current-context
kubectl create namespace taixiu
kubectl -n taixiu create secret generic taixiu-shared \
  --from-literal=SECRET_KEY="$(openssl rand -hex 32)" \
  --from-literal=INTERNAL_API_KEY="$(openssl rand -hex 32)"

for service in auth wallet game realtime; do
  key=DATABASE_URL
  if [ "$service" = realtime ]; then key=REDIS_URL; fi
  read -rsp "$service $key> " url
  echo
  if [ -n "$url" ]; then
    printf '%s=%s\n' "$key" "$url" | kubectl -n taixiu create secret generic "$service-service" --from-env-file=/dev/stdin
  fi
  unset url
done
kubectl -n taixiu get secrets
```

Nếu dùng SePay, thêm các khóa `DEPOSIT_BANK`, `DEPOSIT_ACCOUNT`, `DEPOSIT_BENEFICIARY`, `SEPAY_WEBHOOK_SECRET` và `DEPOSIT_CONFIRM_KEY` vào Secret `wallet-service` theo cấu hình thực tế. Sau khi đổi Secret, restart các Deployment liên quan.

Với image private, dùng tài khoản có quyền đọc package và PAT classic chỉ có `read:packages`.

```bash
read -rp 'GitHub username> ' username
read -rsp 'GHCR token> ' token
echo
kubectl -n taixiu create secret docker-registry ghcr \
  --docker-server=ghcr.io --docker-username="$username" --docker-password="$token"
unset token
```

## 3. Kích hoạt và kiểm tra

Chạy từ thư mục gốc repo sau khi nhánh `gitops` đã có bản phát hành. Với image **private**, thêm tham số pull secret khi tạo Application.

```bash
kubectl patch --local -f deploy/application.yaml --type=merge \
  -p '{"spec":{"source":{"helm":{"parameters":[{"name":"imagePullSecrets[0].name","value":"ghcr"}]}}}}' \
  -o yaml | kubectl apply -f -
```

Với image **public**, chỉ cần chạy `kubectl apply -f deploy/application.yaml`.

```bash
kubectl -n argocd get application taixiu
kubectl -n taixiu get pods,svc
kubectl -n taixiu port-forward svc/frontend 8080:8080
```

Khi Argo CD báo `Synced` và `Healthy`, mở http://localhost:8080. Nginx chuyển tiếp API và WebSocket `/ws` trong cluster. Các Service đều là ClusterIP. Muốn truy cập từ Internet hoặc nhận webhook, cấu hình Ingress có TLS và hỗ trợ WebSocket tới `frontend:8080`.

## Rollback

Argo CD tự sửa sai lệch và xóa tài nguyên do Application quản lý khi chúng bị loại khỏi chart. Để quay về bản trước, revert commit gây lỗi trên `main` và để CI phát hành lại. Nếu cần dùng lại chính xác image cũ, khôi phục toàn bộ `deploy/chart` từ commit tốt trên nhánh `gitops` (bao gồm `release.yaml`), commit và push vào `gitops`. Giữ lại các image tương ứng trên GHCR. Lần phát hành tiếp theo từ `main` sẽ thay thế bản rollback. Rollback ứng dụng không khôi phục dữ liệu PostgreSQL.
