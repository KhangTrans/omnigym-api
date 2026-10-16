# 3.48.4 Function: Gán Giáo Án & Lên Lịch Tập Cho Học Viên (UC-48.4: Assign & Schedule Workout Plan)

## 3.48.4.1 Function Description
- **Interface:** Web Management Portal Interface (Phân hệ Huấn luyện viên - Trainer Portal).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu gán giáo án vào ngày cụ thể trên Bàn cờ lịch học viên (Nút `+`) hoặc gán cả lộ trình nhiều tuần từ Huấn luyện viên (`Role.TRAINER`).
  - Kiểm tra tính hợp lệ và xác thực quyền sở hữu của Huấn luyện viên đối với giáo án được chọn (`workout_plans.trn_id === trainerId`).
  - Xác thực hợp đồng gói tập cá nhân (PT Package) đang hoạt động của học viên (`customer_packages` có `status = ACTIVE`, `packages.type = PT`, `end_date >= now` và `remaining_sessions > 0`) theo quy định **BR-105**.
  - Kiểm tra và ngăn chặn xung đột lịch kép (Double-booking): Không trùng vào ngày nghỉ hàng tuần / ngày nghỉ đột xuất đã duyệt của HLV (`trainer_day_offs`) và không trùng với ca dạy khác đã lên lịch của HLV theo quy định **BR-106**.
  - Thực thi lưu trữ phiên bản: Tự động chuyển toàn bộ các giáo án đang hoạt động trước đó của học viên sang trạng thái lưu trữ (`ARCHIVED`) theo quy tắc **BR-047**.
  - Khởi tạo ca tập thực tế: Lưu các bản ghi ca tập mới vào bảng `workout_sessions` với trạng thái `SCHEDULED` kèm ngày giờ chính xác và ghi chú bài tập.
  - Tự động tạo tin nhắn thông báo nội bộ (`messages`) gửi đến tài khoản học viên để cập nhật lịch luyện tập.

---

## 3.48.4.2 Screen Layout

*Figure 48.4: Modal Gán Giáo Án & Lên Lịch Buổi Tập Cho Học Viên*

Giao diện là một hộp thoại (Modal popup) hiện đại, nền tối (Dark mode) hiển thị khi Huấn luyện viên nhấn vào nút `+` trên một ô ngày thuộc Bàn cờ lịch hoặc nhấn nút "Gán giáo án" trong trang Chi tiết học viên:

- **[Tiêu đề Modal]:** Hiển thị rõ ngữ cảnh "Thêm buổi tập cho học viên [Tên học viên] - [Thứ, Ngày/Tháng/Năm]".
- **[Học viên (Thông tin chỉ đọc)]:** Hiển thị Họ tên học viên, Mã học viên, Tên gói PT hiện tại và Số buổi tập còn lại (`remaining_sessions`).
- **[Chọn giáo án bài tập (Select Dropdown)]:** Danh sách thả xuống chứa các giáo án rèn luyện hợp lệ trong kho giáo án cá nhân của HLV (hiển thị kèm mục tiêu và số lượng bài tập).
- **[Ngày tập (Date Display/Picker)]:** Hiển thị ngày được chọn trên bàn cờ lịch (định dạng YYYY-MM-DD), cho phép điều chỉnh nếu cần.
- **[Chọn khung giờ tập (Slot Dropdown)]:** Danh sách 8 slot tập chuẩn phòng gym (90 phút/slot). Hệ thống tự động gắn huy hiệu màu xanh lá `✓ Học viên rảnh` cho các khung giờ học viên đã đăng ký trong `customer_availabilities`, đồng thời cảnh báo màu đỏ hoặc vô hiệu hóa các khung giờ HLV bị trùng lịch/ngày nghỉ.
- **[Ghi chú buổi tập (Textarea)]:** Ô nhập liệu tùy chọn để HLV dặn dò học viên (ví dụ: "Chú ý khởi động kỹ khớp vai, kiểm soát nhịp thở").
- **[Nút Hủy bỏ (Secondary Button)]:** Đóng hộp thoại và giữ nguyên trạng thái lịch tập hiện tại.
- **[Nút Xác nhận gán lịch (Primary Button)]:** Thực hiện gửi yêu cầu tạo ca tập lên hệ thống, hiển thị biểu tượng loading khi đang xử lý.

---

## 3.48.4.3 Function Details

### Input Data
| Data Name | Description |
| :--- | :--- |
| `customerId` | Mã UUID định danh học viên nhận buổi tập (khóa ngoại `customers.id`) |
| `planId` | Mã UUID định danh giáo án bài tập được gán (khóa ngoại `workout_plans.id`) |
| `date` | Ngày diễn ra buổi tập (định dạng `YYYY-MM-DD`) |
| `slotNumber` | Số thứ tự slot tập chuẩn phòng gym (từ 1 đến 8) |
| `startTime` | Giờ bắt đầu buổi tập (định dạng `HH:mm`, ví dụ: `07:00`) |
| `endTime` | Giờ kết thúc buổi tập (định dạng `HH:mm`, ví dụ: `08:30`) |
| `sessionNotes` | Ghi chú dặn dò riêng của Huấn luyện viên cho ca tập (tùy chọn) |

### Validation Rules
- **Quyền hạn tác tử:** Chỉ người dùng đăng nhập có vai trò `TRAINER` mới được phép thực hiện chức năng.
- **Bắt buộc nhập:** `customerId`, `planId`, `date`, `slotNumber`, `startTime`, `endTime` không được để trống.
- **Định dạng dữ liệu:** `customerId` và `planId` phải là UUID phiên bản 4 hợp lệ; `date` phải đúng chuẩn ISO `YYYY-MM-DD`; `startTime` và `endTime` theo chuẩn `HH:mm`.
- **Ràng buộc gói PT (BR-105):** Học viên bắt buộc phải có hợp đồng gói tập PT đang `ACTIVE` với chính HLV thực hiện; ngày tập không được vượt quá ngày kết thúc gói (`date <= customer_packages.end_date`); số buổi còn lại phải lớn hơn 0 (`remaining_sessions > 0`).
- **Chặn trùng lịch & ngày nghỉ (BR-106):** Thời gian ca tập không được trùng vào ngày nghỉ tuần hoặc ngày nghỉ đột xuất đã duyệt của HLV (`trainer_day_offs`); không được chồng lấn thời gian với bất kỳ ca tập `SCHEDULED` nào khác của HLV.
- **Lưu trữ giáo án cũ (BR-047):** Khi kích hoạt giáo án mới cho học viên, các giáo án `ACTIVE` cũ của học viên đó tự động chuyển sang `ARCHIVED`.

### Output Data
| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP phản hồi (`201 Created` khi tạo buổi tập lẻ thành công) |
| `message` | Thông báo kết quả thân thiện (ví dụ: "Đã thêm buổi tập thành công vào lịch của học viên!") |
| `sessionId` | Mã UUID của bản ghi ca tập vừa được tạo trong bảng `workout_sessions` |
| `planName` | Tên giáo án bài tập được gán |
| `customerName` | Họ tên của học viên nhận lịch tập |
| `date` | Ngày diễn ra buổi tập (`YYYY-MM-DD`) |
| `dayOfWeek` | Thứ trong tuần theo chuẩn hệ thống (2: Thứ 2 ... 8: Chủ nhật) |
| `dayLabel` | Tên thứ hiển thị trực quan (ví dụ: "Thứ 6") |
| `startTime` | Giờ bắt đầu ca tập (`HH:mm`) |
| `endTime` | Giờ kết thúc ca tập (`HH:mm`) |
| `exercisesCount` | Tổng số lượng bài tập kỹ thuật có trong buổi tập |
