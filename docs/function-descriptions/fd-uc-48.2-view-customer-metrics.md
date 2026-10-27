# 3.81 Function: View Customer Metrics (UC-48.2)

## 3.81.1 Function Description

- **Primary Actor:** Huấn luyện viên cá nhân (`Trainer`)
- **Secondary Actor:** Quản lý cơ sở (`Manager`), Hội viên (`Customer`)
- **Interface:** Màn hình Hồ sơ & Theo dõi Chỉ số Học viên trong Trainer Portal (`/trainer/customers/:id` hoặc `/trainer/customers/:id/progress`).
- **Data Processing Overview:**
  - Huấn luyện viên mở danh sách học viên đang phụ trách (`GET /api/trainers/customers`) và nhấp chọn một học viên cụ thể để xem chi tiết thể trạng.
  - Phía Client gửi yêu cầu HTTP: `GET /api/trainers/customers/:customerId/metrics` kèm JWT Access Token trong header `Authorization`.
  - Phía Backend (`TrainersController.getCustomerMetrics` & `TrainersService.getCustomerMetrics`):
    - **Xác thực quyền hạn (Authorization & Ownership):** Trích xuất `trainerAccountId` từ JWT token. Kiểm tra tính hợp lệ và xác thực huấn luyện viên có hợp đồng đào tạo hoặc quyền quản lý đối với học viên `customerId` này. Nếu không có quyền, trả về lỗi `403 Forbidden`.
    - **Truy vấn hồ sơ cá nhân:** Truy vấn bảng `User` và `Customer` để lấy thông tin căn bản: Họ tên, Email, Số điện thoại, Giới tính, Ngày sinh, Ảnh đại diện, và mục tiêu tập luyện (`fitnessGoal`).
    - **Truy vấn hợp đồng gói tập huấn luyện:** Kiểm tra bảng `CustomerTrainerPackage` để lấy thông tin gói tập PT đang hoạt động: Tổng số buổi (`totalSessions`), số buổi đã hoàn thành (`sessionsDone`), số buổi còn lại (`remainingSessions`), ngày hết hạn (`endDate`).
    - **Tổng hợp chỉ số thể trạng (InBody & Body Metrics):**
      - Truy vấn bảng `BodyMetric` để lấy dữ liệu đo gần nhất: Cân nặng hiện tại (`weight`), Chiều cao (`height`), Tỷ lệ mỡ cơ thể (`bodyFat`), Khối lượng cơ bắp (`muscle`), cùng các chỉ số tính toán (`BMI`, `BMR`, `TDEE`).
      - Truy vấn chỉ số lần đầu tiên ghi nhận (`startWeight`) để tính độ biến thiên tiến độ (`trend = currentWeight - startWeight`). Nếu học viên chưa từng đo InBody, fallback lấy dữ liệu cân nặng từ bảng khảo sát ban đầu (`UserAssessment`).
      - Truy vấn lịch sử các lần đo theo thời gian (`inbodyHistory`) để dựng biểu đồ tiến độ.
    - **Truy vấn khảo sát sức khỏe ban đầu:** Đọc bảng `UserAssessment` để hiển thị tiền sử bệnh lý, kinh nghiệm tập luyện và thói quen ăn uống giúp PT nắm bắt toàn diện.
  - Hệ thống đóng gói dữ liệu thành `TrainerCustomerMetricResponseDto` và trả về mã phản hồi `200 OK`.

---

## 3.81.2 Screen Layout

*Figure 3.81: Trainer Customer Metrics & Progress Tracking Screen*

Giao diện hiển thị dạng Dashboard tổng quan hồ sơ học viên:

- **Thanh tiêu đề & Thông tin cơ bản (Customer Header Card):**
  - Ảnh đại diện học viên (Avatar Cloudinary), Họ tên đầy đủ, Mã học viên (`customerCode`).
  - Huy hiệu trạng thái gói tập PT (Ví dụ: *"Gói PT 30 Buổi - Đã tập 14/30"*).
  - Nút bấm nhanh: *"Nhắn tin 1-1"*, *"Lên giáo án AI"*, *"Đặt lịch hẹn"*.
- **Hàng thẻ chỉ số KPI sinh trắc học (Metrics KPI Cards):**
  - **Cân nặng (Weight):** Hiển thị cân nặng hiện tại (kg), kèm nhãn xu hướng (Ví dụ: `Giảm 4.8 kg so với mốc bắt đầu`).
  - **Tỷ lệ mỡ (% Body Fat):** Chỉ số phần trăm mỡ cơ thể hiện tại so với tiêu chuẩn.
  - **Khối lượng cơ (Muscle Mass):** Khối lượng cơ nạc (kg) phát triển qua các chu kỳ tập.
  - **BMI & BMR:** Chỉ số khối cơ thể và mức năng lượng tiêu hao cơ bản.
- **Biểu đồ biến thiên tiến độ (Body Transformation Trends Chart):**
  - Biểu đồ đường (Line Chart) trực quan thể hiện sự thay đổi của Cân nặng và Tỷ lệ mỡ theo từng mốc thời gian đo đạc.
- **Lịch sử đo chỉ số (InBody Log Table):**
  - Bảng liệt kê chi tiết từng ngày đo, các số đo 3 vòng (Ngực/Eo/Mông), người thực hiện đo và ghi chú thể lực.
- **Khảo sát thể trạng ban đầu (Initial Assessment Summary):**
  - Tóm tắt mục tiêu hình thể của học viên, các chấn thương hoặc hạn chế vận động cần lưu ý.

---

## 3.81.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `Authorization` | String | Có | Bearer JWT Access Token của huấn luyện viên đang đăng nhập. |
| `customerId` | String (UUID) | Có | Định danh duy nhất của học viên cần tra cứu chỉ số trong URL path parameter. |

### Validation Rules

- **Xác thực phiên (Authentication):** Người dùng phải có quyền `TRAINER`, `MANAGER` hoặc `ADMIN`.
- **Ràng buộc phụ trách (Trainer-Trainee Assignment):** Huấn luyện viên phải có hợp đồng đào tạo hoặc được phân công phụ trách học viên này.
- **Hợp lệ mã học viên:** `customerId` phải tồn tại trong cơ sở dữ liệu OmniGym.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `customer.customerId` | String (UUID) | ID của học viên |
| `customer.fullName` | String | Họ và tên học viên |
| `customer.email` | String | Địa chỉ email liên hệ |
| `customer.phoneNumber` | String | Số điện thoại học viên |
| `customer.gender` | String | Giới tính (`MALE` / `FEMALE`) |
| `customer.avatarUrl` | String | URL ảnh đại diện |
| `activePackage.packageName` | String | Tên gói huấn luyện cá nhân đang theo học |
| `activePackage.sessionsDone` | Integer | Số buổi học đã hoàn thành |
| `activePackage.sessionsTotal` | Integer | Tổng số buổi của gói tập |
| `metrics.weight` | Float | Cân nặng hiện tại (kg) |
| `metrics.startWeight` | Float | Cân nặng ban đầu khi mới tham gia (kg) |
| `metrics.trend` | Float | Mức độ tăng/giảm cân (kg) |
| `metrics.bodyFat` | Float | Tỷ lệ mỡ cơ thể (%) |
| `metrics.muscle` | Float | Khối lượng cơ nạc (kg) |
| `metrics.bmi` | Float | Chỉ số khối cơ thể Body Mass Index |
| `metrics.bmr` | Float | Năng lượng trao đổi chất cơ bản (kcal) |
| `metrics.tdee` | Float | Tổng tiêu hao năng lượng hàng ngày (kcal) |
| `inbodyHistory` | Array[Object] | Danh sách lịch sử các lần đo InBody theo ngày |
