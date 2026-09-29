# 3.55.3 Function: View Trainers List (UC-55.3)

## 3.55.3.1 Function Description

- **Interface:** Management Dashboard Interface (Web Admin / Manager Portal)
- **Data Processing Overview:**
  - Xác thực phiên làm việc và kiểm tra phân quyền (chỉ cho phép các vai trò `MANAGER`, `SYSTEM_ADMIN`).
  - Tiếp nhận các tham số truy vấn tìm kiếm tự do theo từ khóa (`search`) và bộ lọc trạng thái phê duyệt hồ sơ (`approvalStatus`: `ALL`, `APPROVED`, `PENDING`, `REJECTED`) cùng phân trang (`page`, `limit`).
  - Truy vấn danh sách Huấn luyện viên cá nhân (PT) và tổng số lượng bản ghi thỏa mãn điều kiện lọc từ cơ sở dữ liệu PostgreSQL thông qua Prisma ORM.
  - Trả về danh sách HLV với các thông tin cơ bản: họ tên, email, số điện thoại liên hệ, ảnh đại diện, chuyên môn chính, số năm kinh nghiệm, đánh giá trung bình và trạng thái duyệt hồ sơ.

## 3.55.3.2 Screen Layout

_Figure 55.3: Màn hình danh sách Huấn luyện viên cá nhân (Manager/Admin)_

Giao diện quản lý được tinh gọn, tập trung hiển thị các thông tin cơ bản của Huấn luyện viên và hỗ trợ duy nhất bộ lọc theo trạng thái duyệt hồ sơ:

- **Tiêu đề trang (Header):** Tiêu đề "Danh Sách Huấn Luyện Viên", phụ đề mô tả và nút "Làm mới" dữ liệu.
- **Ô tìm kiếm HLV (Search Input):** Nhập từ khóa tìm kiếm theo họ tên HLV, email, số điện thoại hoặc chuyên môn huấn luyện (hỗ trợ tự động debounce 350ms).
- **Dropdown Lọc Trạng Thái Duyệt Hồ Sơ:** Bộ lọc duy nhất bao gồm các tùy chọn:
  - *Tất cả duyệt hồ sơ* (`ALL`)
  - *Đã duyệt (APPROVED)*
  - *Chờ duyệt (PENDING)*
  - *Từ chối (REJECTED)*
- **Bảng danh sách Huấn luyện viên (Data Table):**
  - Cột *Huấn luyện viên*: Hiển thị ảnh đại diện (avatar), họ tên đầy đủ và thông tin liên hệ gộp gọn gàng (số điện thoại và email ngay dưới tên HLV).
  - Cột *Chuyên môn*: Hiển thị lĩnh vực đào tạo / thế mạnh chính.
  - Cột *Kinh nghiệm*: Số năm kinh nghiệm huấn luyện (căn giữa).
  - Cột *Đánh giá*: Điểm số đánh giá sao trung bình (thang điểm 5.0, căn giữa).
  - Cột *Trạng thái hồ sơ*: Badge màu thể hiện trạng thái duyệt: Đã duyệt (xanh lá), Chờ duyệt (vàng), Từ chối (đỏ).
  - Cột *Thao tác*: Nút bấm "Chi tiết" mở xem toàn bộ hồ sơ, bằng cấp và đánh giá học viên (UC-55.4).
- **Thanh phân trang (Pagination Bar):** Nút chuyển trang trước/sau, hiển thị trang hiện tại trên tổng số trang và tổng số lượng HLV.

## 3.55.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `search` | Từ khóa tìm kiếm theo họ tên, email, số điện thoại hoặc chuyên môn |
| `approvalStatus` | Bộ lọc trạng thái duyệt hồ sơ (`ALL`, `APPROVED`, `PENDING`, `REJECTED`) |
| `page` | Số thứ tự trang hiện tại (mặc định: 1) |
| `limit` | Số lượng bản ghi hiển thị trên mỗi trang (mặc định: 10) |

### Validation Rules

- Người dùng gửi yêu cầu bắt buộc phải có JWT Token hợp lệ và có vai trò quản trị: `Role.MANAGER` hoặc `Role.SYSTEM_ADMIN`.
- Tham số `page` phải là số nguyên dương >= 1.
- Tham số `limit` phải là số nguyên dương trong khoảng từ 1 đến 100.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `trainers` | Danh sách các đối tượng HLV chứa `id`, `fullName`, `email`, `phone`, `avatarUrl`, `specialization`, `experienceYears`, `ratingAvg`, `approvalStatus`, `verifiedCertificatesCount` |
| `pagination` | Thông tin phân trang: `page`, `limit`, `totalItems`, `totalPages` |
