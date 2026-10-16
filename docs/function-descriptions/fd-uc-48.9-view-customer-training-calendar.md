# 3.48.9 Function: Xem Lịch Tập Của Học Viên (UC-48.9: View Customer Training Calendar)

## 3.48.9.1 Function Description
- **Interface:** Web Management Portal Interface (Phân hệ Huấn luyện viên - Trainer Portal).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu xem Bàn cờ lịch tập của học viên theo mã học viên (`customerId`) và tham số khoảng thời gian (`startDate`, `endDate`, `viewMode`: 1 tuần / 2 tuần / 4 tuần) từ Huấn luyện viên (`Role.TRAINER`).
  - Kiểm tra tính hợp lệ của mã định danh học viên và xác thực thông tin học viên trong cơ sở dữ liệu (`customers.id`).
  - Xác định khoảng thời gian truy vấn lịch (Mặc định: 2 tuần bắt đầu từ Thứ 2 của tuần hiện tại).
  - Truy xuất toàn bộ danh sách các ca tập thực tế (`workout_sessions`) của học viên trong khoảng thời gian đã chọn, bao gồm: tên bài tập, số hiệp, số rep, mức tạ, khung giờ tập (`startTime`, `endTime`), trạng thái buổi tập (`SCHEDULED`, `COMPLETED`, `RESCHEDULED`, `CANCELLED`).
  - Truy xuất toàn bộ các khung giờ rảnh hàng tuần mà học viên đã cài đặt (`customer_availabilities`) theo từng thứ trong tuần (`dayOfWeek: 2..8`).
  - Truy xuất thông tin tiến độ gói hợp đồng PT đang hoạt động (`customer_packages` có `status = ACTIVE`): tổng số buổi, số buổi còn lại (`remaining_sessions`), ngày bắt đầu và ngày kết thúc hợp đồng theo quy định **BR-105**.
  - Truy xuất thông tin giáo án rèn luyện đang kích hoạt (`workout_plans` có `status = ACTIVE`) của học viên.
  - Tổng hợp và định dạng dữ liệu trả về theo cấu trúc Bàn cờ lịch tuần (Calendar Grid) tương ứng với giao diện Ảnh 7.

---

## 3.48.9.2 Screen Layout

*Figure 48.9: Bàn Cờ Lịch Tập Học Viên (Tab Training - Calendar Grid View)*

Giao diện là phân hệ hiển thị dạng Bàn cờ lịch thời khóa biểu (Calendar Grid) trong trang Chi tiết học viên (`/trainer/customers/[id]`), trực quan theo phong cách nền tối (Dark mode) như Ảnh 7:

- **[Thanh Tabs Phân Hệ]:** Gồm các tab: Overview (Tổng quan), **Training (Luyện tập - Tab đang kích hoạt)**, Metrics (Chỉ số thể hình), Nutrition (Kế hoạch dinh dưỡng).
- **[Nút Hôm nay (Today Button)]:** Nút điều hướng nhanh đưa bàn cờ lịch về tuần có ngày hiện tại.
- **[Thanh điều hướng khoảng thời gian (< Range >)]:** Hiển thị khoảng thời gian đang xem (ví dụ: `< 12 Thg 10 - 25 Thg 10 >`) kèm 2 nút mũi tên chuyển tuần trước / tuần sau.
- **[Bộ lọc chế độ (View Filter Toggle)]:** Chuyển đổi giữa `Assignment` (Lịch tập hiện tại/sắp tới) và `History` (Lịch sử các buổi đã hoàn thành).
- **[Bộ chuyển đổi khung nhìn (View Mode Selector)]:** Gồm 3 nút chọn phạm vi hiển thị: `1 Week` (1 Tuần), `2 Week` (2 Tuần - Mặc định như Ảnh 7), `4 Week` (4 Tuần).
- **[Nút Gán giáo án (+ Save as Program / Assign Plan)]:** Nút bấm nổi bật ở góc trên bên phải để mở modal gán giáo án vào lịch rảnh học viên.
- **[Bàn cờ lịch 7 cột (Calendar Grid Table)]:**
  - 7 cột tương ứng với các thứ trong tuần: `MON (T2)`, `TUE (T3)`, `WED (T4)`, `THU (T5)`, `FRI (T6)`, `SAT (T7)`, `SUN (CN)`.
  - Hàng tuần hiển thị số ngày trong tháng (12, 13, 14, 15, 16...).
  - Vòng tròn màu xanh nổi bật đánh dấu ngày hôm nay (ví dụ: ngày 16 như Ảnh 7).
  - Huy hiệu nhỏ mờ trên các ô ngày thể hiện khung giờ rảnh học viên đã đăng ký (ví dụ: `Rảnh: 07:00 - 08:30`).
  - **[Thẻ Buổi Tập (Session Card)]:** Card màu đen/xanh đậm nằm trong các ô ngày có buổi tập:
    - Tiêu đề buổi tập in hoa đậm (ví dụ: `NGUC VA TAY SAU`, `LOWER BODY 40:20 5X5...`).
    - Số lượng bài tập kèm nút dấu cộng: `+ 3 more exercises`, nút `+` nhỏ bên cạnh.
    - Huy hiệu trạng thái ca tập: `REGULAR / SCHEDULED`.
    - Nút menu `...` trên góc card: Mở menu xem chi tiết bài tập hoặc xóa buổi tập.
  - **[Nút Thêm Buổi Tập (+ Button)]:** Hiển thị khi rê chuột vào ô ngày trống để mở modal thêm nhanh ca tập vào ngày đó (UC-48.4).

---

## 3.48.9.3 Function Details

### Input Data
| Data Name | Description |
| :--- | :--- |
| `customerId` | Mã UUID định danh học viên cần xem lịch tập (truyền qua Path Parameter) |
| `startDate` | Ngày bắt đầu khoảng thời gian xem lịch (định dạng `YYYY-MM-DD`, tùy chọn) |
| `endDate` | Ngày kết thúc khoảng thời gian xem lịch (định dạng `YYYY-MM-DD`, tùy chọn) |
| `viewMode` | Chế độ xem lịch (`1week`, `2weeks`, `4weeks`, mặc định là `2weeks`) |

### Validation Rules
- **Quyền hạn tác tử:** Chỉ người dùng đăng nhập có vai trò `TRAINER` mới được phép truy xuất dữ liệu lịch tập của học viên.
- **Mã học viên hợp lệ:** `customerId` bắt buộc phải là chuỗi UUID phiên bản 4 hợp lệ và phải tồn tại bản ghi trong bảng `customers`.
- **Định dạng ngày:** Nếu có truyền `startDate` hoặc `endDate`, bắt buộc phải đúng định dạng ngày chuẩn ISO `YYYY-MM-DD`.
- **Chế độ xem hợp lệ:** `viewMode` chỉ được nhận một trong ba giá trị hợp lệ: `1week`, `2weeks`, `4weeks`.

### Output Data
| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP phản hồi (`200 OK`) |
| `message` | Thông điệp thông báo thành công ("Truy xuất dữ liệu lịch tập học viên thành công.") |
| `customer` | Thông tin cơ bản của học viên (Mã học viên, Họ tên, Mã code, Avatar URL) |
| `viewMode` | Chế độ xem lịch đang được áp dụng (`1week`, `2weeks`, `4weeks`) |
| `startDate` | Ngày bắt đầu thực tế của khoảng thời gian xem lịch (`YYYY-MM-DD`) |
| `endDate` | Ngày kết thúc thực tế của khoảng thời gian xem lịch (`YYYY-MM-DD`) |
| `ptPackage` | Thông tin gói hợp đồng PT (Tên gói, Tổng số buổi, Số buổi còn lại `remaining_sessions`, Ngày hết hạn) |
| `activePlan` | Thông tin giáo án rèn luyện đang kích hoạt của học viên (Tên giáo án, Mục tiêu, Số tuần, Số buổi/tuần) |
| `sessions` | Danh sách mảng các ca tập trong khoảng thời gian (ID ca tập, Ngày, Thứ, Giờ bắt đầu, Giờ kết thúc, Trạng thái, Tên buổi tập, Danh sách bài tập con) |
| `availabilities` | Danh sách các khung giờ rảnh hàng tuần học viên đã đăng ký (Thứ trong tuần, Giờ bắt đầu, Giờ kết thúc, Ghi chú) |
