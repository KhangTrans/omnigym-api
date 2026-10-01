# 3.44.1 Function: View Certificates List (UC-44.1)

## 3.44.1.1 Function Description

- **Interface:** Web Page (`/trainer/profile`) — Trainer Profile Screen (Section: Văn bằng & Chứng chỉ chuyên môn).
- **Data Processing Overview:**
  - Receive: Tiếp nhận yêu cầu lấy danh sách chứng chỉ (`GET /api/trainers/certificates` hoặc tích hợp trong `GET /api/trainers/profile`) kèm JWT Bearer Token trong `Authorization` header.
  - Validate: Xác thực phiên đăng nhập qua `JwtAuthGuard`, kiểm tra quyền hạn `RolesGuard` (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`), trích xuất `userId` (`sub`) từ token payload.
  - Check Existence: Kiểm tra sự tồn tại của Huấn luyện viên trong bảng `trainers` theo `userId`. Nếu không tìm thấy, trả về lỗi HTTP 404 `NotFoundException` (EX-01).
  - Query Data: Truy vấn toàn bộ bản ghi chứng chỉ của HLV từ bảng `trainer_certificates` theo điều kiện `trainerId = :userId`, sắp xếp giảm dần theo ngày cấp (`issue_date DESC`).
  - Map & Format: Định dạng danh sách chứng chỉ bao gồm tên chứng chỉ (`certificate_name`), tổ chức cấp (`issuing_org`), ngày cấp (`issue_date`), ngày hết hạn (`expiry_date`), đường dẫn ảnh/scan (`certificate_url`) và trạng thái phê duyệt (`status`: `PENDING`, `APPROVED`, `REJECTED`) theo `BR-011`.
  - Return: Đóng gói danh sách vào mảng `TrainerCertificateDto[]` và trả về mã phản hồi HTTP 200 OK.

---

## 3.44.1.2 Screen Layout

[Insert UI screenshot here]

*Figure xx: View Certificates List Section*

Khung "Văn bằng & Chứng chỉ chuyên môn" hiển thị danh sách các văn bằng, chứng chỉ thể hình của HLV:

- **Section Header:** Tiêu đề khối "Văn bằng & Chứng chỉ chuyên môn" kèm số lượng chứng chỉ hiện có.
- **Certificate Item Card:** Mỗi chứng chỉ hiển thị trong một thẻ gọn gàng:
  - **Certificate Thumbnail:** Khung ảnh thu nhỏ xem trước bản scan chứng chỉ. Khi rê chuột có hiệu ứng phóng to và biểu tượng kính lúp; bấm vào để mở xem ảnh kích thước lớn (Lightbox).
  - **Certificate Title:** Tên chứng chỉ in đậm rõ ràng (ví dụ: NASM Certified Personal Trainer). Danh sách rút gọn không hiển thị nơi cấp bằng và ngày tháng để giữ giao diện thẻ trực quan và tinh gọn (chi tiết nơi cấp bằng và thời hạn được xem tại UC-44.2).
  - **Quick Actions:** Nút "Xem chi tiết" (mở modal chi tiết UC-44.2), nút "Xem phóng to" (mở lightbox trực tiếp) và liên kết "Mở tab mới" để xem tệp gốc trên Cloudinary.
  - **Status Badge:** Huy hiệu hiển thị trạng thái thẩm định theo mã màu tiêu chuẩn:
    - Huy hiệu xanh lá "Đã xác thực" (`APPROVED`): Chứng chỉ đã được Quản trị viên duyệt và hiển thị công khai (BR-011).
    - Huy hiệu vàng "Đang thẩm định" (`PENDING`): Chứng chỉ đang chờ Quản lý kiểm định hồ sơ.
    - Huy hiệu đỏ "Bị từ chối" (`REJECTED`): Chứng chỉ chưa đạt yêu cầu kiểm duyệt.
- **Empty State:** Khi chưa có chứng chỉ nào, hiển thị biểu tượng huy hiệu, thông báo "Chưa có chứng chỉ nào trong hồ sơ" và ghi chú quy định thẩm định của phòng gym.

---

## 3.44.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token cung cấp trong HTTP Request Header để xác thực phiên đăng nhập của HLV. |

### Validation Rules

- **Xác thực phiên làm việc:** Yêu cầu JWT Bearer Token hợp lệ, chưa hết hạn và thuộc quyền của `TRAINER` (hoặc `MANAGER`, `SYSTEM_ADMIN`).
- **Phân quyền truy cập (EX-01):** HLV chỉ được phép truy vấn và xem danh sách chứng chỉ thuộc về chính tài khoản của mình.
- **Kiểm tra tồn tại (EX-02):** Bản ghi HLV tương ứng với mã định danh người dùng (`sub`) phải tồn tại trong cơ sở dữ liệu.
- **Quy tắc trạng thái thẩm định (BR-014, BR-011):** Chứng chỉ được hiển thị chính xác theo trạng thái thẩm định thực tế (`PENDING`, `APPROVED`, `REJECTED`). Chỉ các chứng chỉ đã được Quản lý duyệt (`APPROVED`) mới mang huy hiệu "Đã xác thực" hiển thị trên hồ sơ công khai.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `[].id` | Mã định danh duy nhất của chứng chỉ (UUID). |
| `[].name` | Tên chứng chỉ / bằng cấp chuyên môn (`certificate_name`). |
| `[].issuer` | Tên đơn vị / tổ chức cấp chứng chỉ (`issuing_org`). |
| `[].certificateUrl` | Đường dẫn tệp ảnh / scan chứng chỉ đã lưu trữ trên đám mây. |
| `[].issueDate` | Ngày cấp chứng chỉ (định dạng ngày chuẩn ISO/Date). |
| `[].expiryDate` | Ngày hết hạn của chứng chỉ (nếu có, hoặc null nếu vô thời hạn). |
| `[].status` | Trạng thái thẩm định của chứng chỉ (`PENDING`, `APPROVED`, `REJECTED`). |
