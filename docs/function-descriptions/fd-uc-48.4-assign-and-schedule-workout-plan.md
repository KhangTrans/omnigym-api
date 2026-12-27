# 3.48.4 Function: Gán Giáo Án & Lên Lịch Tập Cho Học Viên (UC-48.4: Assign & Schedule Workout Plan)

## 3.48.4.1 Function Description
- **Interface:** Web Management Portal Interface (Phân hệ Huấn luyện viên - Trainer Portal).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu gán giáo án / bài tập vào ngày cụ thể trên Bàn cờ lịch học viên (Nút `+` trên ô ngày) hoặc gán cả lộ trình nhiều tuần từ Huấn luyện viên (`Role.TRAINER`).
  - Hỗ trợ 2 phương án chọn nội dung rèn luyện theo chuẩn Everfit:
    1. Chọn giáo án mẫu có sẵn trong kho cá nhân của HLV hoặc thư viện phòng gym.
    2. Soạn nhanh các bài tập riêng cho ca này (chọn từ 72 bài tập phòng gym hoặc bài tập riêng HLV, tùy chỉnh sets/reps/tạ) mà không làm rác kho giáo án mẫu.
  - Chuẩn hóa 8 Khung giờ Slot cố định (mỗi slot 90 phút, nghỉ 30 phút giữa các ca theo quy chuẩn OmniGym):
    * **Buổi Sáng:** Slot 1 (05:00 - 06:30), Slot 2 (07:00 - 08:30), Slot 3 (09:00 - 10:30).
    * **Trưa & Chiều:** Slot 4 (11:00 - 12:30), Slot 5 (13:00 - 14:30), Slot 6 (15:00 - 16:30).
    * **Buổi Tối:** Slot 7 (17:00 - 18:30), Slot 8 (19:00 - 20:30).
  - Quy tắc nghiệp vụ bảo vệ lịch rảnh học viên:
    * **Rule 1 (Học viên ĐÃ CÀI LỊCH RẢNH):** HLV CHỈ ĐƯỢC CHỌN 1 TRONG CÁC CA RẢNH ĐÓ. Các slot học viên bận bị khóa cứng hoàn toàn (disabled, mờ đi, không cho click).
    * **Rule 2 (Học viên CHƯA CÀI LỊCH RẢNH):** Mở cả 8 slot tự do cho HLV linh hoạt xếp lịch (trừ các slot đã có ca tập).
    * **Rule 3 (Khóa slot đã có ca tập):** Slot nào trong ngày đã có ca tập trước đó (khác CANCELLED) sẽ bị khóa kèm nhãn "Đã có ca tập".
    * **Rule 4 (Hỗ trợ VĐV tập 2 buổi/ngày):** VĐV đăng ký 2 slot rảnh (ví dụ Slot 2 sáng và Slot 7 chiều). HLV lên lịch tuần tự 2 slot đó (mỗi slot tính 1 buổi trừ vào gói PT).
  - Xác thực hợp đồng gói tập cá nhân (PT Package) đang hoạt động của học viên (`customer_packages` có `status = ACTIVE`, `packages.type = PT`, `end_date >= now` và `remaining_sessions > 0`) theo quy định **BR-105**.
  - Kiểm tra và ngăn chặn xung đột lịch kép (Double-booking): Không trùng vào ngày nghỉ hàng tuần / ngày nghỉ đột xuất đã duyệt của HLV (`trainer_day_offs`) và không trùng với ca dạy khác đã lên lịch của HLV theo quy định **BR-106**.
  - Thực thi lưu trữ phiên bản: Tự động chuyển toàn bộ các giáo án đang hoạt động trước đó của học viên sang trạng thái lưu trữ (`ARCHIVED`) theo quy tắc **BR-047**.
  - Khởi tạo ca tập thực tế: Lưu các bản ghi ca tập mới vào bảng `workout_sessions` với trạng thái `SCHEDULED` kèm ngày giờ chính xác và ghi chú bài tập.
  - Tự động tạo tin nhắn thông báo nội bộ (`messages`) gửi đến tài khoản học viên để cập nhật lịch luyện tập.
  - Hỗ trợ hủy/xóa ca tập đã lên lịch (UC-48.10) tuân thủ quy tắc **BR-107**: Chỉ được hủy ca tập ở trạng thái `SCHEDULED` hoặc `RESCHEDULED`, tuyệt đối cấm xóa ca tập đã `COMPLETED`.

---

## 3.48.4.2 Screen Layout

*Figure 48.4: Modal Lên Lịch Buổi Tập & Gán Giáo Án Cho Học Viên*

Giao diện là một hộp thoại (Modal popup) hiện đại, nền tối (Dark mode) hiển thị khi Huấn luyện viên nhấn vào nút `+` trên một ô ngày thuộc Bàn cờ lịch:

- **[Thẻ Ngày & Trạng thái lịch rảnh]:** Hiển thị Thứ, Ngày/Tháng/Năm đang chọn kèm chỉ báo số lượng khung giờ rảnh của học viên trong ngày này.
- **[Khu vực 8 Khung giờ Slot cố định (Ma trận chia 3 buổi)]:**
  - **Buổi Sáng (05:00 - 10:30):** Slot 1 (05:00 - 06:30), Slot 2 (07:00 - 08:30), Slot 3 (09:00 - 10:30).
  - **Trưa & Chiều (11:00 - 16:30):** Slot 4 (11:00 - 12:30), Slot 5 (13:00 - 14:30), Slot 6 (15:00 - 16:30).
  - **Buổi Tối (17:00 - 20:30):** Slot 7 (17:00 - 18:30), Slot 8 (19:00 - 20:30).
  - Mỗi thẻ slot hiển thị trực quan 4 trạng thái:
    * *Đã có ca tập:* Nền xám tối, badge cam "Đã có ca tập", vô hiệu hóa không cho click.
    * *Học viên bận:* Nền xám mờ 40%, badge xám "Học viên bận", vô hiệu hóa hoàn toàn khi học viên đã setup lịch rảnh.
    * *Học viên rảnh:* Viền xanh Emerald nổi bật, badge "✓ Rảnh", click để chọn ca tập.
    * *Tự do:* Nền trung tính, cho phép click khi học viên chưa setup lịch rảnh.
  - *Thanh tóm tắt ca tập đã chọn:* Hiển thị rõ `Slot X (HH:mm - HH:mm) | Thời lượng: 90 phút`.
- **[Chuyển chế độ nội dung bài tập]:** Hai nút chuyển đổi "Giáo án có sẵn" (chọn từ kho cá nhân / thư viện gym) và "Soạn bài tập riêng" (chọn nhanh từ 72 bài tập phòng gym, chỉnh sets/reps/tạ).
- **[Ghi chú buổi tập (Input Text)]:** Ô nhập liệu tùy chọn để HLV dặn dò học viên trước ca tập.
- **[Nút Hủy bỏ (Secondary Button)]:** Đóng hộp thoại và giữ nguyên bàn cờ lịch.
- **[Nút Thêm ca tập (Primary Button)]:** Thực hiện gửi yêu cầu tạo ca tập lên hệ thống, hiển thị biểu tượng loading khi đang xử lý.

---

## 3.48.4.3 Function Details

### Input Data
| Data Name | Description |
| :--- | :--- |
| `customerId` | Mã UUID định danh học viên nhận buổi tập (khóa ngoại `customers.id`) |
| `planId` | Mã UUID định danh giáo án bài tập mẫu (tùy chọn nếu dùng giáo án có sẵn) |
| `workoutTitle` | Tên buổi tập rèn luyện (tùy chọn nếu tự soạn bài tập riêng) |
| `customExercises` | Danh sách các bài tập tự chọn kèm số hiệp (sets), số lần lặp (reps), mức tạ (weightKg) |
| `date` | Ngày diễn ra buổi tập (định dạng `YYYY-MM-DD`) |
| `slotNumber` | Số thứ tự slot tập chuẩn phòng gym (từ 1 đến 8) |
| `startTime` | Giờ bắt đầu ca tập chuẩn theo slot (`HH:mm`, ví dụ: `07:00`) |
| `endTime` | Giờ kết thúc ca tập chuẩn theo slot (`HH:mm`, ví dụ: `08:30`) |
| `sessionNotes` | Ghi chú dặn dò riêng của Huấn luyện viên cho ca tập (tùy chọn) |

### Validation Rules
- **Quyền hạn tác tử:** Chỉ người dùng đăng nhập có vai trò `TRAINER` mới được phép thực hiện chức năng.
- **Bắt buộc nhập:** `customerId`, `date`, `slotNumber` không được để trống; `slotNumber` phải là số nguyên từ 1 đến 8.
- **Bảo vệ lịch rảnh học viên:** Nếu học viên đã cài đặt lịch rảnh trong ngày, slot được chọn bắt buộc phải thuộc danh sách slot rảnh đã đăng ký (`customer_availabilities`). Nếu không khớp, hệ thống ném lỗi 400 Bad Request.
- **Chặn trùng ca tập của học viên:** Không được xếp trùng slot với bất kỳ ca tập nào khác chưa hủy (`status != CANCELLED`) của học viên trong ngày.
- **Đánh giá sức khỏe & thời gian đặt lịch (BR-108):** Học viên phải hoàn thành đánh giá sức khỏe ban đầu (`health_notes`); ngày tập không được ở quá khứ và thời điểm bắt đầu ca tập phải cách hiện tại tối thiểu 12 tiếng.
- **Ràng buộc gói PT & số buổi còn lại (BR-105, BR-109):** Học viên bắt buộc phải có hợp đồng gói tập PT đang `ACTIVE` với chính HLV thực hiện, không có yêu cầu hoàn tiền đang `PENDING`/`APPROVED`, ngày tập nằm trong hiệu lực gói (`start_date <= date <= end_date`) và `remaining_sessions > 0`. Hệ thống chọn gói theo thứ tự FIFO (`end_date` tăng dần) có số ca đang chờ (`SCHEDULED` + `RESCHEDULED`) nhỏ hơn `remaining_sessions`; việc xếp lịch không trừ ngay `remaining_sessions` mà chỉ khấu trừ khi buổi tập hoàn thành (`COMPLETED`).
- **Chặn trùng lịch & ngày nghỉ (BR-106):** Thời gian ca tập không được trùng vào ngày nghỉ tuần hoặc ngày nghỉ đột xuất đã duyệt của HLV (`trainer_day_offs`); không được chồng lấn thời gian với ca dạy khác của HLV.
- **Bảo toàn số buổi khi hủy ca (BR-107):** Chỉ được hủy các ca tập ở trạng thái `SCHEDULED` hoặc `RESCHEDULED`, nghiêm cấm hủy/xóa ca tập đã `COMPLETED`.

### Output Data
| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP phản hồi (`201 Created` khi tạo buổi tập lẻ thành công) |
| `message` | Thông báo kết quả thân thiện (ví dụ: "Đã thêm buổi tập thành công vào lịch của học viên!") |
| `sessionId` | Mã UUID của bản ghi ca tập vừa được tạo trong bảng `workout_sessions` |
| `planName` | Tên giáo án hoặc tên ca tập rèn luyện |
| `customerName` | Họ tên của học viên nhận lịch tập |
| `date` | Ngày diễn ra buổi tập (`YYYY-MM-DD`) |
| `dayOfWeek` | Thứ trong tuần theo chuẩn hệ thống (2: Thứ 2 ... 8: Chủ nhật) |
| `dayLabel` | Tên thứ hiển thị trực quan (ví dụ: "Thứ 6") |
| `startTime` | Giờ bắt đầu ca tập (`HH:mm`) |
| `endTime` | Giờ kết thúc ca tập (`HH:mm`) |
| `exercisesCount` | Tổng số lượng bài tập kỹ thuật có trong buổi tập |
