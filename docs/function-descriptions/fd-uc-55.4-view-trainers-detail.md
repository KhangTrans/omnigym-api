# 3.55.4 Function: View Trainers Detail (UC-55.4)

## 3.55.4.1 Function Description

- **Interface:** Management Dashboard Interface (Web Admin / Manager Portal)
- **Data Processing Overview:**
  - Xác thực phiên làm việc và kiểm tra phân quyền người dùng (chỉ cho phép các vai trò `MANAGER`, `SYSTEM_ADMIN`).
  - Tiếp nhận mã định danh Huấn luyện viên (`id`) từ tham số đường dẫn URL (`GET /api/trainers/admin/:id`).
  - Truy vấn hồ sơ toàn diện của Huấn luyện viên từ cơ sở dữ liệu PostgreSQL thông qua Prisma ORM:
    - Bảng `trainers` kết hợp với bảng `accounts` để lấy đầy đủ thông tin cá nhân bao gồm số điện thoại unmasked (`BR-012`), số Căn cước công dân (`identity_number`), ảnh CCCD mặt trước (`identity_card_front`) và ảnh CCCD mặt sau (`identity_card_back`).
    - Bảng `trainer_certificates` truy xuất toàn bộ danh sách chứng chỉ thể hình của HLV bao gồm thông tin chi tiết và đường dẫn hình ảnh chứng chỉ (`certificate_url`).
    - Bảng `trainer_reviews` kết hợp với bảng `customers` để lấy danh sách đánh giá, số sao và phản hồi từ học viên.
    - Bảng `workout_sessions` thống kê tổng số ca dạy đã hoàn thành thực tế (`BR-011`).
    - Bảng `customer_packages` thống kê tổng số học viên hiện đang kèm (gói tập đang kích hoạt).
    - Bảng `packages` lấy danh sách các gói dịch vụ PT mở bán.
  - Trả về đối tượng `TrainerProfileResponseDto` chi tiết, hiển thị trực quan thông qua cửa sổ Modal chi tiết (`TrainerDetailModal`).

## 3.55.4.2 Screen Layout

_Figure 55.4: Cửa sổ Modal chi tiết thành tích và hồ sơ Huấn luyện viên cá nhân (Manager/Admin)_

Giao diện chi tiết được tổ chức dạng Modal hiện đại, chia thành các phân khu rõ ràng theo nghiệp vụ:

- **Khung tiêu đề (Modal Header):** Biểu tượng huy hiệu, tiêu đề "Chi Tiết Hồ Sơ Huấn Luyện Viên", mã định danh HLV và nút đóng modal.
- **Thẻ định danh HLV (Profile Card):**
  - Ảnh chân dung đại diện cỡ lớn.
  - Họ tên đầy đủ và Badge trạng thái phê duyệt hồ sơ (`Đã duyệt`, `Chờ duyệt`, `Từ chối`).
  - Lĩnh vực chuyên môn chính.
  - Thông tin liên hệ unmasked: Địa chỉ email và số điện thoại liên lạc trực tiếp của HLV (`BR-012`).
- **Thống kê chỉ số KPI tổng quan:**
  - *Với HLV đã được duyệt/hoạt động (4 KPI Cards):*
    - *Điểm đánh giá trung bình*: Điểm sao (thang 5.0) cùng tổng số lượt học viên đánh giá.
    - *Số học viên đang kèm*: Số lượng khách hàng đang có gói PT đang hoạt động với HLV.
    - *Ca dạy hoàn thành*: Tổng số buổi tập đã hoàn thành thực tế (`BR-011`).
    - *Kinh nghiệm*: Số năm thâm niên làm việc trong ngành huấn luyện thể hình.
  - *Với HLV đang chờ duyệt (PENDING):*
    - Tự động ẩn 3 thẻ thống kê vận hành (Điểm đánh giá, Học viên đang kèm, Ca dạy hoàn thành) do HLV mới chưa từng giảng dạy tại phòng gym.
    - Hiển thị thông số thẩm định hồ sơ: Số năm kinh nghiệm chuyên môn và tổng số chứng chỉ nộp kèm.
- **Thanh điều hướng phân loại (Navigation Tabs):**
  - **Tab 1: Tiểu sử & CCCD:** Đoạn giới thiệu bản thân, phong cách huấn luyện; khu vực hiển thị hình ảnh Căn cước công dân (Số CCCD, ảnh CCCD mặt trước và ảnh CCCD mặt sau từ bảng `trainers`) kèm tính năng click xem ảnh lớn (Lightbox); ngày tham gia hệ thống và mã định danh HLV.
  - **Tab 2: Chứng chỉ chuyên môn:** Danh sách các bằng cấp/chứng chỉ thể hình từ bảng `trainer_certificates` (tên bằng, tổ chức cấp, ngày cấp, hạn hiệu lực, huy hiệu trạng thái và hình ảnh chứng chỉ đính kèm kèm tính năng xem phóng to).
  - **Tab 3: Đánh giá từ học viên:** Danh sách các phản hồi nhận xét thực tế từ học viên (chỉ hiển thị khi HLV đã duyệt và có lịch sử giảng dạy).
- **Chân Modal (Modal Footer):**
  - **Nút Từ chối & Chấp Nhận:** Hai nút điều hướng hành động được thiết kế riêng. *Lưu ý: Chỉ hiển thị khi hồ sơ đang có icon/trạng thái Chờ duyệt (`approvalStatus === 'PENDING'`).*
  - **Nút Đóng:** Nút đóng modal chi tiết.

## 3.55.4.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | `UUID` | Mã định danh duy nhất của Huấn luyện viên cần xem chi tiết |

### Validation Rules

- Người gửi yêu cầu phải có phiên đăng nhập hợp lệ với JWT Bearer Token.
- Vai trò tài khoản phải thuộc danh sách được cấp phép: `Role.MANAGER` hoặc `Role.SYSTEM_ADMIN`.
- Tham số `id` phải là chuỗi UUID hợp lệ và tồn tại hồ sơ Huấn luyện viên trong hệ thống (nếu không tồn tại ném lỗi `404 Not Found`).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | `UUID` | Mã định danh Huấn luyện viên |
| `fullName` | `string` | Họ và tên đầy đủ |
| `email` | `string` | Địa chỉ email tài khoản |
| `phone` | `string` | Số điện thoại liên hệ đầy đủ (không che - BR-012) |
| `avatarUrl` | `string \| null` | Đường dẫn ảnh đại diện |
| `identityNumber` | `string \| null` | Số Căn cước công dân / Định danh từ bảng `trainers` |
| `identityCardFront` | `string \| null` | Đường dẫn hình ảnh CCCD mặt trước từ bảng `trainers` |
| `identityCardBack` | `string \| null` | Đường dẫn hình ảnh CCCD mặt sau từ bảng `trainers` |
| `specialization` | `string` | Chuyên môn đào tạo |
| `experienceYears` | `number` | Số năm kinh nghiệm làm việc |
| `bio` | `string \| null` | Giới thiệu tóm tắt / tiểu sử cá nhân |
| `approvalStatus` | `string` | Trạng thái duyệt hồ sơ (`APPROVED`, `PENDING`, `REJECTED`) |
| `ratingAvg` | `number` | Điểm đánh giá trung bình từ học viên |
| `reviewCount` | `number` | Tổng số lượng đánh giá nhận được |
| `completedSessions` | `number` | Tổng số buổi tập đã hướng dẫn thành công (BR-011) |
| `activeClients` | `number` | Số học viên đang kèm hiện tại |
| `joinedDate` | `Date` | Ngày tài khoản HLV được khởi tạo |
| `certificates` | `Array` | Danh sách toàn bộ chứng chỉ từ bảng `trainer_certificates` |
| `packages` | `Array` | Danh sách gói tập PT do HLV phụ trách |
| `reviews` | `Array` | Danh sách đánh giá và phản hồi của học viên |
