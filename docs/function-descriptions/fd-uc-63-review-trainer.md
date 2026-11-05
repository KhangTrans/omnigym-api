# 3.63 Function: Review Trainer (UC-63)

## 3.63.1 Function Description

- **Interface:** Web Portal Trainer Profile Screen (`/trainers/[id]`) - Member Reviews Section & `TrainerReviewModal`.
- **Data Processing Overview:**
  - Cung cấp chức năng cho phép Hội viên (`Customer`) đã hoàn thành tối thiểu một buổi tập 1 kèm 1 với Huấn luyện viên cá nhân (`Personal Trainer`) thực hiện chấm điểm đánh giá số sao (từ 1 đến 5 sao) và viết nhận xét về thái độ, trình độ chuyên môn, cũng như hiệu quả huấn luyện của HLV.
  - Hội viên truy cập trang chi tiết hồ sơ HLV (`/trainers/[id]`), tại khu vực Đánh giá từ hội viên (*Member Reviews*), hệ thống thực hiện kiểm tra quyền viết đánh giá:
    - Frontend gọi API `GET /api/trainers/[id]/review-eligibility`.
    - Backend xác thực danh tính Hội viên từ JWT Token (`Role.CUSTOMER`), kiểm tra tài khoản hoạt động (`accounts.status = 'ACTIVE'`).
    - Kiểm tra số lượng buổi tập đã hoàn thành giữa Hội viên và Huấn luyện viên (`workout_sessions.status = 'COMPLETED'`).
    - Kiểm tra Hội viên đã từng gửi đánh giá cho HLV này chưa (`trainer_reviews`).
    - Trả về đối tượng `{ isEligible, reason, completedSessions, hasReviewed, canReview }`.
  - Nếu đủ điều kiện, nút *"Write a Review"* hiển thị nổi bật màu xanh ngọc. Khi Hội viên nhấn nút, hộp thoại `TrainerReviewModal` mở lên.
  - Hội viên chọn số sao từ 1 đến 5 (hiệu ứng hover tương tác trực quan) và nhập nội dung nhận xét (tùy chọn, tối đa 500 ký tự với bộ đếm ký tự thời gian thực).
  - Khi nhấn *"Submit Review"*, Frontend gửi yêu cầu `POST /api/trainers/[id]/reviews` mang payload `CreateTrainerReviewDto`:
    - Backend xác thực DTO (`@IsInt()`, `@Min(1)`, `@Max(5)`, `@MaxLength(500)`).
    - Áp dụng quy tắc kiểm duyệt nội dung **BR-054**: Chạy bộ lọc từ khóa tự động (`checkProfanity`) quét toàn bộ nội dung nhận xét; nếu phát hiện từ ngữ thô tục hoặc spam, ném ngoại lệ `BadRequestException` (HTTP 400).
    - Áp dụng quy tắc điều kiện gửi đánh giá **BR-055**: Đảm bảo Hội viên có ít nhất 1 buổi tập hoàn thành (`completedSessions >= 1`) và gói tập còn hiệu lực; mỗi bài đánh giá được phép chỉnh sửa tối đa 2 lần trong thời gian gói còn hiệu lực (UC-65); nếu không đủ điều kiện, ném ngoại lệ `ForbiddenException` (HTTP 403).
    - Ngăn chặn đánh giá trùng lặp: Nếu đã tồn tại đánh giá, ném ngoại lệ `ConflictException` (HTTP 409) hướng dẫn sử dụng chức năng chỉnh sửa (UC-65).
    - Tạo bản ghi mới trong bảng `trainer_reviews` với `rating`, `comment`, `cus_id`, `trn_id` và thời gian tạo.
    - Áp dụng quy tắc tính điểm HLV **BR-056**: Truy vấn tất cả đánh giá của HLV trong vòng 12 tháng gần nhất (`createdAt >= now - 1 year`), tính điểm trung bình cộng có trọng số làm tròn 1 chữ số thập phân (`Math.round((sum / count) * 10) / 10`), và cập nhật vào trường `trainers.rating_avg`.
    - Áp dụng quy tắc hiển thị **BR-087**: Trả về thông tin đánh giá hợp lệ, Frontend tự động cập nhật danh sách đánh giá tại chỗ, làm mới điểm số sao trung bình trên trang hồ sơ và hiển thị thông báo thành công.

---

## 3.63.2 Screen Layout

*Figure 3.63: OmniGym Web - Trainer Review Modal Screen*

Giao diện hộp thoại gửi đánh giá HLV (`TrainerReviewModal`) hiển thị dạng popup đè trên trang chi tiết HLV (`/trainers/[id]`):

- **Tiêu đề hộp thoại (Modal Header):**
  - Tiêu đề chính: *"Review Personal Trainer"* kèm biểu tượng ngôi sao màu vàng.
  - Phụ đề: Tên Huấn luyện viên được đánh giá (ví dụ: *Share your training experience with Coach Lê Hoàng Nam*).
  - Nút đóng (X): Nằm ở góc trên bên phải để hủy bỏ thao tác.
- **Khu vực chọn số sao (Star Rating Selector):**
  - Dải 5 ngôi sao lớn trực quan với hiệu ứng hover màu vàng sáng và chuyển màu mượt mà.
  - Dòng nhãn cảm xúc tương ứng: *1 Star - Unsatisfactory*, *2 Stars - Below Expectations*, *3 Stars - Average & Met Expectations*, *4 Stars - Very Good & Professional*, *5 Stars - Excellent & Highly Recommended*.
  - Bắt buộc phải chọn số sao để có thể nhấn nút gửi.
- **Khu vực nhận xét (Feedback Textarea):**
  - Ô nhập văn bản đa dòng với placeholder gợi ý: *"Share your experience regarding trainer punctuality, enthusiasm, technique guidance, and training effectiveness..."*.
  - Bộ đếm ký tự thời gian thực ở góc dưới bên phải: `[độ dài]/500`.
  - Giới hạn cứng 500 ký tự ngăn chặn vượt quá kích thước dữ liệu.
- **Dải nút điều khiển (Action Buttons):**
  - Nút *"Cancel"*: Đóng modal và hủy các nội dung đang soạn thảo.
  - Nút *"Submit Review"*: Nút bấm màu xanh ngọc nổi bật (Emerald Green), có trạng thái Spinner khi đang xử lý API request và bị vô hiệu hóa khi chưa chọn số sao.
- **Thông báo trạng thái (Toasts & Notifications):**
  - Toast thành công: *"Thank you for reviewing this trainer!"*.
  - Toast lỗi vi phạm từ ngữ: *"Review content contains inappropriate language or violates community guidelines."*.
  - Toast lỗi điều kiện: *"You must complete at least 1 workout session with this trainer before submitting a review."*.

---

## 3.63.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` (Route Param, Mandatory) | `UUID (String)` | Mã định danh duy nhất của Huấn luyện viên được đánh giá |
| `rating` (Body, Mandatory) | `Integer (1-5)` | Số sao đánh giá từ 1 đến 5 sao theo mức độ hài lòng |
| `comment` (Body, Optional) | `String (max 500)` | Nội dung phản hồi, nhận xét về chuyên môn và thái độ của HLV |

### Validation Rules

- **Phân quyền truy cập (Authorization):** Bắt buộc đăng nhập với vai trò Hội viên (`Role.CUSTOMER`), có tài khoản hoạt động (`accounts.status = 'ACTIVE'`).
- **Quy tắc điều kiện hoàn thành buổi tập (BR-055):** Hội viên bắt buộc phải có ít nhất 1 buổi tập ở trạng thái hoàn thành (`workout_sessions.status = 'COMPLETED'`) với chính HLV này và gói dịch vụ còn hiệu lực. Mỗi bài đánh giá được phép chỉnh sửa tối đa 2 lần trong thời gian gói dịch vụ tương ứng còn hiệu lực. Nếu `completedSessions < 1`, trả về mã lỗi HTTP 403 Forbidden (**EX-01**).
- **Quy tắc ngăn chặn trùng lặp:** Mỗi hội viên chỉ được gửi 1 đánh giá ban đầu cho mỗi HLV. Nếu đã tồn tại bản ghi, trả về mã lỗi HTTP 409 Conflict (**EX-02**).
- **Bộ lọc kiểm duyệt từ khóa tự động (BR-054):** Nội dung nhận xét được quét qua từ điển từ ngữ thô tục, công kích hoặc quấy rối. Nếu phát hiện vi phạm, từ chối lưu và trả về mã lỗi HTTP 400 Bad Request (**EX-03**).
- **Ràng buộc định dạng dữ liệu:**
  - `rating`: Bắt buộc, số nguyên từ 1 đến 5.
  - `comment`: Tùy chọn, chuỗi văn bản không quá 500 ký tự.
  - Nếu vi phạm định dạng, trả về mã lỗi HTTP 400 Bad Request (**EX-04**).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | `Integer` | Mã trạng thái HTTP phản hồi (201 Created) |
| `message` | `String` | Thông báo kết quả gửi đánh giá thành công |
| `data.review` | `Object` | Bản ghi đánh giá vừa tạo (`trev_id`, `rating`, `comment`, `createdAt`) |
| `data.newRatingAvg` | `Number (Float)` | Điểm số đánh giá trung bình mới của HLV sau khi tính toán lại theo quy tắc 12 tháng (BR-056) |
