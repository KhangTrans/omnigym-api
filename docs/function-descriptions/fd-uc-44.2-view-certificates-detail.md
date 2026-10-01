# 3.44.2 Function: View Certificates Detail (UC-44.2)

## 3.44.2.1 Function Description

- **Interface:** Web Page (`/trainer/profile`) — Certificate Detail Modal.
- **Data Processing Overview:**
  - Receive: Tiếp nhận yêu cầu xem chi tiết một chứng chỉ chuyên môn (`GET /api/trainers/certificates/:id`) kèm JWT Bearer Token trong `Authorization` header và tham số đường dẫn `id` (`certId`).
  - Validate: Xác thực phiên đăng nhập qua `JwtAuthGuard`, kiểm tra phân quyền `RolesGuard` (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`), trích xuất mã người dùng `userId` (`sub`) từ token payload.
  - Check Existence: Truy vấn bảng `trainer_certificates` theo khóa chính `id = :certId` kèm thông tin liên kết `managers`. Nếu không tìm thấy, trả về mã lỗi HTTP 404 `NotFoundException` (EX-01).
  - Check Ownership: Xác thực quyền sở hữu `cert.trainerId === userId` (hoặc tài khoản có quyền Quản lý). Nếu chứng chỉ thuộc HLV khác, trả về lỗi HTTP 403 `ForbiddenException` (EX-02).
  - Map & Format: Đóng gói dữ liệu chứng chỉ gồm tên văn bằng (`name`), đơn vị cấp (`issuer`), ảnh scan (`certificateUrl`), ngày cấp (`issueDate`), ngày hết hạn (`expiryDate`), trạng thái kiểm định (`status`) và người phê duyệt (`reviewedBy`) tuân thủ `BR-013` và `BR-014`.
  - Return: Trả về đối tượng `TrainerCertificateDto` với mã phản hồi HTTP 200 OK.

---

## 3.44.2.2 Screen Layout

[Insert UI screenshot here]

*Figure xx: Certificate Detail Modal*

Hộp thoại chi tiết hiển thị toàn diện thông tin văn bằng và bản scan chứng chỉ:

- **Modal Header:** Tiêu đề "Chi tiết văn bằng & Chứng chỉ" kèm nút icon đóng (X).
- **Certificate Document Preview Panel (Cột trái):**
  - Khung hiển thị bản scan chứng chỉ chuyên nghiệp, giữ nguyên tỷ lệ ảnh thực tế.
  - Hiệu ứng rê chuột: Nút "Phóng to" (mở ảnh toàn màn hình qua Lightbox) và nút "Mở ảnh gốc" (mở tab mới trên Cloudinary).
  - Trạng thái rỗng: Nếu chưa có tệp ảnh đính kèm, hiển thị khung placeholder báo chưa có tệp.
- **Certificate Metadata & Verification Panel (Cột phải):**
  - **Tên chứng chỉ / Văn bằng (`name`):** Hiển thị nổi bật tên chứng chỉ (ví dụ: NASM Certified Personal Trainer).
  - **Đơn vị cấp bằng (`issuer`):** Tên tổ chức uy tín cấp chứng nhận (ví dụ: National Academy of Sports Medicine).
  - **Ngày cấp (`issueDate`) & Thời hạn (`expiryDate`):** Hiển thị rõ ràng ngày cấp và ngày hết hiệu lực (hoặc "Vô thời hạn").
  - **Khung thông tin trạng thái kiểm định:**
    - Trạng thái `APPROVED`: Khung nền xanh lá với huy hiệu "Đã xác thực & Công nhận" (BR-011). Kèm thông tin người duyệt nếu có.
    - Trạng thái `PENDING`: Khung nền vàng với huy hiệu "Đang chờ xét duyệt" (BR-014) — thông báo chứng chỉ đang trong quá trình đối soát chuyên môn bởi Quản lý phòng gym.
    - Trạng thái `REJECTED`: Khung nền đỏ với huy hiệu "Không đạt yêu cầu" (BR-013) — thông báo hình ảnh scan chưa rõ nét hoặc chứng chỉ chưa đáp ứng tiêu chuẩn kiểm định.
- **Modal Footer:** Nút "Đóng" để quay lại danh sách hồ sơ cá nhân.

---

## 3.44.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token cung cấp trong HTTP Request Header để xác thực phiên đăng nhập của HLV. |
| `id` | Mã định danh duy nhất của chứng chỉ cần xem chi tiết (UUID). |

### Validation Rules

- **Xác thực phiên làm việc:** Yêu cầu JWT Bearer Token hợp lệ, chưa hết hạn và thuộc quyền của `TRAINER` (hoặc `MANAGER`, `SYSTEM_ADMIN`).
- **Kiểm tra tồn tại chứng chỉ (EX-01):** Bản ghi chứng chỉ tương ứng với `certId` phải tồn tại trong bảng `trainer_certificates`.
- **Ràng buộc quyền sở hữu (EX-02):** Huấn luyện viên chỉ được phép xem chi tiết chứng chỉ thuộc về chính tài khoản của mình.
- **Tiêu chuẩn văn bằng (BR-013):** Chứng chỉ phải thuộc các tổ chức chuyên môn uy tín để được hội đồng xem xét công nhận.
- **Nguyên tắc thẩm định Quản lý (BR-014):** Chứng chỉ luôn ở trạng thái `PENDING` cho đến khi Quản lý phòng gym trực tiếp đối soát và phê duyệt.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất của chứng chỉ (UUID). |
| `name` | Tên chứng chỉ / bằng cấp chuyên môn (`certificate_name`). |
| `issuer` | Đơn vị / tổ chức cấp bằng (`issuing_org`). |
| `certificateUrl` | Đường dẫn tệp ảnh / scan chứng chỉ đã lưu trữ trên đám mây. |
| `issueDate` | Ngày cấp chứng chỉ. |
| `expiryDate` | Ngày hết hạn của chứng chỉ (null nếu vô thời hạn). |
| `status` | Trạng thái thẩm định (`PENDING`, `APPROVED`, `REJECTED`). |
| `reviewedBy` | Họ tên Quản lý đã thực hiện phê duyệt chứng chỉ (nếu có). |
