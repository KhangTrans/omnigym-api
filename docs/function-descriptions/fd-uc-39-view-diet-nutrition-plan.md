# 3.39 Function: View Diet & Nutrition Plan (UC-39)

## 3.39.1 Function Description

- **Interface:** Web Portal Interface (Customer Member Area - `/nutrition-plan`)
- **Data Processing Overview:**
  1. Xác thực phiên đăng nhập của khách hàng thông qua Bearer JWT Token (`Role.CUSTOMER`).
  2. Truy vấn song song dữ liệu khảo sát thể trạng (`GET /api/customers/me/assessment`), kế hoạch dinh dưỡng đang kích hoạt (`GET /api/nutrition-plans/my-active-plan`), và danh sách lịch sử thực đơn (`GET /api/nutrition-plans/my-history`).
  3. Phân nhánh xử lý theo 3 trạng thái nghiệp vụ thực tế của học viên:
     - **Trạng thái 1 (Chưa làm khảo sát thể trạng / Chưa thuê PT):** Hiển thị màn hình thông báo hướng dẫn khách hàng đăng ký thuê Huấn luyện viên cá nhân (`/trainers`) và làm khảo sát thể trạng ban đầu (`/health-assessment`).
     - **Trạng thái 2 (Đã hoàn thành khảo sát nhưng PT đang soạn giáo án):** Hiển thị thông báo trạng thái "Giáo án dinh dưỡng đang được Huấn luyện viên xây dựng, vui lòng chờ đợi".
     - **Trạng thái 3 (Đã có giáo án dinh dưỡng do PT ban hành):** Hiển thị thẻ tổng quan thực đơn (tên thực đơn, tên HLV phụ trách, calo mục tiêu, lượng nước uống mỗi ngày, lời dặn dò của PT), danh sách chi tiết các bữa ăn (tên bữa, món ăn, khẩu phần, ước tính calo).
  4. Hỗ trợ xem lại lịch sử các thực đơn dinh dưỡng cũ đã được lưu trữ (ARCHIVED) theo quy tắc nghiệp vụ `BR-047` thông qua Modal lịch sử.

---

## 3.39.2 Screen Layout

*Figure 39: Diet & Nutrition Plan Screen*

Giao diện được thiết kế hiện đại trên nền tối (Dark Theme), tối ưu hóa trải nghiệm khách hàng với 3 trạng thái hiển thị rõ ràng:

### 1. Khối Tiêu đề & Điều hướng Header
- **Page Title & Subtitle:** "Diet & Nutrition Regimen" kèm mô tả xem thực đơn dinh dưỡng cá nhân hóa do Huấn luyện viên thiết lập.
- **Refresh Button:** Nút làm mới dữ liệu nhanh với hiệu ứng xoay mượt mà.

### 2. Khối Thực đơn Đang Kích hoạt (Active Plan Overview)
*(Hiển thị khi HLV đã ban hành thực đơn ACTIVE)*
- **Plan Header & Badge:** Tên thực đơn (`planName`), badge trạng thái "Active Plan" màu xanh ngọc với hiệu ứng pulse, ngày ban hành (`createdAt`).
- **Trainer Profile Box:** Avatar HLV, họ tên HLV, chuyên môn huấn luyện viên phụ trách.
- **KPI Target Calories:** Thẻ hiển thị lượng Calo mục tiêu mỗi ngày (ví dụ: `1,850 kcal / day`).
- **KPI Water Intake:** Thẻ hiển thị lượng nước uống tối thiểu mỗi ngày (ví dụ: `2.5 L minimum`).
- **KPI Meal Count:** Số lượng bữa ăn được thiết kế trong ngày (ví dụ: `3 meals / day`).
- **Trainer Guidelines & Instructions:** Khung viền xanh nổi bật chứa lời khuyên, dặn dò chi tiết của HLV về cách nêm nếm gia vị, thời điểm ăn uống và kiêng cữ.
- **Plan History Button:** Nút mở Modal xem danh sách các thực đơn dinh dưỡng cũ.

### 3. Khối Chi tiết Bữa ăn trong ngày (Daily Meal Breakdown)
- **Danh sách thẻ bữa ăn (Grid 2 cột):** Mỗi thẻ đại diện cho một bữa ăn trong ngày:
  - Badge tên bữa ăn với màu sắc tương ứng: *Bữa sáng (Vàng), Bữa trưa (Xanh ngọc), Bữa phụ/Trước tập (Tím), Bữa tối (Xanh dương)*.
  - Lượng calo ước tính của bữa ăn (kcal).
  - Chi tiết thực phẩm, định lượng và khẩu phần ăn cụ thể do PT chỉ định.

### 4. Khối Trạng thái Trống & Đang Xử lý (Empty State Variants)
- **Biến thể A - Khách hàng chưa làm khảo sát / Chưa thuê PT:**
  - Icon `UserPlus` viền xanh ngọc.
  - Thông báo: "Book a Personal Trainer to Receive Your Diet Plan" - giải thích khách hàng cần thuê PT và làm khảo sát để nhận thực đơn.
  - Nút bấm: "Find & Book Personal Trainer" trỏ đến `/trainers`.
- **Biến thể B - Đã làm khảo sát nhưng PT đang soạn giáo án:**
  - Icon `Clock` viền hổ phách với hiệu ứng đập nhẹ.
  - Badge: "Nutrition Plan in Progress".
  - Thông báo: "Your Nutrition Plan is Being Prepared" - giải thích HLV đã nhận thông tin và đang tính toán thực đơn tối ưu.

### 5. Modal Lịch sử Thực đơn Cũ (Nutrition Plan History Modal)
- Danh sách các thực đơn trước đây (trạng thái `ARCHIVED` và `ACTIVE`).
- Cho phép bấm vào từng thực đơn cũ để xem lại mục tiêu calo, lượng nước và danh sách món ăn của các giai đoạn tập luyện trước đó.

---

## 3.39.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `customerId` | UUID | Định danh khách hàng (trích xuất an toàn từ JWT Token của phiên đăng nhập) |

### Validation Rules

- **Xác thực phiên (Authentication):** Yêu cầu Bearer Token hợp lệ của vai trò `Role.CUSTOMER`.
- **Kiểm tra trạng thái tài khoản (Account Status):** Tài khoản khách hàng phải ở trạng thái `ACTIVE` trong hệ thống.
- **Bảo mật dữ liệu cá nhân (RBAC & Isolation):** Khách hàng chỉ có quyền xem thực đơn và lịch sử dinh dưỡng thuộc quyền sở hữu của chính mình (`cus_id = customerId`), không thể truy xuất dữ liệu của hội viên khác.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `activePlan` | Object / null | Thông tin chi tiết thực đơn đang kích hoạt (`id`, `planName`, `dailyCalories`, `waterLiters`, `meals`, `notes`, `trainer`) |
| `history` | Array | Danh sách toàn bộ các thực đơn dinh dưỡng cũ đã được lưu trữ của khách hàng |
| `assessment` | Object / null | Dữ liệu tóm tắt khảo sát thể trạng ban đầu (`primaryGoal`, `dietaryHabit`, `mealsPerDay`, `allergies`, `digestiveConditions`, `dailyBudget`) |
| `hasCompletedAssessment` | Boolean | Cờ xác định học viên đã hoàn thành khảo sát ban đầu hay chưa |
