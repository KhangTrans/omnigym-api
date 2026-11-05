# 3.14.4 Function: View Body Process Charts (Customer)

## 3.14.4.1 Function Description

- **Interface:** Web Portal Interface (Customer Space - `/body-metrics`)
- **Data Processing Overview:**
  - Tiếp nhận HTTP request `GET /api/customers/me/metrics` kèm JWT Bearer Token của Hội viên (Customer).
  - Kiểm tra xác thực qua `JwtAuthGuard` và kiểm tra phân quyền vai trò `Role.CUSTOMER` qua `RolesGuard`.
  - Trích xuất định danh người dùng (`sub`) từ token để tìm thông tin tài khoản và bản ghi `Customer`.
  - Truy vấn danh sách chỉ số InBody từ bảng `body_metrics` theo `customerId`, sắp xếp tăng dần theo ngày đo (`recordedDate ASC`).
  - Truy vấn thông tin hợp đồng huấn luyện viên cá nhân từ bảng `customer_packages` (nếu có) để tính toán số buổi tập hoàn thành và thông tin liên hệ của HLV phụ trách.
  - Tính toán các chỉ số tóm tắt: cân nặng mới nhất, chênh lệch so với lần đo đầu tiên, chỉ số BMI và phân loại thể trạng (Underweight, Normal, Overweight, Obese), biến thiên mỡ và cơ, tiến độ hoàn thành gói tập.
  - Trả về payload JSON hoàn chỉnh gồm: `summary`, `history` và `assignedTrainer`.

---

## 3.14.4.2 Screen Layout

_Figure 28: Theo dõi Số đo & InBody (Body Metrics & Progress Dashboard)_

Màn hình bảng điều khiển theo dõi chỉ số cá nhân dành cho Hội viên, bao gồm header tiêu đề kèm nút làm mới dữ liệu, thẻ huấn luyện viên cá nhân phụ trách, 4 thẻ chỉ số thống kê InBody (StatCards), thanh tiến độ hoàn thành gói tập PT, biểu đồ đường biến thiên theo thời gian (Recharts) hỗ trợ chuyển tab xem chỉ số và bảng tra cứu toàn bộ lịch sử các đợt đo.

- **[Thẻ Huấn luyện viên Phụ trách]:** Hiển thị ảnh đại diện, họ tên, tên gói tập đang kèm của PT và nút liên hệ "Message Coach". Nếu chưa có PT, hiển thị thẻ khuyến nghị và nút "Find a Trainer".
- **[Thẻ Chỉ số Cân nặng (Current Weight)]:** Hiển thị cân nặng mới nhất (kg), chiều cao (cm), huy hiệu xu hướng tăng/giảm so với mốc đo ban đầu.
- **[Thẻ Chỉ số BMI (Body Mass Index)]:** Hiển thị điểm số BMI làm tròn 1 chữ số thập phân, kèm huy hiệu phân loại đổi màu trực quan (Xanh lá: Bình thường, Vàng: Thừa cân, Đỏ: Béo phì, Xanh dương: Thiếu cân).
- **[Thẻ Chỉ số Tỉ lệ Mỡ (Body Fat %)]:** Hiển thị tỉ lệ phần trăm mỡ cơ thể và mức chênh lệch tăng/giảm so với lần đo đầu tiên.
- **[Thẻ Chỉ số Khối lượng Cơ (Muscle Mass)]:** Hiển thị khối lượng cơ xương (kg) và mức tăng/giảm so với lần đo đầu tiên.
- **[Thanh Tiến độ Khóa tập (Coaching Progress)]:** Hiển thị tỉ lệ phần trăm số buổi tập 1:1 đã hoàn thành trên tổng số buổi của hợp đồng.
- **[Bộ Chuyển Tab Biểu đồ (Trend Switcher)]:** Tab nút chọn chuyển đổi giữa 2 góc nhìn biểu đồ: "Weight & BMI" (Cân nặng & BMI) và "Body Fat & Muscle" (Tỉ lệ mỡ & Khối lượng cơ).
- **[Biểu đồ Biến thiên Xu hướng (Trend Line Chart)]:** Đồ thị đường trực quan đa trục (Recharts) thể hiện các mốc đo InBody theo thời gian, có tooltip chi tiết khi rê chuột và chú giải series.
- **[Bảng Lịch sử Đo InBody (InBody Scan History)]:** Bảng dữ liệu liệt kê các đợt đo từ mới nhất đến cũ hơn: Cột Ngày đo, Cân nặng, Chiều cao, BMI kèm phân loại, Tỉ lệ mỡ, Khối lượng cơ. Tự động hiển thị responsive card trên thiết bị di động.
- **[Nút Làm mới (Refresh Button)]:** Nút bấm trên thanh tiêu đề để tải lại dữ liệu tức thì từ máy chủ (`mutate`).
- **[Nút Nhắn tin cho HLV (Message Coach Button)]:** Nút chuyển hướng nhanh sang phòng chat riêng với PT phụ trách (`/messages`).

---

## 3.14.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | Chuỗi Bearer JWT Token của tài khoản Hội viên (Customer) gửi qua Header |

### Validation Rules

- **Xác thực phiên làm việc (Authentication):** Bearer Token bắt buộc phải có, đúng chữ ký bí mật của hệ thống và chưa hết hạn.
- **Phân quyền truy cập (Authorization):** Token phải chứa vai trò `CUSTOMER` trong trường danh sách quyền.
- **Tính toàn vẹn người dùng:** Mã định danh tài khoản (`sub`) phải đối soát thành công với bản ghi khách hàng trong bảng `customers`.
- **An toàn toán học (Math Safety):** Khi tính toán tỉ lệ phần trăm số buổi tập hoặc biến thiên, mẫu số phải lớn hơn 0 để chống lỗi `NaN%`. Khi mảng đo rỗng hoặc chỉ có 1 phần tử, hệ thống xử lý fallback an toàn không gây lỗi `Infinity`.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `summary.weight` | Cân nặng đo gần nhất của hội viên (kg) |
| `summary.startWeight` | Cân nặng đo lần đầu tiên của hội viên (kg) |
| `summary.weightTrend` | Mức chênh lệch cân nặng hiện tại so với lần đầu (kg) |
| `summary.height` | Chiều cao đo gần nhất của hội viên (cm) |
| `summary.bmi` | Chỉ số khối cơ thể (BMI) tính theo công thức chuẩn |
| `summary.bmiCategory` | Phân loại thể trạng: Underweight, Normal, Overweight, Obese |
| `summary.bodyFat` | Tỉ lệ phần trăm mỡ cơ thể gần nhất (%) |
| `summary.bodyFatTrend` | Chênh lệch tỉ lệ mỡ so với lần đầu (%) |
| `summary.muscleMass` | Khối lượng cơ gần nhất (kg) |
| `summary.muscleMassTrend` | Chênh lệch khối lượng cơ so với lần đầu (kg) |
| `summary.completedSessions` | Số buổi tập 1:1 đã hoàn thành |
| `summary.totalSessions` | Tổng số buổi tập 1:1 trong gói đang kích hoạt |
| `history` | Mảng danh sách các đợt đo gồm: id, date (DD/MM), recordedDate (ISO UTC), weightKg, heightCm, bmi, bodyFatPercentage, muscleMassKg |
| `assignedTrainer` | Đối tượng thông tin HLV phụ trách: id, fullName, avatarUrl, phone, packageName (hoặc null nếu chưa có) |
