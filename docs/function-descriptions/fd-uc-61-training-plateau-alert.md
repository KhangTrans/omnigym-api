# 3.61 Function: Training Plateau Alert (Customer & Trainer)

## 3.61.1 Function Description

- **Interface:** Customer Portal (`/dashboard`, `/workout`, `/body-metrics`) & Trainer Portal (`/trainer/progress`)
- **Data Processing Overview:**
  - Hệ thống tự động quét các buổi tập hoàn thành (`COMPLETED`) trong 21 ngày gần nhất (3 tuần) của học viên.
  - Tính toán tổng khối lượng tạ tích lũy $\text{Volume} = \sum (\text{weight} \times \text{reps})$ và mức $1\text{RM} = \text{weight} \times (1 + \text{reps}/30)$ cho từng bài tập qua từng tuần.
  - Nếu Volume hoặc 1RM của bài tập tăng trưởng $\le 1.5\%$ qua 3 tuần liên tiếp dù học viên tập chuyên cần và điểm $RPE \ge 7.5$: Hệ thống tự động tạo bản ghi cảnh báo trong bảng `plateau_alerts` với trạng thái `ACTIVE`.
  - **Cơ chế tối ưu hiệu năng (Performance Optimization):**
    - Áp dụng cơ chế **In-memory Throttle Cache (10 phút)** theo từng `customerId`. Khi người dùng điều hướng qua lại giữa các trang (`/dashboard`, `/workout`), hệ thống bỏ qua quét trùng lặp, chỉ truy xuất trực tiếp bản ghi sẵn có giúp API phản hồi tức thì (< 50ms).
    - Quét nền tự động (Background Event-driven Detection): Kích hoạt quét tức thì khi buổi tập được xác thực hoàn thành (`verifySessionCompletion`) hoặc khi HLV gửi đánh giá $RPE$ (`submitTrainerFeedback`).
    - Tính toán song song bất đồng bộ qua `Promise.all` cho danh sách học viên của HLV và các biểu đồ 3 tuần (`computeExerciseWeeklyMetrics`) thay cho vòng lặp tuần tự.
    - Tinh gọn câu lệnh Prisma bằng `select` trực tiếp các trường cần thiết, loại bỏ join bảng `exercises` dư thừa khi gom log.
    - Phía Frontend: Cấu hình SWR `revalidateOnFocus: false` và `dedupingInterval: 60000` (60s) tránh kích hoạt nhiều request đồng thời khi chuyển tab.
  - Phía Huấn luyện viên: Hiển thị thẻ cảnh báo chững tạ của học viên. HLV mở hộp thoại `Resolve Training Plateau`, chọn template can thiệp nhanh (Deload week, đổi bài tập biến thể), nhập ghi chú dặn dò và gửi request `PUT /api/workout-plans/plateau-alerts/:id`.
  - Phía Học viên: Hiển thị banner cảnh báo nhẹ nhàng kèm nút "View Insights" để xem biểu đồ 3 tuần và đọc lời dặn dò của HLV.

---

## 3.61.2 Screen Layout

_Figure 61.1: Customer Plateau Insights Banner & Trainer Plateau Alerts Management_

- **Customer Plateau Banner (`CustomerPlateauBanner` trên `/dashboard`, `/workout`, `/body-metrics`):**
  - **Status Badge:** "Training Plateau Detected • 3 Consecutive Weeks" (tone cam) hoặc "Coach Action Plan Received" (tone xanh Emerald).
  - **Exercise Highlight:** Tên bài tập bị chững tạ nổi bật.
  - **Action Button:** Nút "View Insights" mở popup phân tích.
  - **Insights Modal:** Bảng phân tích Volume 3 tuần, khối hiển thị lời nhắn của HLV ("Coach Guidance & Action Plan"), và khuyến nghị phục hồi khoa học ("Sports Science Recommendation").
- **Trainer Plateau Section (`TrainerPlateauAlertsSection` trên `/trainer/progress`):**
  - **Section Header:** "Training Plateau Alerts (Active count)" kèm icon cảnh báo cam.
  - **Alert Cards:** Thẻ tóm tắt thông tin học viên, tên bài tập, số tuần chững, so sánh Volume 3 tuần và điểm $RPE$ trung bình.
  - **Resolve & Adjust Button:** Nút màu xanh Emerald mở hộp thoại can thiệp.
  - **Resolve Modal:** Nút chọn giải pháp nhanh ("Deload Week - 50% Load", "Exercise Variation"), ô nhập "Guidance Note for Client" (bắt buộc $\ge 10$ ký tự khi Resolve), và nút "Resolve & Send Guidance".

---

## 3.61.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID (Path) | Khóa chính của bản ghi cảnh báo chững tạ (`/api/workout-plans/plateau-alerts/:id`) |
| `action` | Enum | Hành động của HLV: `"RESOLVE"` (Đã xử lý can thiệp), `"ACKNOWLEDGE"` (Đã ghi nhận), `"DISMISS"` (Bỏ qua) |
| `adjustmentNote` | String (Conditional) | Ghi chú dặn dò hướng dẫn của HLV gửi đến học viên (Bắt buộc tối thiểu 10 ký tự khi `action === "RESOLVE"`) |

### Validation Rules

- **Phân quyền truy cập:** Endpoint xem `GET /api/workout-plans/plateau-alerts` cho phép `CUSTOMER`, `TRAINER`, `MANAGER`, `SYSTEM_ADMIN`. Endpoint cập nhật `PUT /api/workout-plans/plateau-alerts/:id` chỉ dành riêng cho `Role.TRAINER`.
- **Ràng buộc HLV:** HLV chỉ được phép cập nhật cảnh báo của các học viên thuộc quyền quản lý trực tiếp của mình.
- **Ràng buộc ghi chú:** Khi chọn `RESOLVE`, tham số `adjustmentNote` bắt buộc phải là chuỗi từ 10 đến 1000 ký tự (`@MinLength(10)`, `@MaxLength(1000)`).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | UUID | Khóa chính của cảnh báo |
| `customerName` | String | Họ và tên học viên |
| `exerciseName` | String | Tên bài tập bị chững tạ |
| `muscleGroup` | String | Nhóm cơ mục tiêu của bài tập |
| `consecutiveWeeks` | Integer | Số tuần liên tiếp mức tạ không tăng (mặc định 3 tuần) |
| `avgRpe` | Number | Điểm mỏi mệt gắng sức trung bình |
| `alertStatus` | Enum | Trạng thái cảnh báo: `ACTIVE`, `ACKNOWLEDGED`, `RESOLVED`, `DISMISSED` |
| `adjustmentNote` | String? | Lời dặn dò can thiệp của HLV |
| `weeklyMetrics` | Array | Mảng số liệu 3 tuần gồm Volume (kg), 1RM (kg), và hiệp tạ cao nhất |
| `detectedCause` | Enum | Phân loại nguyên nhân: `OVERTRAINING`, `ADAPTIVE_RESISTANCE`, `UNDER_STIMULATION` |
| `systemRecommendation` | String | Lời khuyên khoa học tự động do hệ thống sinh ra |
