# 3.14.1 Function: Submit Initial Assessment (UC-14.1)

## 3.14.1 Function Description

- **Primary Actor:** Customer (Hội viên)
- **Interface:** Web Portal Client Interface (`/khao-sat-suc-khoe`)
- **Data Processing Overview:**
  - Hội viên truy cập trang khảo sát thể trạng ban đầu tại đường dẫn `/khao-sat-suc-khoe` (hoặc thông qua liên kết điều hướng từ Hồ sơ cá nhân `/profile`).
  - Giao diện nạp dữ liệu khảo sát đã lưu trước đó (nếu có) thông qua API `GET /api/customers/me/assessment` hoặc khôi phục bản nháp chưa gửi từ bộ nhớ tạm của trình duyệt (`localStorage`).
  - Hệ thống hiển thị biểu mẫu khảo sát đa bước (Multi-step Wizard) trực quan, chia thành các phần:
    - **Bước 1 - Tiền sử bệnh lý:** Thu thập thông tin bệnh lý tim mạch, triệu chứng hô hấp/hen suyễn, mức huyết áp thường ngày (Bình thường, Huyết áp cao, Huyết áp thấp), tiền sử chấn thương xương khớp & cột sống, mô tả chi tiết vị trí đau nhức, và cờ cảnh báo chấn thương nặng/thoát vị đĩa đệm.
    - **Bước 2 - Mục tiêu thể hình & Chỉ số cơ thể:** Lựa chọn mục tiêu rèn luyện trọng tâm (Giảm mỡ, Tăng cơ, Sức mạnh, Sức bền, Phục hồi chức năng), cân nặng kỳ vọng, cùng chỉ số chiều cao và cân nặng ban đầu (hệ thống tự động tính toán chỉ số BMI ước tính để phản hồi trực quan).
    - **Bước 3 - Thói quen sinh hoạt:** Đánh giá mức độ vận động hàng ngày (Ít vận động, Vận động nhẹ, Vừa phải, Rất năng động), số giờ ngủ trung bình mỗi đêm, và thói quen dinh dưỡng/sử dụng chất kích thích.
    - **Bước 4 - Xác nhận & Hoàn tất:** Rà soát lại toàn bộ dữ liệu đã nhập, cho phép quay lại chỉnh sửa từng bước nhanh chóng trước khi gửi.
  - Khi người dùng nhấn nút *"Xác nhận gửi khảo sát"*, Frontend kiểm tra tính toàn vẹn dữ liệu và gửi yêu cầu mạng `POST /api/customers/me/assessment` (chuyển tiếp an toàn qua Next.js API Proxy kèm JWT Bearer Token).
  - Tầng Controller và DTO của Backend NestJS đảm nhiệm 100% việc kiểm tra hợp lệ đầu vào thông qua `ValidationPipe` và các bộ trang trí `class-validator`: kiểm tra bắt buộc, đúng kiểu dữ liệu, các giá trị thuộc danh mục quy định, và phạm vi sinh học hợp lý.
  - Sau khi DTO được xác thực hoàn toàn hợp lệ, tầng Service tiếp nhận và thực thi các thao tác nghiệp vụ và cơ sở dữ liệu:
    - Tìm kiếm hồ sơ Customer trong cơ sở dữ liệu dựa trên mã tài khoản (`userId`).
    - Đóng gói dữ liệu khảo sát thành chuỗi JSON chuẩn hóa (kèm thời điểm hoàn thành `submittedAt` và phiên bản dữ liệu `version: 1`) và cập nhật vào cột `health_notes` của bảng `customers`.
    - Tính toán chỉ số BMI chuẩn xác và tự động tạo mới hoặc cập nhật bản ghi của ngày hôm nay (Cơ chế Upsert) trong bảng `body_metrics` (`heightCm`, `weightKg`, `bmi`, `recordedDate: YYYY-MM-DD`), tránh tạo rác bản ghi trùng lặp trong cùng ngày.
    - Phản hồi thông báo ghi nhận thành công mã trạng thái `200 OK`.
  - Frontend nhận kết quả thành công, hiển thị màn hình chúc mừng hoàn tất, kích hoạt thông báo Toast thành công, xóa bản nháp trên bộ nhớ tạm và cung cấp nút điều hướng về trang hồ sơ cá nhân.
  - Tại trang Hồ sơ cá nhân (`/profile` - Tab Thông tin cá nhân), hệ thống hiển thị Badge trạng thái khảo sát: nếu chưa làm hiển thị cảnh báo hướng dẫn làm ngay; nếu đã hoàn thành hiển thị badge xanh `✓ Đã khảo sát thể trạng`, khi người dùng bấm vào sẽ mở Modal xem tóm tắt thông tin tại chỗ kèm nút điều hướng cập nhật khi cần.
  - Nếu người dùng đăng nhập tài khoản vai trò nội bộ (Admin, Manager, Staff, Trainer) truy cập trang khảo sát, hệ thống hiển thị màn hình chặn thân thiện và cung cấp lối tắt quay về trang quản trị tương ứng.

---

## 3.14.2 Screen Layout

*Figure 14.1: OmniGym - Initial Health & Fitness Assessment Screen Layout*

Giao diện được thiết kế theo phong cách GymCore Dark Theme tại đường dẫn `/khao-sat-suc-khoe`, bố cục hiện đại với thanh tiến trình nhiều bước (Wizard Stepper), nền tối `#070b13`, các khung điều khiển tông màu `#0c1424` và viền `#1a2438`:

- **Khối tiêu đề và hướng dẫn:**
  - Huy hiệu: *"HỒ SƠ THỂ TRẠNG & SỨC KHỎE HỘI VIÊN"*.
  - Tiêu đề chính: *"Đánh Giá Thể Trạng Ban Đầu"*.
  - Đoạn giới thiệu mục đích khảo sát: Phục vụ thiết kế lộ trình rèn luyện cá nhân hóa và loại bỏ các bài tập có nguy cơ chấn thương.
- **Thanh tiến trình các bước (Stepper Navigation):**
  - Gồm 4 thẻ bước trực quan: *Bước 1: Tiền sử bệnh lý*, *Bước 2: Mục tiêu thể hình*, *Bước 3: Thói quen sinh hoạt*, *Bước 4: Xác nhận & Hoàn tất*.
  - Đánh dấu trạng thái bước đang làm, bước đã hoàn thành (kèm biểu tượng hoàn tất) và thanh phần trăm tiến độ chạy mượt mà.
- **Biểu mẫu Bước 1 - Tiền sử bệnh lý:**
  - *Nút chọn Tiền sử tim mạch:* Hai nút lựa chọn "Không có tiền sử" và "Có tiền sử bệnh tim".
  - *Nút chọn Hô hấp & Hen suyễn:* Hai nút lựa chọn "Không có vấn đề hô hấp" và "Có hen suyễn / khó thở".
  - *Bộ thẻ chọn Tình trạng huyết áp:* 3 thẻ lựa chọn tương ứng "Bình thường", "Huyết áp cao", "Huyết áp thấp" kèm mô tả chỉ số huyết áp.
  - *Nút chọn Tiền sử xương khớp & Cột sống:* Lựa chọn "Xương khớp khỏe mạnh" hoặc "Có tiền sử chấn thương".
  - *Ô nhập Chi tiết chấn thương:* Vùng nhập văn bản xuất hiện khi chọn có chấn thương, cho phép mô tả chi tiết vị trí tổn thương hoặc phẫu thuật.
  - *Hộp kiểm Cảnh báo chấn thương nặng:* Ô chọn đánh dấu cờ chấn thương nặng/thoát vị đĩa đệm phục vụ cơ chế loại trừ bài tập nặng.
- **Biểu mẫu Bước 2 - Mục tiêu thể hình & Chỉ số cơ thể:**
  - *Lưới thẻ chọn Mục tiêu thể hình chính:* 5 thẻ mục tiêu có biểu tượng và màu sắc riêng biệt: Giảm mỡ, Tăng cơ, Sức mạnh, Sức bền, Phục hồi tư thế.
  - *Ô nhập Chiều cao hiện tại:* Ô nhập số thực (đơn vị: cm, giới hạn: 50 - 250 cm).
  - *Ô nhập Cân nặng hiện tại:* Ô nhập số thực (đơn vị: kg, giới hạn: 20 - 300 kg).
  - *Ô nhập Cân nặng mục tiêu:* Ô nhập số thực kỳ vọng đạt được (đơn vị: kg).
  - *Hộp phản hồi BMI tức thời:* Tự động tính toán điểm số BMI và gắn nhãn phân loại thể trạng (Gầy, Cân đối, Thừa cân, Béo phì).
- **Biểu mẫu Bước 3 - Thói quen sinh hoạt:**
  - *Lưới chọn Mức độ vận động:* 4 mức độ: Ít vận động, Vận động nhẹ, Vận động vừa phải, Rất năng động.
  - *Thanh trượt Thời lượng giấc ngủ:* Thanh trượt chọn từ 4 đến 12 giờ/đêm kèm đánh giá chất lượng phục hồi.
  - *Ô nhập Chế độ ăn uống & Chất kích thích:* Vùng nhập thói quen dinh dưỡng, dùng cà phê, rượu bia.
- **Màn hình Bước 4 - Xem lại tổng quan (Assessment Summary):**
  - Khối rà soát Tiền sử bệnh lý kèm nút "Chỉnh sửa" nhanh về Bước 1.
  - Khối rà soát Mục tiêu thể hình & Chỉ số ban đầu kèm nút "Chỉnh sửa" nhanh về Bước 2.
  - Khối rà soát Thói quen sinh hoạt kèm nút "Chỉnh sửa" nhanh về Bước 3.
  - Banner cam kết bảo mật thông tin y tế hội viên.
- **Thanh nút bấm hành động chân trang:**
  - *Nút "Lưu bản nháp":* Cho phép hội viên chủ động lưu dữ liệu đang nhập dở vào bộ nhớ thiết bị.
  - *Nút "Đặt lại":* Khôi phục toàn bộ biểu mẫu về trạng thái ban đầu sau khi xác nhận.
  - *Nút "Quay lại":* Trở về bước khảo sát trước đó.
  - *Nút "Tiếp tục":* Kiểm tra hợp lệ bước hiện tại và chuyển sang bước tiếp theo.
  - *Nút "Xác nhận gửi khảo sát":* Gửi toàn bộ dữ liệu lên máy chủ, hiển thị biểu tượng xoay vòng khi đang xử lý.
- **Màn hình thông báo hoàn tất:**
  - Biểu tượng tích xanh thành công nổi bật.
  - Thông điệp xác nhận đã tích hợp thành công vào hồ sơ cá nhân.
  - Nút *"Về hồ sơ cá nhân"* và nút *"Xem lại khảo sát"*.

---

## 3.14.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `medicalHistory.hasCardiovascularIssues` | Giá trị boolean xác định hội viên có tiền sử bệnh tim mạch hay không |
| `medicalHistory.hasAsthmaOrRespiratory` | Giá trị boolean xác định hội viên có hen suyễn hoặc khó thở hay không |
| `medicalHistory.bloodPressure` | Chuỗi định danh tình trạng huyết áp (`NORMAL`, `HIGH`, `LOW`) |
| `medicalHistory.hasSpineOrJointInjuries` | Giá trị boolean xác định hội viên có tiền sử chấn thương xương khớp hay không |
| `medicalHistory.injuryDetails` | Chuỗi văn bản mô tả chi tiết vị trí hoặc tình trạng chấn thương (tùy chọn) |
| `medicalHistory.hasSevereInjury` | Cờ boolean đánh dấu chấn thương nặng hoặc thoát vị đĩa đệm |
| `fitnessGoals.primaryGoal` | Tên mục tiêu thể hình cốt lõi (ví dụ: Fat Loss, Muscle Hypertrophy...) |
| `fitnessGoals.targetWeightKg` | Giá trị số thực thể hiện cân nặng mục tiêu kỳ vọng đạt được (kg, tùy chọn) |
| `lifestyleHabits.activityLevel` | Mức độ vận động thể chất (`SEDENTARY`, `LIGHT`, `MODERATE`, `VERY_ACTIVE`) |
| `lifestyleHabits.sleepHoursPerNight` | Giá trị số thực thể hiện thời lượng giấc ngủ trung bình mỗi đêm (giờ) |
| `lifestyleHabits.dietaryHabit` | Chuỗi văn bản mô tả thói quen ăn uống hoặc dùng chất kích thích (tùy chọn) |
| `bodyMetrics.heightCm` | Chiều cao hiện tại của hội viên (cm) |
| `bodyMetrics.weightKg` | Cân nặng hiện tại của hội viên (kg) |

### Validation Rules

- **Ràng buộc xác thực cấp DTO & Controller (class-validator):**
  - `hasCardiovascularIssues`, `hasAsthmaOrRespiratory`, `hasSpineOrJointInjuries`, `hasSevereInjury`: Bắt buộc là kiểu boolean (`@IsBoolean()`).
  - `bloodPressure`: Bắt buộc thuộc tập giá trị hợp lệ: `NORMAL`, `HIGH`, `LOW` (`@IsEnum`).
  - `injuryDetails`: Chuỗi văn bản tùy chọn (`@IsOptional()`, `@IsString()`).
  - `primaryGoal`: Bắt buộc cung cấp và không được để trống (`@IsString()`, `@IsNotEmpty()`).
  - `targetWeightKg`: Số thực tùy chọn, nếu nhập phải nằm trong khoảng từ 20 đến 300 kg (`@Min(20)`, `@Max(300)`).
  - `activityLevel`: Bắt buộc thuộc tập giá trị quy định: `SEDENTARY`, `LIGHT`, `MODERATE`, `VERY_ACTIVE` (`@IsEnum`).
  - `sleepHoursPerNight`: Bắt buộc là số trong khoảng từ 1 đến 24 giờ/ngày (`@Min(1)`, `@Max(24)`).
  - `dietaryHabit`: Chuỗi văn bản tùy chọn (`@IsOptional()`, `@IsString()`).
  - `heightCm`: Bắt buộc là số thực trong khoảng từ 50 đến 250 cm (`@Min(50)`, `@Max(250)`).
  - `weightKg`: Bắt buộc là số thực trong khoảng từ 20 đến 300 kg (`@Min(20)`, `@Max(300)`).
- **Phân quyền truy cập:** Yêu cầu người dùng đã xác thực JWT Token hợp lệ và mang vai trò `CUSTOMER` (`@Roles(Role.CUSTOMER)`).

### Output Data

| Data Name | Description |
| :--- | :--- |
| `success` | Cờ boolean xác nhận kết quả lưu khảo sát thành công |
| `message` | Thông báo tự nhiên phản hồi cho người dùng |
| `submittedAt` | Thời điểm ghi nhận khảo sát thành công trên hệ thống (định dạng ISO 8601) |
| `data.medicalHistory` | Toàn bộ dữ liệu tiền sử bệnh lý và chấn thương đã được chuẩn hóa lưu trữ |
| `data.fitnessGoals` | Toàn bộ dữ liệu mục tiêu thể hình đã lưu |
| `data.lifestyleHabits` | Toàn bộ dữ liệu thói quen sinh hoạt đã lưu |
| `data.bodyMetrics` | Thông tin chiều cao, cân nặng đã được ghi nhận vào cơ sở dữ liệu |
