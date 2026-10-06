# 3.55.2 Function: Verify Trainer Certificates (UC-55.2)

## 3.55.2.1 Function Description

- **Interface:** Management Dashboard Interface (Web Admin / Manager Portal - Trainer Management Screen: `/admin/trainers`)
- **Data Processing Overview:**
  - Authenticate active session and verify managerial roles (chỉ tài khoản có vai trò `MANAGER` mới được cấp quyền truy cập và thao tác thẩm định).
  - **1. Truy xuất danh sách hàng đợi chứng chỉ chờ duyệt (`GET /api/trainers/admin/certificates/pending`):**
    - Hệ thống lọc các bản ghi trong bảng `trainer_certificates` thỏa mãn đồng thời 2 điều kiện:
      - Trạng thái chứng chỉ là `status = PENDING`.
      - Huấn luyện viên sở hữu chứng chỉ đã được phê duyệt làm việc chính thức (`trainer.approval_status = APPROVED`).
    - Kết xuất kèm thông tin định danh của HLV (`fullName`, `email`, `avatarUrl`, `specialization`) để hiển thị lên bảng chờ duyệt.
  - **2. Thẩm định và cập nhật quyết định (`PATCH /api/trainers/admin/certificates/:id/verify`):**
    - Tiếp nhận mã định danh chứng chỉ (`id`) từ URL path parameters và payload quyết định (`status`: `APPROVED` hoặc `REJECTED`, cùng `reason` khi từ chối).
    - Kiểm tra sự tồn tại của chứng chỉ trong cơ sở dữ liệu (`EX-01`). Nếu không tìm thấy, từ chối yêu cầu và trả về `NotFoundException`.
    - Kiểm tra trạng thái hiện tại của chứng chỉ (`EX-02`). Nếu chứng chỉ không còn ở trạng thái `PENDING` (đã được duyệt hoặc từ chối trước đó), ngăn chặn xử lý trùng lặp và trả về `BadRequestException`.
    - **Luồng từ chối (status = REJECTED - AF-1):**
      - Bắt buộc phải có lý do giải thích từ chối (`EX-03`). Nếu để trống, hệ thống ném ra `BadRequestException`.
      - Cập nhật trạng thái chứng chỉ sang `status = REJECTED` trong bảng `trainer_certificates`.
      - Tự động gửi email thông báo từ chối kèm lý do chi tiết đến địa chỉ email của HLV thông qua `MailService`.
    - **Luồng phê duyệt (status = APPROVED - Normal Flow):**
      - Tuân thủ quy tắc nghiệp vụ bằng cấp (`BR-013` & `BR-014`): Chứng chỉ chuyên môn hợp lệ được công nhận.
      - Cập nhật trạng thái chứng chỉ sang `status = APPROVED` và ghi nhận mã Quản lý thực hiện phê duyệt (`mgr_id = manager.mgr_id`) vào cơ sở dữ liệu (`BR-014`).
      - Tự động gửi email chúc mừng và xác nhận kích hoạt chứng chỉ đến địa chỉ email của HLV thông qua `MailService`.
      - Kích hoạt huy hiệu xác thực bằng cấp trên hồ sơ công khai của HLV (`BR-011`).
    - Trả về kết quả thành công, đóng modal thẩm định và tự động làm mới hàng đợi chứng chỉ chờ duyệt.

---

## 3.55.2.2 Screen Layout

*Figure 55.2: Verify Trainer Certificates Screen (Tab View & Verification Modal)*

Chức năng thẩm định chứng chỉ bổ sung được tích hợp trực tiếp trên trang Quản lý Huấn luyện viên (`/admin/trainers`), được phân quyền hiển thị riêng cho tài khoản Quản lý (`MANAGER`):

- **Thanh điều hướng Tab (Dành riêng cho Manager):**
  - **Tab 1 - Danh Sách Huấn Luyện Viên:** Quản lý toàn bộ danh sách HLV, tìm kiếm, lọc và xem chi tiết hồ sơ (UC-55.3, UC-55.4, UC-55.1).
  - **Tab 2 - Duyệt Chứng Chỉ Bổ Sung (UC-55.2):** Tab thẩm định chứng chỉ mới nộp kèm huy hiệu số đếm (Badge) hiển thị tổng số chứng chỉ đang chờ xử lý (`pendingCerts.length`).
- **Nội dung Bảng Hàng Đợi Chứng Chỉ Chờ Duyệt (Tab 2):**
  - *Header hàng đợi:* Tiêu đề "Hàng Đợi Chứng Chỉ Chờ Thẩm Định", mô tả tóm tắt quy trình và nút "Làm mới" dữ liệu với hiệu ứng xoay spinner.
  - *Bảng danh sách:*
    - Cột *Huấn Luyện Viên*: Ảnh đại diện (Avatar), Họ và tên, Email liên hệ.
    - Cột *Tên Chứng Chỉ*: Tên chứng chỉ chuyên môn bổ sung (VD: ACE Certified Personal Trainer).
    - Cột *Đơn Vị Cấp*: Tổ chức/Học viện cấp bằng (VD: American Council on Exercise).
    - Cột *Ngày Cấp / Hạn Dùng*: Ngày cấp chứng chỉ và ngày hết hạn (hoặc Vô thời hạn).
    - Cột *Trạng Thái*: Huy hiệu mềm màu hổ phách "Chờ duyệt" kèm icon Sparkles.
    - Cột *Thao Tác*: Nút bấm viền xanh ngọc "Thẩm định" mở popup modal xem chi tiết.
  - *Trạng thái rỗng (Empty State):* Khi không có chứng chỉ nào chờ duyệt, hiển thị icon hộp thư rỗng cùng thông báo "Không có chứng chỉ nào đang chờ duyệt".
- **Cửa sổ Modal Thẩm Định Chứng Chỉ (`VerifyCertificateModal`):**
  - *Header Modal:* Icon huy hiệu xanh ngọc, tiêu đề "Thẩm Định Chứng Chỉ HLV", thông tin tên và email của HLV, nút đóng (X).
  - *Khung tóm tắt thông tin:* Hiển thị dạng thẻ lưới gồm 4 trường dữ liệu: Tên chứng chỉ, Đơn vị cấp, Ngày cấp, Hạn dùng.
  - *Khung xem ảnh chứng chỉ gốc:*
    - Hiển thị hình ảnh scan/chụp bản gốc của chứng chỉ với độ tương phản cao.
    - Nút liên kết "Mở ảnh gốc" mở ảnh kích thước đầy đủ sang tab mới của trình duyệt.
  - *Khung nhập lý do từ chối:* Xuất hiện khi Quản lý chọn thao tác từ chối, gồm ô textarea bắt buộc nhập nội dung phản hồi cho HLV.
  - *Footer Actions:*
    - Nút "Đóng" modal.
    - Nút "Từ Chối" (nền đỏ viền mềm) chuyển sang chế độ nhập lý do từ chối.
    - Nút "Phê Duyệt" (nền xanh ngọc emerald nổi bật) thực hiện duyệt chứng chỉ ngay lập tức.
    - Nút "Xác Nhận Từ Chối" (nền đỏ tươi) gửi quyết định từ chối khi đã nhập xong lý do.

---

## 3.55.2.3 Function Details

### Input Data

**1. Yêu cầu lấy danh sách chứng chỉ chờ duyệt (`GET /api/trainers/admin/certificates/pending`):**
- Headers: `Authorization: Bearer <JWT_Token>` (Role: `MANAGER`).

**2. Quyết định thẩm định chứng chỉ (`PATCH /api/trainers/admin/certificates/:id/verify`):**

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất của chứng chỉ trong bảng `trainer_certificates` (UUID) |
| `status` | Quyết định thẩm định: `APPROVED` (Phê duyệt) hoặc `REJECTED` (Từ chối) |
| `reason` | Lý do từ chối chứng chỉ (Bắt buộc khi `status` = `REJECTED` theo `EX-03`) |

### Validation Rules

- Yêu cầu JWT Bearer Token hợp lệ, chưa hết hạn.
- Phân quyền nghiêm ngặt: Vai trò người dùng bắt buộc là `Role.MANAGER`. Tài khoản Quản trị viên (`ADMIN`) hoặc vai trò khác không được cấp quyền thao tác trên endpoint này.
- Dữ liệu trường `status` phải nằm trong danh mục enum cho phép: `APPROVED` hoặc `REJECTED`.
- Ràng buộc tồn tại (`EX-01`): Bản ghi chứng chỉ phải tồn tại trong cơ sở dữ liệu.
- Ràng buộc trạng thái (`EX-02`): Chứng chỉ phải đang ở trạng thái `PENDING`. Nếu đã là `APPROVED` hoặc `REJECTED`, hệ thống từ chối cập nhật lặp lại.
- Ràng buộc lý do từ chối (`EX-03`): Khi `status` là `REJECTED`, trường `reason` bắt buộc không được để trống hoặc chỉ chứa khoảng trắng.
- Ràng buộc thẩm định người duyệt (`BR-014`): Khi phê duyệt, hệ thống bắt buộc phải truy xuất và gán mã Quản lý duyệt (`mgr_id`) vào chứng chỉ.

### Output Data

**1. Phản hồi danh sách chứng chỉ chờ duyệt:**
- Trả về mảng các đối tượng chứng chỉ gồm: `id`, `certificateName`, `issuingOrg`, `certificateUrl`, `issueDate`, `expiryDate`, `status`, kèm thông tin Trainer (`id`, `fullName`, `email`, `phone`, `avatarUrl`, `specialization`).

**2. Phản hồi kết quả thẩm định chứng chỉ:**

| Data Name | Description |
| :--- | :--- |
| `success` | Trạng thái thực thi thao tác thành công (`true`) |
| `message` | Thông báo kết quả ("Đã phê duyệt chứng chỉ thành công." hoặc "Đã từ chối chứng chỉ.") |
| `certificateId` | Mã định danh của chứng chỉ vừa được xử lý |
| `status` | Trạng thái mới của chứng chỉ (`APPROVED` hoặc `REJECTED`) |
