# Chạy seed demo 010 trên PowerShell

Chạy tại thư mục gốc của dự án. Sao chép file SQL vào container rồi để `psql`
đọc trực tiếp file UTF-8; không truyền nội dung SQL qua PowerShell pipeline vì
ký tự tiếng Việt có thể bị chuyển thành dấu `?` trước khi đến PostgreSQL.

```powershell
docker cp .\Database\seed\010_seed_demo_data.sql backend-db-1:/tmp/010_seed_demo_data.sql
docker exec backend-db-1 psql -v ON_ERROR_STOP=1 -U mayday -d mayday -f /tmp/010_seed_demo_data.sql
```

Nếu tài khoản hoặc tên database khác `mayday`, thay tham số `-U` và `-d` theo
cấu hình Docker hiện tại. Seed 010 cần schema, RBAC và các migration đến 007.

`repair_010_encoding.py` tạo SQL để khôi phục **các bản ghi demo 010 có dấu `?`**
trong tên, thông tin bệnh nhân và câu trả lời khi từng chạy seed bằng pipeline.
Chỉ dùng file sửa lỗi đó sau khi kiểm tra database đích.

## Ảnh demo trong MinIO

Seed 010 tạo bản ghi ảnh trong PostgreSQL nhưng không tự tải file vào MinIO.
Để ảnh mẫu hiển thị, dùng hai JPEG trong `assets/`. Đây là ảnh minh họa có nhãn
DEMO, không phải ảnh lâm sàng. Với container mặc định của dự án:

```powershell
docker exec backend-db-1 psql -U mayday -d mayday -Atc "SELECT DISTINCT medical_record_id FROM media_attachments WHERE file_path IN ('lesion-arm.jpg','lesion-abdomen.jpg') ORDER BY medical_record_id" | Set-Content -Encoding ascii -LiteralPath Database/seed/demo_image_record_ids.txt
docker cp Database/seed/assets/. backend-minio-1:/tmp/demo-assets
docker cp Database/seed/demo_image_record_ids.txt backend-minio-1:/tmp/demo_image_record_ids.txt
docker exec backend-minio-1 sh -ec 'mcli alias set local http://127.0.0.1:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null; while read -r record_id; do record_id=$(printf %s "$record_id" | tr -dc 0-9); mcli cp /tmp/demo-assets/lesion-arm.jpg "local/mayday-images/images/demo-seed-010/$record_id/lesion-arm.jpg" >/dev/null; mcli cp /tmp/demo-assets/lesion-abdomen.jpg "local/mayday-images/images/demo-seed-010/$record_id/lesion-abdomen.jpg" >/dev/null; done < /tmp/demo_image_record_ids.txt'
docker cp Database/seed/015_link_demo_images_to_minio.sql backend-db-1:/tmp/015_link_demo_images_to_minio.sql
docker exec backend-db-1 psql -v ON_ERROR_STOP=1 -U mayday -d mayday -f /tmp/015_link_demo_images_to_minio.sql
```

Lệnh tải lên loại ký tự xuống dòng Windows khỏi ID trước khi tạo khóa object.
Sau khi xong có thể xóa `demo_image_record_ids.txt` trên máy. Console MinIO
chạy tại cổng `MINIO_CONSOLE_PORT` trong `backend/.env` (hiện tại là 9011).
`verify_minio_media.cjs` có thể chạy trong container API với ID của một
`media_attachments` để kiểm tra việc đọc ảnh qua đường API có chữ ký.
