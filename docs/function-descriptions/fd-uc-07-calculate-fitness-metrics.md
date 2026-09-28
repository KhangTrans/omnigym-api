# 3.7 Function: Calculate Fitness Metrics (UC-07)

## 3.7.1 Function Description

- **Primary Actor:** Guest (Khách vãng lai), Customer (Hội viên)
- **Interface:** Web Portal Client Interface (`/tinh-chi-so`)
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu tính toán các chỉ số thể lực sinh trắc học từ người dùng thông qua biểu mẫu nhập liệu trực quan tại đường dẫn `/tinh-chi-so` hoặc từ các lối tắt điều hướng tại trang Hồ sơ cá nhân (`/profile`) và trang Theo dõi thể trạng (`/theo-doi-co-the`).
  - Thu thập các tham số sinh trắc học đầu vào bao gồm: Giới tính (`gender`: `'male' | 'female'`), Độ tuổi (`age`: 10 - 120), Chiều cao (`heightCm`: 50 - 250 cm), Cân nặng (`weightKg`: 20 - 300 kg), Mức độ vận động thể chất (`activityLevel`), và cờ tùy chọn lưu vào hồ sơ cá nhân (`saveToProfile`: boolean).
  - Kiểm tra tính hợp lệ của dữ liệu đầu vào (ValidationPipe & DTO):
    - Đảm bảo tất cả các trường dữ liệu bắt buộc đều được cung cấp đầy đủ và có định dạng số hợp lệ.
    - Kiểm tra phạm vi sinh lý hợp lý (Logical Range Checks): từ chối các giá trị số âm, giá trị vượt quá giới hạn sinh trắc học bình thường (EX-01, EX-02).
  - Thực thi thuật toán tính toán chỉ số chuẩn khoa học:
    - **Chỉ số khối cơ thể (BMI):** `BMI = Math.round((weightKg / (heightCm / 100)^2) * 10) / 10`.
    - **Phân loại ngưỡng thể trạng theo BMI:** Gầy (BMI < 18.5), Bình thường (18.5 ≤ BMI ≤ 24.9), Thừa cân (25.0 ≤ BMI ≤ 29.9), Béo phì (BMI ≥ 30.0).
    - **Tỷ lệ trao đổi chất cơ bản (BMR - Mifflin-St Jeor):**
      - Nam: `BMR = Math.round((10 * weightKg) + (6.25 * heightCm) - (5 * age) + 5)`.
      - Nữ: `BMR = Math.round((10 * weightKg) + (6.25 * heightCm) - (5 * age) - 161)`.
    - **Tổng năng lượng tiêu hao mỗi ngày (TDEE):** `TDEE = Math.round(BMR * Multiplier)` với hệ số hoạt động tương ứng:
      - `sedentary`: 1.2 (Ít hoặc không vận động, làm việc văn phòng).
      - `lightly_active`: 1.375 (Vận động nhẹ 1-3 ngày/tuần).
      - `moderately_active`: 1.55 (Vận động vừa phải 3-5 ngày/tuần).
      - `very_active`: 1.725 (Vận động cường độ cao 6-7 ngày/tuần).
      - `extra_active`: 1.9 (Cường độ rất cao, vận động viên / 2 buổi/ngày).
    - **Mục tiêu calo hàng ngày (Calorie Targets):**
      - Giữ cân: `TDEE` (kcal/ngày).
      - Giảm mỡ an toàn: `TDEE - 500` (kcal/ngày, thâm hụt 500 kcal).
      - Tăng cơ nạc: `TDEE + 300` (kcal/ngày, thặng dư 300 kcal).
    - **Phân bổ chất đa lượng (Macronutrients) & Lời khuyên dinh dưỡng - tập luyện:** Tính toán tỷ lệ và lượng gam Protein, Carbohydrate, Fat tối ưu cho từng phân loại BMI, sinh lời khuyên chuyên môn về chế độ ăn uống và các bài tập khuyến nghị.
  - Xử lý lưu trữ cơ sở dữ liệu có điều kiện (Optional Authentication & Persistence):
    - Kiểm tra tiêu đề xác thực `Authorization` (Bearer JWT Token).
    - Nếu có Bearer Token hợp lệ và `saveToProfile === true`: Giải mã token lấy `acc_id`, tìm bản ghi `Customer` tương ứng, và lưu số đo mới vào bảng `body_metrics` (`cus_id`, `height_cm`, `weight_kg`, `bmi`, `recorded_date = NOW()`).
    - Nếu không có token hoặc người dùng là khách vãng lai (Guest): Vẫn trả về đầy đủ kết quả tính toán chi tiết, không ném ngoại lệ 401 Unauthorized.
  - Đóng gói dữ liệu kết quả thành `FitnessMetricResponseDto` và phản hồi mã trạng thái HTTP `200 OK`.
  - Frontend render kết quả trực quan theo phong cách GymCore Dark Theme, hiển thị đồng hồ / thước đo BMI màu, các thẻ chỉ số BMR/TDEE, phân bổ calo và lời khuyên chuyên môn. Đối với Guest, hiển thị khối CTA mời đăng ký tài khoản; đối với Customer, hiển thị nút bấm "Lưu vào hồ sơ" kèm thông báo phản hồi thân thiện.

---

## 3.7.2 Screen Layout

*Figure 3.7: OmniGym - Calculate Fitness Metrics (BMI, BMR, TDEE) Screen Layout*

Giao diện được xây dựng theo phong cách GymCore Dark Theme đồng bộ tại đường dẫn `/tinh-chi-so`, chia thành 2 khu vực chức năng chính (Form nhập liệu bên trái và Bảng điều khiển kết quả bên phải):

- **Khối tiêu đề giới thiệu (Header Banner):**
  - Huy hiệu chức năng: *"CÔNG CỤ SINH TRẮC HỌC KHOA HỌC"*.
  - Tiêu đề chính: *"Tính Toán Chỉ Số Thể Lực & Dinh Dưỡng"*.
  - Đoạn mô tả về phương trình Mifflin-St Jeor và các chỉ số BMI, BMR, TDEE.
  - Các nút liên kết tắt: Nút *"Theo dõi vóc dáng"* (dẫn tới `/theo-doi-co-the`) và Nút *"Tư vấn cùng Huấn luyện viên"* (dẫn tới `/huan-luyen-vien`).
- **Biểu mẫu nhập thông số sinh trắc học (Calculator Form):**
  - **Tabs chọn giới tính sinh học:** Hai nút chuyển đổi trực quan kèm biểu tượng: Nam (`male`) và Nữ (`female`).
  - **Ô nhập Tuổi:** Ô nhập số nguyên từ 10 đến 120 kèm đơn vị "tuổi".
  - **Ô nhập Chiều cao:** Ô nhập số thực từ 50 đến 250 kèm đơn vị "cm".
  - **Ô nhập Cân nặng:** Ô nhập số thực từ 20 đến 300 kèm đơn vị "kg".
  - **Danh sách chọn mức độ vận động hàng ngày (Activity Level Options):** 5 thẻ lựa chọn có radio button, tên mức độ, mô tả chi tiết và hệ số TDEE hiển thị rõ ràng:
    - *Ít hoặc không vận động* (x1.2).
    - *Vận động nhẹ (1 - 3 ngày/tuần)* (x1.375).
    - *Vận động vừa phải (3 - 5 ngày/tuần)* (x1.55).
    - *Vận động nhiều (6 - 7 ngày/tuần)* (x1.725).
    - *Cường độ rất cao (2 buổi/ngày)* (x1.9).
  - **Hộp thông báo lỗi biểu mẫu:** Khung cảnh báo màu đỏ/rose hiển thị khi dữ liệu nhập vào ngoài phạm vi hợp lệ.
  - **Nút bấm hành động chính:** Nút *"Tính Toán Chỉ Số Thể Lực"* màu xanh ngọc (emerald) nổi bật kèm trạng thái xoay vòng khi đang xử lý (loading spinner).
- **Khu vực hiển thị kết quả tính toán trực quan (Results Dashboard):**
  - **Trạng thái khởi tạo (Empty/Ready State):** Khi người dùng chưa thực hiện tính toán, hiển thị card hướng dẫn thân thiện và 3 khối tóm tắt ý nghĩa của BMI, BMR, TDEE.
  - **Lưới 3 thẻ chỉ số cốt lõi (Core Metric Cards):**
    - *Thẻ BMI:* Điểm số BMI định dạng 1 chữ số thập phân, huy hiệu phân loại màu sắc (Gầy - Xanh lam, Bình thường - Xanh lục, Thừa cân - Vàng hổ phách, Béo phì - Đỏ hồng), kèm tóm tắt thể trạng.
    - *Thẻ BMR:* Lượng calo trao đổi chất cơ bản (kcal/ngày) kèm biểu tượng ngọn lửa.
    - *Thẻ TDEE:* Tổng năng lượng tiêu hao mỗi ngày (kcal/ngày) kèm hệ số vận động.
  - **Thước đo trực quan BMI (Visual BMI Gauge):**
    - Con trỏ định vị động chạy theo điểm số BMI của người dùng (từ mức 14 đến 36).
    - Thanh vạch màu 4 ngưỡng chuẩn hóa: Gầy (< 18.5), Bình thường (18.5 - 24.9), Thừa cân (25.0 - 29.9), Béo phì (≥ 30.0).
  - **Lưới mục tiêu dinh dưỡng Calo (Daily Calorie Targets):**
    - 3 khối thông tin calo mục tiêu rõ ràng: *Duy trì cân nặng* (TDEE), *Giảm mỡ an toàn* (TDEE - 500 kcal), *Tăng cơ nạc* (TDEE + 300 kcal).
    - Phân bổ dinh dưỡng đa lượng (Macronutrients Split): Khối thông tin gam Protein, Carbs, Fat cùng tỷ lệ khuyến nghị.
  - **Khối lời khuyên chuyên môn (Expert Advice Cards):**
    - *Chiến lược dinh dưỡng:* Gợi ý các nguồn thực phẩm lành mạnh, cách phân bổ bữa ăn phù hợp thể trạng.
    - *Khuyến nghị tập luyện:* Gợi ý tần suất và nhóm bài tập kháng lực/cardio phù hợp.
  - **Khối phân quyền tương tác theo trạng thái đăng nhập:**
    - *Đối với Khách vãng lai (Guest - Chưa đăng nhập):* Thẻ CTA màu gradient nổi bật: *"Lưu lại tiến trình thể trạng vào hồ sơ cá nhân"* kèm nút bấm *"Đăng ký tài khoản miễn phí"* dẫn tới `/register` và liên kết *"Đăng nhập"* dẫn tới `/login`.
    - *Đối với Hội viên (Customer - Đã đăng nhập):* Khối hành động có nút bấm *"Lưu vào hồ sơ thể trạng cá nhân"*. Khi bấm, hiển thị trạng thái đang lưu; sau khi lưu thành công, đổi sang trạng thái *"Đã lưu vào hồ sơ"* (vô hiệu hóa nút tránh bấm lặp lại) và kích hoạt Toast thông báo thành công ở góc màn hình.

---

## 3.7.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `gender` | `Enum ('male', 'female')` | Bắt buộc | Giới tính sinh học phục vụ phương trình BMR Mifflin-St Jeor |
| `age` | `Integer` | Bắt buộc, Min: 10, Max: 120 | Độ tuổi hiện tại của người dùng |
| `heightCm` | `Number (Float)` | Bắt buộc, Min: 50, Max: 250 | Chiều cao của người dùng tính theo centimet (cm) |
| `weightKg` | `Number (Float)` | Bắt buộc, Min: 20, Max: 300 | Cân nặng hiện tại của người dùng tính theo kilogram (kg) |
| `activityLevel` | `Enum` | Bắt buộc, thuộc 5 mức độ | Mức độ vận động: `sedentary`, `lightly_active`, `moderately_active`, `very_active`, `extra_active` |
| `saveToProfile` | `Boolean` | Tùy chọn, mặc định: `false` | Cờ kích hoạt lưu chỉ số vào bảng `body_metrics` của Customer |
| `Authorization` | `String (Header)` | Tùy chọn | Header chứa `Bearer <jwt_token>` của người dùng đã đăng nhập |

### Validation Rules

- **Phân quyền truy cập (Authorization):** Công khai (Public). Phục vụ cả Khách vãng lai (`Guest`) lẫn Hội viên (`Customer`).
- **Kiểm tra giới tính (`gender`):** Bắt buộc phải là `'male'` hoặc `'female'`.
- **Kiểm tra độ tuổi (`age`):** Phải là số nguyên, nằm trong khoảng từ 10 đến 120 tuổi.
- **Kiểm tra chiều cao (`heightCm`):** Phải là số thực dương, tối thiểu 50 cm và tối đa 250 cm.
- **Kiểm tra cân nặng (`weightKg`):** Phải là số thực dương, tối thiểu 20 kg và tối đa 300 kg.
- **Kiểm tra mức độ vận động (`activityLevel`):** Bắt buộc phải thuộc một trong 5 giá trị enum khoa học được quy định.
- **Quy tắc bảo mật & phân quyền lưu hồ sơ (Security & Profile Saving Rule):**
  - Chỉ khi `saveToProfile === true` VÀ header `Authorization` chứa Bearer Token hợp lệ của tài khoản có vai trò `Customer`, hệ thống mới ghi bản ghi mới vào bảng `body_metrics`.
  - Nếu token không hợp lệ, token hết hạn, hoặc tài khoản không phải là Customer: Hệ thống không ném ngoại lệ `401 Unauthorized` mà trả về kết quả tính toán bình thường với cờ `savedToProfile = false`.
- **Quy tắc xử lý ngoại lệ (Exception Handling):**
  - **EX-01 (Invalid Biometric Inputs):** Nếu các thông số tuổi, chiều cao, cân nặng không đúng định dạng hoặc nằm ngoài ngưỡng cho phép, hệ thống phản hồi lỗi HTTP 400 Bad Request và giao diện hiển thị thông báo lỗi thân thiện.
  - **EX-02 (Missing Required Input Fields):** Nếu thiếu bất kỳ trường bắt buộc nào (`gender`, `age`, `heightCm`, `weightKg`, `activityLevel`), hệ thống từ chối tính toán và yêu cầu người dùng điền đầy đủ.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `bmi` | `Number (Float)` | Chỉ số khối cơ thể (làm tròn 1 chữ số thập phân) |
| `bmiCategory` | `String` | Nhãn thể trạng tiếng Việt (Gầy, Bình thường, Thừa cân, Béo phì) |
| `bmiCategoryKey` | `String` | Mã định danh nhóm thể trạng (`underweight`, `normal`, `overweight`, `obese`) |
| `bmr` | `Integer` | Năng lượng trao đổi chất cơ bản (kcal/ngày) |
| `tdee` | `Integer` | Tổng năng lượng tiêu hao mỗi ngày (kcal/ngày) |
| `activityMultiplier`| `Number` | Hệ số vận động đã áp dụng (1.2, 1.375, 1.55, 1.725, 1.9) |
| `caloriesTarget` | `Object` | Mục tiêu calo hàng ngày gồm: `maintain`, `weightLoss`, `muscleGain` |
| `macronutrients` | `Object` | Phân bổ dinh dưỡng đa lượng: `proteinGrams`, `carbGrams`, `fatGrams`, `ratio` |
| `advice` | `Object` | Lời khuyên chuyên môn: `summary`, `nutrition`, `workout` |
| `savedToProfile` | `Boolean` | Cờ xác nhận đã lưu thành công vào cơ sở dữ liệu hay chưa |
| `metricId` | `UUID (String)` | Mã định danh bản ghi `body_metrics` nếu đã lưu thành công |
| `message` | `String` | Thông báo trạng thái xử lý thân thiện cho người dùng |
