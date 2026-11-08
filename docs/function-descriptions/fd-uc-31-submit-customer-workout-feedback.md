# 3.31 Function: Gửi Đánh Giá Cảm Nhận Buổi Tập Dành Cho Khách Hàng (UC-31: Submit Customer Workout Feedback)

## 3.31.1 Function Description

- **Primary Actor:** Customer (Khách hàng / Hội viên).
- **Secondary Actor:** Trainer (Huấn luyện viên cá nhân).
- **Interface:**
  - Giao diện Luyện tập và Lịch trình cá nhân (`/workout`): Bàn cờ lịch tuần (`CustomerScheduleCalendar`), Hộp thoại gửi phản hồi cảm nhận (`CustomerWorkoutFeedbackModal`), và Hộp thoại xem lại đánh giá (`CustomerSessionFeedbackModal`).
  - Giao diện Huấn luyện viên (`/trainer/sessions/[id]/feedback`): Khối hiển thị cảm nhận thể trạng của học viên ("Member Experience & Bodily Sensation") tích hợp đồng thời bên cạnh bảng đánh giá chuyên môn của HLV.
- **Data Processing Overview:**
  - Xác thực phiên làm việc của Khách hàng thông qua Bearer JWT Token (`Role.CUSTOMER`).
  - Tiếp nhận yêu cầu gửi phản hồi cảm nhận sau buổi tập thông qua endpoint `POST /api/workout-plans/sessions/:sessionId/customer-feedback` với payload `SubmitCustomerWorkoutFeedbackDto`.
  - Kiểm tra tính hợp lệ của dữ liệu đầu vào: mức độ hài lòng chung (`satisfactionScore` từ 1 đến 5 sao), mức độ mệt mỏi (`fatigueLevel` từ 1 đến 10), mức độ đau mỏi cơ (`sorenessLevel` từ 1 đến 10), tỷ lệ hoàn thành bài tập (`completionRate` từ 1 đến 10), và ghi chú cảm giác cơ thể (`physicalNotes` tối đa 1000 ký tự).
  - Xác thực quyền sở hữu buổi tập: Buổi tập phải thuộc về chính Khách hàng đang đăng nhập (`session.cus_id = customerId`).
  - Kiểm tra trạng thái buổi tập: Buổi tập bắt buộc phải ở trạng thái đã hoàn thành (`COMPLETED`).
  - Áp dụng quy tắc gửi 1 lần duy nhất (Single Submission): Nếu ca tập đã có dữ liệu `customer_feedback`, hệ thống chặn gửi lại nhằm bảo toàn dữ liệu lịch sử.
  - Áp dụng quy tắc cửa sổ 48 giờ: Yêu cầu gửi phản hồi phải được thực hiện trong thời hạn tối đa 48 giờ kể từ thời điểm ca tập kết thúc.
  - Lưu trữ dữ liệu: Đóng gói dữ liệu đánh giá thành JSON và cập nhật vào cột `customer_feedback` của bảng `workout_sessions`, đồng thời tự động ghi nhận thời gian nộp `submittedAt`.
  - Phản hồi dữ liệu thành công kèm mã HTTP 200 OK, đóng hộp thoại, hiển thị thông báo toast thành công và cập nhật thẻ ca tập trên Bàn cờ lịch sang huy hiệu tĩnh "Feedback Sent ✓".
  - Hỗ trợ endpoint `GET /api/workout-plans/sessions/:sessionId/customer-feedback` cho phép Khách hàng, Huấn luyện viên phụ trách, Quản lý và Quản trị viên xem lại phản hồi dưới dạng chỉ đọc.

---

## 3.31.2 Screen Layout

### Giao diện Hộp thoại Đánh Giá Cảm Nhận Buổi Tập (`CustomerWorkoutFeedbackModal`)

*Figure 31.1: Hộp thoại Đánh giá Cảm nhận Buổi tập Dành cho Khách hàng (Customer Workout Feedback Modal)*

Giao diện là một hộp thoại (Modal popup) chuyên biệt được thiết kế đồng bộ theo chuẩn Dark Mode với tông màu thương hiệu **Emerald Green**, hiển thị khi Khách hàng nhấn nút "Feedback" trên thẻ ca tập đã hoàn thành từ Bàn cờ lịch trình (`/workout`):

1. **[Header Modal]:**
   - Tiêu đề nổi bật: "Cảm nhận buổi tập" kèm icon hình trái tim vận động `Activity` hoặc sao đánh giá.
   - Thông tin tóm tắt buổi tập: Tên bài tập/giáo án, Huấn luyện viên phụ trách, thời gian bắt đầu và kết thúc ca tập.
   - Nút đóng "X" ở góc trên bên phải để đóng hộp thoại và hủy bỏ thao tác.

2. **[Thang điểm Đánh giá Hài lòng Chung (Overall Session Satisfaction Rating)]:**
   - Cụm 5 ngôi sao tương tác cho phép học viên đánh giá mức độ hài lòng chung từ 1 đến 5 sao.
   - Khi hover hoặc chọn, hiển thị nhãn mô tả cảm xúc tương ứng (ví dụ: `1: Rất thất vọng` $\rightarrow$ `5: Tuyệt vời ngoài mong đợi`).

3. **[Cụm 3 Thanh trượt Trực quan hóa Cảm giác Cơ thể (Visual Metric Sliders)]:**
   - **Thanh trượt Mức độ Mệt mỏi & Năng lượng (Fatigue Level - Thang điểm 1–10):**
     - Dải màu trực quan chuyển tiếp từ Xanh lá (Nhẹ nhàng, sung sức: 1–3) sang Vàng (Vừa sức: 4–6), Cam (Thấm mệt: 7–8) và Đỏ (Kiệt sức hoàn toàn: 9–10).
     - Nhãn trạng thái hiển thị động bên dưới thanh trượt giúp học viên hiểu ngay ý nghĩa từng nấc điểm.
   - **Thanh trượt Độ Đau mỏi Cơ bắp (Muscle Soreness - Thang điểm 1–10):**
     - Dải màu từ Xanh lam (Bình thường, không đau mỏi: 1–2) sang Vàng (Mỏi cơ nhẹ: 3–5), Cam (Đau cơ rõ rệt: 6–8) và Đỏ tía (Căng cứng cơ dữ dội, khó vận động: 9–10).
   - **Thanh trượt Khả năng Theo bài & Hoàn thành Giáo án (Workout Completion Rate - Thang điểm 1–10):**
     - Đo lường mức độ hoàn thành bài tập từ `1: Rất đuối / Bỏ dở nhiều bài` đến `10: Hoàn thành 100% giáo án với phong độ tốt nhất`.

4. **[Ô nhập Ghi chú Cảm nhận Cơ thể & Dặn dò Huấn luyện viên (Physical Notes Textarea)]:**
   - Trường nhập văn bản nhiều dòng cho phép học viên ghi chú tự do về cảm giác khớp, điểm đau bất thường (ví dụ: cấn khớp gối, đau mỏi lưng dưới) hoặc mong muốn điều chỉnh cho buổi sau.
   - Hiển thị bộ đếm ký tự (tối đa 1000 ký tự) và văn bản gợi ý rõ ràng.

5. **[Cụm nút điều khiển chân trang (Footer Actions)]:**
   - **Nút Hủy bỏ (Secondary Button):** Đóng hộp thoại, giữ nguyên trạng thái chưa gửi và không lưu dữ liệu.
   - **Nút Gửi đánh giá cho HLV (Primary Emerald Button):** Gửi dữ liệu phản hồi đến hệ thống; tự động chuyển sang trạng thái loading với spinner khi đang xử lý nhằm ngăn ngừa nhấp đúp (Double Submission).

---

## 3.31.3 Function Details

### Input Data

#### 1. Gửi Đánh Giá Cảm Nhận Buổi Tập (`POST /api/workout-plans/sessions/:sessionId/customer-feedback`)
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | Path Parameter (UUID) | Bắt buộc | Định danh duy nhất của buổi tập đã hoàn thành |
| `satisfactionScore` | Body (Integer) | Bắt buộc, $1 \le \text{value} \le 5$ | Mức độ hài lòng chung đối với buổi tập (1–5 sao) |
| `fatigueLevel` | Body (Integer) | Bắt buộc, $1 \le \text{value} \le 10$ | Mức độ mệt mỏi và tiêu hao năng lượng cảm nhận được |
| `sorenessLevel` | Body (Integer) | Bắt buộc, $1 \le \text{value} \le 10$ | Mức độ đau mỏi và căng cơ bắp sau buổi tập |
| `completionRate` | Body (Integer) | Bắt buộc, $1 \le \text{value} \le 10$ | Khả năng theo bài và tỷ lệ hoàn thành khối lượng tập |
| `physicalNotes` | Body (String) | Tùy chọn, tối đa 1000 ký tự | Ghi chú cảm giác cơ thể, điểm đau hoặc dặn dò cho HLV |

#### 2. Tra cứu Đánh Giá Cảm Nhận Buổi Tập (`GET /api/workout-plans/sessions/:sessionId/customer-feedback`)
| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | Path Parameter (UUID) | Bắt buộc | Định danh duy nhất của buổi tập cần tra cứu phản hồi |

### Validation Rules
- **Quyền hạn tác tử:** Người thực hiện gửi phản hồi bắt buộc phải có vai trò Khách hàng (`Role.CUSTOMER`) và là chủ sở hữu hợp pháp của buổi tập (`session.cus_id === customerId`).
- **Trạng thái buổi tập:** Chỉ cho phép gửi phản hồi đối với các buổi tập đã hoàn thành (`status === 'COMPLETED'`). Hệ thống từ chối nếu buổi tập đang ở trạng thái `SCHEDULED`, `RESCHEDULED`, hoặc `CANCELLED`.
- **Chính sách gửi 1 lần duy nhất (Single Submission):** Mỗi buổi tập chỉ được gửi phản hồi duy nhất 1 lần (`session.customer_feedback` ban đầu phải là null). Nếu buổi tập đã có phản hồi trước đó, hệ thống từ chối ghi đè.
- **Cửa sổ thời gian 48 giờ:** Phản hồi phải được gửi trong thời hạn tối đa 48 giờ kể từ thời điểm hoàn tất ca tập. Sau 48 giờ, biểu mẫu phản hồi bị khóa vĩnh viễn.
- **Ràng buộc miền giá trị:** Điểm số hài lòng bắt buộc từ 1 đến 5 sao; các chỉ số mệt mỏi, đau cơ và hoàn thành bắt buộc là số nguyên từ 1 đến 10; ghi chú không vượt quá 1000 ký tự.

### Output Data

#### 1. Phản hồi Gửi Đánh Giá Cảm Nhận (`CustomerWorkoutFeedbackResponseDto`)
| Data Name | Type | Description |
| :--- | :--- | :--- |
| `sessionId` | String (UUID) | Định danh duy nhất của buổi tập |
| `status` | String | Trạng thái buổi tập (`COMPLETED`) |
| `startTime` | ISO String | Thời gian bắt đầu buổi tập |
| `endTime` | ISO String | Thời gian kết thúc buổi tập |
| `completedAt` | ISO String / Null | Thời điểm xác nhận hoàn thành ca tập |
| `customer` | Object | Thông tin học viên (`id`, `fullName`, `avatarUrl`) |
| `trainer` | Object | Thông tin Huấn luyện viên phụ trách (`id`, `fullName`, `avatarUrl`) |
| `customerFeedback` | Object | Dữ liệu cảm nhận cơ thể (`satisfactionScore`, `fatigueLevel`, `sorenessLevel`, `completionRate`, `physicalNotes`, `submittedAt`) |
| `isSubmitted` | Boolean | Cờ xác nhận ca tập đã gửi phản hồi hay chưa (`true` nếu đã gửi) |
| `isLocked` | Boolean | Cờ xác nhận biểu mẫu đã bị khóa vĩnh viễn hay chưa (do đã gửi hoặc quá 48h) |

### Error Handling Matrix

| Điều kiện phát sinh | Mã lỗi | HTTP Status | Thông điệp thông báo người dùng |
| :--- | :--- | :--- | :--- |
| Không tìm thấy buổi tập hoặc không có quyền truy cập | `NOT_FOUND` | `404` | Workout session not found. |
| Buổi tập chưa ở trạng thái hoàn thành (`COMPLETED`) | `BAD_REQUEST` | `400` | You can only submit feedback for a completed workout session. |
| Ca tập đã được gửi phản hồi trước đó (Single Submission) | `BAD_REQUEST` | `400` | Workout feedback has already been submitted for this session. |
| Thời điểm gửi vượt quá thời hạn 48 giờ sau buổi tập | `BAD_REQUEST` | `400` | Feedback window has expired. You can only submit or update feedback within 48 hours of session completion. |
| Dữ liệu gửi lên không thỏa mãn validation (ValidationPipe) | `BAD_REQUEST` | `400` | Satisfaction score must be an integer between 1 and 5 / Fatigue level must be an integer between 1 and 10 |
| Truy cập trái quyền (chưa đăng nhập hoặc sai vai trò) | `FORBIDDEN` | `403` | Forbidden resource |
