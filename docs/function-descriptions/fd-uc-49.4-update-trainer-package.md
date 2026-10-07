# 3.49.4 Function: Update Trainer Package (Cập nhật Gói Huấn Luyện Viên)

## 3.49.4.1 Function Description
- **Interface:** Web Management Dashboard Interface (`/admin/packages`)
- **Data Processing Overview:**
  - Quản trị viên chọn gói tập huấn luyện viên cần chỉnh sửa từ bảng danh mục và gửi yêu cầu cập nhật thông qua modal form.
  - Phía Client (`EditTrainerPackageModal`) thực hiện tiền kiểm tra hợp lệ dữ liệu nhập (tên không rỗng, giá dương, số buổi $\ge 1$, hạn sử dụng $\ge 1$).
  - Gửi request `PUT /api/packages/trainer/:id` kèm JWT token mang quyền hạn `SYSTEM_ADMIN`.
  - Router chạy `ValidationPipe` thẩm định tính hợp lệ của `UpdateTrainerPackageDto`.
  - `PackagesService` kiểm tra sự tồn tại của gói tập trong Database (`type = 'PT'`), nếu không tìm thấy ném ngoại lệ 404 `NotFoundException`.
  - Nếu có thay đổi tên gói, kiểm tra trùng lặp với các gói khác trong hệ thống (không phân biệt hoa/thường), nếu trùng ném ngoại lệ 400 `BadRequestException`.
  - Cập nhật các thông số gói tập vào bảng `packages` trong Database (giá, số buổi, hạn ngày, cấp bậc HLV `trainerTier`, mô tả, đặc quyền, phân khu sàn tập, trạng thái `isActive`).
  - Ghi vết kiểm toán (Audit Trail) phục vụ tra soát hệ thống.
  - Trả về mã phản hồi 200 OK kèm thông tin gói đã cập nhật, giao diện hiển thị thông báo thành công và cập nhật lại danh sách gói PT.

---

## 3.49.4.2 Screen Layout

*Figure 49.4: Giao diện Chỉnh sửa Gói Huấn Luyện Viên (Edit Trainer Package Modal)*

Bố cục dạng Modal Dialog hiển thị nổi trên màn hình danh mục gói tập, bao gồm các trường cấu hình thông số kỹ thuật, cấp bậc HLV, tính toán đơn giá tự động và đặc quyền tiện ích:

- **Tên gói tập huấn luyện viên:** Ô nhập văn bản (Text input), bắt buộc nhập tên gói PT (từ 2 đến 100 ký tự).
- **Cấp bậc Huấn luyện viên áp dụng:** Nhóm nút chọn 4 cấp bậc (Tất cả HLV `ALL`, Junior PT `JUNIOR`, Senior PT `SENIOR`, Master PT `MASTER`).
- **Giá trọn gói (VNĐ):** Ô nhập số tiền có tự động định dạng phân tách hàng nghìn (VD: 10.800.000 VNĐ).
- **Hộp tính đơn giá dự kiến / buổi:** Hộp hiển thị tự động kết quả chia `Giá trọn gói / Tổng số buổi tập`.
- **Tổng số buổi tập PT:** Ô nhập số nguyên dương $\ge 1$ kèm hàng nút gợi ý số buổi thông dụng (10, 12, 24, 36, 48 buổi).
- **Thời hạn hiệu lực tối đa:** Ô nhập số ngày nguyên dương $\ge 1$ kèm hàng nút gợi ý nhanh (1 tháng, 2 tháng, 3 tháng, 4 tháng, 6 tháng).
- **Mô tả mục tiêu & giáo án:** Vùng nhập văn bản nhiều dòng (Textarea) tóm tắt đối tượng và mục tiêu tập luyện.
- **Đặc quyền dịch vụ & Tiện ích đi kèm:** Danh sách các checkbox tích chọn quyền lợi (InBody định kỳ, dãn cơ chuyên sâu, tập tự do, giáo án cá nhân hóa...).
- **Phân khu & Khu vực tập luyện được phép vào:** Danh sách các checkbox phân khu sàn tập lấy động 100% từ Database (`gym_information.workout_zones`).
- **Trạng thái mở bán:** Bộ nút chuyển đổi trạng thái hai chiều: *Đang bán* (`isActive = true`) hoặc *Ngừng bán* (`isActive = false`).
- **Nút Lưu thay đổi:** Nút hành động chính (Primary Action) để gửi dữ liệu cập nhật gói tập.
- **Nút Hủy / Đóng:** Nút hành động phụ để hủy bỏ chỉnh sửa và đóng modal.

---

## 3.49.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã UUID định danh của gói tập huấn luyện viên cần chỉnh sửa |
| `name` | Tên gói tập huấn luyện viên (tùy chọn cập nhật, 2 - 100 ký tự) |
| `price` | Đơn giá niêm yết trọn gói của gói PT (tùy chọn cập nhật, số dương > 0) |
| `totalSessions` | Tổng số lượng buổi tập PT trong gói (tùy chọn cập nhật, số nguyên $\ge 1$) |
| `durationDays` | Thời hạn hiệu lực tối đa tính theo ngày (tùy chọn cập nhật, số nguyên $\ge 1$) |
| `trainerTier` | Cấp bậc Huấn luyện viên áp dụng (`ALL`, `JUNIOR`, `SENIOR`, `MASTER`) |
| `isActive` | Trạng thái mở bán của gói tập (`true`: Đang bán, `false`: Ngừng bán) |
| `description` | Mô tả chi tiết mục tiêu, giáo án và đối tượng huấn luyện |
| `benefits` | Danh sách các đặc quyền dịch vụ và tiện ích đi kèm (mảng chuỗi) |
| `facilityPrivileges` | Danh sách phân khu sàn tập học viên được phép sử dụng (mảng chuỗi) |

### Validation Rules

- **Bắt buộc tồn tại gói tập:** Gói tập với `id` cung cấp phải tồn tại trong cơ sở dữ liệu và có `type = 'PT'`.
- **Tên gói tập không rỗng:** Nếu cập nhật `name`, chuỗi không được chỉ chứa khoảng trắng và độ dài từ 2 đến 100 ký tự.
- **Tính duy nhất của tên gói tập:** Tên gói tập không được trùng lặp với bất kỳ gói nào khác đã tồn tại trong hệ thống (kiểm tra không phân biệt hoa/thường, loại trừ chính bản ghi đang sửa).
- **Giá niêm yết hợp lệ:** Giá gói tập phải là số dương $> 0$ VNĐ, tuân thủ mức giá sàn quy định của phòng tập.
- **Số buổi tập tối thiểu:** Số lượng buổi tập của gói PT bắt buộc phải là số nguyên dương $\ge 1$.
- **Thời hạn sử dụng tối thiểu:** Thời hạn hiệu lực của gói bắt buộc phải là số nguyên dương $\ge 1$ ngày.
- **Cấp bậc Huấn luyện viên:** Phải thuộc danh mục enum hợp lệ: `ALL`, `JUNIOR`, `SENIOR`, `MASTER`.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP phản hồi (200 OK) |
| `message` | Thông báo kết quả thực hiện ("Cập nhật gói tập huấn luyện viên thành công") |
| `data` | Đối tượng bản ghi gói tập sau khi được cập nhật đầy đủ trong Database |
| `data.id` | Mã UUID định danh của gói tập |
| `data.name` | Tên gói tập huấn luyện viên đã cập nhật |
| `data.type` | Loại gói cố định (`PT`) |
| `data.trainerTier` | Cấp bậc Huấn luyện viên áp dụng đã cập nhật |
| `data.price` | Giá niêm yết trọn gói |
| `data.totalSessions` | Tổng số buổi tập |
| `data.durationDays` | Thời hạn hiệu lực tối đa (ngày) |
| `data.isActive` | Trạng thái mở bán sau cập nhật |
| `data.description` | Mô tả chi tiết của gói tập |
| `data.benefits` | Mảng danh sách đặc quyền dịch vụ |
| `data.facilityPrivileges` | Mảng danh sách phân khu sàn tập được phép dùng |
