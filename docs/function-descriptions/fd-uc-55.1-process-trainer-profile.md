# 3.55.1 Function: Process Trainer Profile (UC-55.1)

## 3.55.1.1 Function Description

- **Interface:** Management Dashboard Interface (Web Admin / Manager Portal)
- **Data Processing Overview:**
  - Xác thực phiên làm việc và kiểm tra phân quyền người dùng (chỉ cho phép các vai trò `MANAGER`, `SYSTEM_ADMIN`).
  - Tiếp nhận mã định danh Huấn luyện viên (`id`) từ tham số đường dẫn URL và quyết định xét duyệt từ payload `PATCH /api/trainers/admin/:id/approval` (`status`: `APPROVED` hoặc `REJECTED`, cùng `reason` khi từ chối).
  - Kiểm tra sự tồn tại của hồ sơ Huấn luyện viên trong cơ sở dữ liệu (`EX-01`). Nếu không tồn tại, kết thúc yêu cầu và ném lỗi `NotFoundException`.
  - Kiểm tra trạng thái hiện tại của hồ sơ (`EX-02`). Nếu hồ sơ đã ở trạng thái khác `PENDING` (đã duyệt hoặc đã từ chối trước đó), ngăn chặn cập nhật trùng lặp và ném lỗi `BadRequestException`.
  - **Trường hợp Từ chối (status = REJECTED - AF-1):**
    - Kiểm tra bắt buộc phải có lý do từ chối giải thích cho ứng viên (`EX-03`). Nếu thiếu lý do, ném lỗi `BadRequestException`.
    - Thực thi giao dịch cơ sở dữ liệu (`prisma.$transaction`):
      - Cập nhật trạng thái HLV `approval_status = REJECTED` trong bảng `trainers`.
      - Cập nhật các chứng chỉ đang ở trạng thái `PENDING` thành `REJECTED` trong bảng `trainer_certificates`.
    - Gửi email thông báo tự động kết quả thẩm định và lý do từ chối đến ứng viên qua `MailService`.
  - **Trường hợp Chấp nhận (status = APPROVED - Normal Flow):**
    - Kiểm tra quy tắc nghiệp vụ tuyển dụng (`BR-013`): Hồ sơ HLV bắt buộc phải có tối thiểu 1 chứng chỉ thể hình hợp lệ đính kèm.
    - Thực thi giao dịch cơ sở dữ liệu đồng bộ (`prisma.$transaction` / `EX-04`):
      - Cập nhật trạng thái HLV `approval_status = APPROVED` trong bảng `trainers`.
      - Kích hoạt tài khoản người dùng `status = ACTIVE` trong bảng `accounts`.
      - Tự động phê duyệt các chứng chỉ thể hình đính kèm đang ở trạng thái `PENDING` thành `APPROVED` và ghi nhận mã Quản lý duyệt (`mgr_id`) trong bảng `trainer_certificates` (`BR-014`).
    - Gửi email tự động chúc mừng và kích hoạt tài khoản Huấn luyện viên qua `MailService`.
  - Trả về đối tượng phản hồi thành công, cập nhật giao diện Modal và làm mới danh sách HLV.

## 3.55.1.2 Screen Layout

_Figure 55.1: Màn hình thao tác xét duyệt hồ sơ Huấn luyện viên (Chấp Nhận và Từ chối)_

Giao diện xét duyệt hồ sơ được tích hợp trực tiếp trên cửa sổ Modal Chi tiết Hồ sơ Huấn luyện viên (`TrainerDetailModal`):

- **Khu vực chân Modal (Modal Footer):**
  - *Chỉ hiển thị khi hồ sơ đang có trạng thái Chờ duyệt:*
  - **Nút Từ chối (Reject Button):** Nút màu đỏ viền mềm, biểu tượng dấu chéo (`XCircle`), nhấp vào để mở hộp thoại nhập lý do từ chối và xác nhận.
  - **Nút Chấp Nhận (Approve Button):** Nút màu xanh lục (Emerald), biểu tượng dấu tích (`CheckCircle2`), nhấp vào để mở hộp thoại xác nhận phê duyệt kích hoạt tài khoản.
  - **Nút Đóng:** Đóng cửa sổ chi tiết.
- **Hộp thoại xác nhận Phê duyệt hồ sơ (Approve Confirmation Modal):**
  - Biểu tượng tích xanh nổi bật và tiêu đề "Phê duyệt hồ sơ Huấn luyện viên".
  - Nội dung thông báo tóm tắt các hành động hệ thống: Kích hoạt tài khoản `ACTIVE`, tự động duyệt các chứng chỉ hợp lệ đính kèm, gửi email chúc mừng.
  - Nút Hủy bỏ và Nút Xác nhận duyệt (kèm hiệu ứng loading xoay vòng khi đang xử lý).
- **Hộp thoại xác nhận Từ chối hồ sơ (Reject Confirmation Modal):**
  - Biểu tượng cảnh báo màu đỏ và tiêu đề "Từ chối hồ sơ Huấn luyện viên".
  - Ô nhập văn bản nhiều dòng (Textarea) "Lý do từ chối": Bắt buộc nhập để giải thích nguyên nhân hồ sơ không đạt chuẩn cho ứng viên.
  - Thông báo lỗi hiển thị tức thì nếu người dùng để trống lý do (`EX-03`).
  - Nút Hủy bỏ và Nút Xác nhận từ chối.

## 3.55.1.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | `UUID` | Có | Mã định danh duy nhất của Huấn luyện viên cần xét duyệt |
| `status` | `string` | Có | Quyết định thẩm định: `APPROVED` (Chấp nhận) hoặc `REJECTED` (Từ chối) |
| `reason` | `string` | Bắt buộc khi từ chối | Lý do từ chối hồ sơ (bắt buộc khi `status` = `REJECTED` theo `EX-03`) |

### Validation Rules

- Người gửi yêu cầu phải có phiên đăng nhập hợp lệ với JWT Bearer Token.
- Vai trò tài khoản người dùng phải là `Role.MANAGER` hoặc `Role.SYSTEM_ADMIN`.
- Trường `status` bắt buộc phải là một trong hai giá trị hợp lệ: `APPROVED` hoặc `REJECTED`.
- Ràng buộc tồn tại (`EX-01`): Hồ sơ Huấn luyện viên phải tồn tại trong cơ sở dữ liệu.
- Ràng buộc chống trùng lặp (`EX-02`): Hồ sơ phải đang ở trạng thái `PENDING`. Nếu đã là `APPROVED` hoặc `REJECTED`, hệ thống từ chối cập nhật lại.
- Ràng buộc lý do từ chối (`EX-03`): Khi `status` là `REJECTED`, trường `reason` bắt buộc phải có giá trị không rỗng.
- Ràng buộc chứng chỉ tối thiểu (`BR-013`): Khi `status` là `APPROVED`, hồ sơ phải có ít nhất 1 chứng chỉ thể hình đính kèm.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `success` | `boolean` | Trạng thái thực thi thành công (`true`) |
| `message` | `string` | Thông báo kết quả xử lý ("Phê duyệt hồ sơ Huấn luyện viên thành công!" hoặc "Đã từ chối hồ sơ Huấn luyện viên.") |
| `trainerId` | `UUID` | Mã định danh của Huấn luyện viên vừa được xét duyệt |
| `approvalStatus` | `string` | Trạng thái phê duyệt mới (`APPROVED` hoặc `REJECTED`) |
| `reason` | `string \| null` | Lý do từ chối được lưu trữ (nếu là thao tác từ chối) |
