# 3.39 Function: View Diet & Nutrition Plan (UC-39)

---

## 1. Function Description

### 1.1. Context & Objectives
Chức năng **View Diet & Nutrition Plan (UC-39)** thuộc phân hệ Học viên (Customer Portal), cho phép Học viên thực hiện khảo sát toàn diện về thói quen ăn uống (mục tiêu dinh dưỡng, trường phái ăn uống, thực phẩm dị ứng, số bữa ăn trong ngày, lượng nước uống, bệnh lý tiêu hóa) và theo dõi trực quan thực đơn dinh dưỡng chi tiết do Huấn luyện viên (Trainer) soạn riêng cho mình. Hệ thống hiển thị rõ ràng lượng Calo mục tiêu mỗi ngày, mức nước uống khuyến nghị, danh sách từng bữa ăn kèm định lượng món ăn và lời dặn dò của Huấn luyện viên, đồng thời hỗ trợ tra cứu lịch sử các kế hoạch dinh dưỡng cũ đã lưu trữ theo quy tắc nghiệp vụ **BR-047**.

### 1.2. Primary Actor & Permissions
- **Primary Actor:** Customer (Học viên / Hội viên).
- **Secondary Actors:** Trainer (Huấn luyện viên phụ trách đồng hành), Manager / Admin (Giám sát).
- **Endpoint API Backend:**
  - `GET /api/health-surveys/my-survey`: Tra cứu phiếu khảo sát thói quen ăn uống gần nhất của học viên đang đăng nhập.
  - `POST /api/health-surveys`: Khách hàng lưu / cập nhật phiếu khảo sát thói quen ăn uống.
  - `GET /api/nutrition-plans/customer/:customerId/active`: Tra cứu kế hoạch thực đơn dinh dưỡng đang kích hoạt của học viên.
  - `GET /api/nutrition-plans/customer/:customerId/history`: Tra cứu lịch sử các kế hoạch thực đơn dinh dưỡng đã lưu trữ.
- **Frontend Route:**
  - `/khao-sat-an-uong` (Bao gồm 2 Tab: *Tab 1 - Thực đơn dinh dưỡng của tôi* & *Tab 2 - Khảo sát thói quen ăn uống*).

### 1.3. Business Rules Compliance
- **BR-047 (Plan Publishing):** Mỗi học viên chỉ có tối đa 01 kế hoạch thực đơn dinh dưỡng ở trạng thái `ACTIVE` đang được áp dụng tại một thời điểm. Khi Huấn luyện viên kích hoạt thực đơn mới, toàn bộ các thực đơn đang hoạt động trước đó sẽ tự động chuyển sang lưu trữ (`ARCHIVED`) và hiển thị đầy đủ trong lịch sử dinh dưỡng của học viên.

---

## 2. Screen Layout

### 2.1. Giao diện Màn hình Giáo án Dinh dưỡng (`/khao-sat-an-uong`)

#### Trường hợp 0: Học viên chưa đăng ký Huấn luyện viên cá nhân (PT) -> Yêu cầu đăng ký PT

```
+----------------------------------------------------------------------------------------------------+
|  [Logo] OmniGym - Giáo án Dinh dưỡng Cá nhân                                   [Tài khoản Hội viên]|
+----------------------------------------------------------------------------------------------------+
|                                                                                                    |
|  [<- Trang chủ / Hội viên / Giáo án dinh dưỡng]                                                    |
|                                                                                                    |
|  +----------------------------------------------------------------------------------------------+  |
|  |                                     [👑 VƯƠNG MIỆN VIP]                                      |  |
|  |                                                                                              |  |
|  |  [ĐẶC QUYỀN HỘI VIÊN CÓ HUẤN LUYỆN VIÊN (PT)]                                                |  |
|  |  Bạn cần đăng ký Huấn luyện viên cá nhân để mở khóa Giáo án Dinh dưỡng                       |  |
|  |                                                                                              |  |
|  |  Giáo án dinh dưỡng được thiết kế chuyên sâu 1:1 bởi Huấn luyện viên cá nhân dựa trên      |  |
|  |  thể trạng, mục tiêu luyện tập và thói quen sinh hoạt của bạn. Để được Huấn luyện viên       |  |
|  |  trực tiếp lên thực đơn và theo dõi, bạn cần sở hữu gói tập cùng PT.                         |  |
|  |                                                                                              |  |
|  |  +---------------------------+-------------------------------+----------------------------+  |  |
|  |  | [Flame] Calo chuẩn xác 1:1| [!] Kiểm soát dị ứng          | [User] PT đồng hành sát sao|  |  |
|  |  | PT tính toán thâm hụt     | Loại bỏ tuyệt đối thực phẩm   | Điều chỉnh định lượng khẩu |  |  |
|  |  | hoặc thặng dư theo mục    | gây dị ứng và bệnh lý tiêu    | phần linh hoạt qua từng    |  |  |
|  |  | tiêu tăng cơ, giảm mỡ.    | hóa của riêng bạn.            | giai đoạn tập luyện.       |  |  |
|  |  +---------------------------+-------------------------------+----------------------------+  |  |
|  |                                                                                              |  |
|  |  [ NÚT: 🏋️ Đăng ký thuê Huấn luyện viên (PT) ngay ]   [ NÚT: Xem danh sách Huấn luyện viên ] |  |
|  +----------------------------------------------------------------------------------------------+  |
+----------------------------------------------------------------------------------------------------+
```

#### Trường hợp 1: Học viên thực hiện Khảo sát Dinh dưỡng (Tự động đồng bộ Mục tiêu luyện tập)

```
+----------------------------------------------------------------------------------------------------+
|  [Logo] OmniGym - Giáo án Dinh dưỡng Cá nhân                                   [Tài khoản Hội viên]|
+----------------------------------------------------------------------------------------------------+
|                                                                                                    |
|  [<- Trang chủ / Hội viên / Giáo án dinh dưỡng]                                                    |
|                                                                                                    |
|  +----------------------------------------------------------------------------------------------+  |
|  |  [V] KHẢO SÁT THÓI QUEN ĂN UỐNG & DINH DƯỠNG                                                 |  |
|  |  Phiếu Khảo sát Thói quen Ăn uống & Tiêu hóa                                                 |  |
|  |  Huấn luyện viên sẽ dựa vào mục tiêu luyện tập hiện tại kết hợp cùng thói quen ăn uống,       |  |
|  |  dị ứng dưới đây để lên giáo án dinh dưỡng chuẩn xác nhất!                                   |  |
|  +----------------------------------------------------------------------------------------------+  |
|                                                                                                    |
|  +----------------------------------------------------------------------------------------------+  |
|  |  [Target] Mục tiêu luyện tập hiện tại của bạn: GIẢM MỠ & THON GỌN VÓC DÁNG     [Đồng bộ tự động] |  |
|  |           PT sẽ tính Calo và thiết lập thực đơn bám sát theo mục tiêu luyện tập này.            |  |
|  +----------------------------------------------------------------------------------------------+  |
|                                                                                                    |
|  [Khối 1: Chế độ ăn uống hoặc trường phái ưa thích]                                                |
|  [ [V] Eat Clean ]  [ [ ] Bình thường ]  [ [ ] Ăn chay ]  [ [ ] Low-Carb/Keto ]  [ [ ] High-Protein]|
|  [Ô nhập thêm tùy biến]: [Nhập chế độ ăn riêng biệt nếu có...                                    ] |
|                                                                                                    |
|  [Khối 2: Thực phẩm bị dị ứng hoặc không thể dung nạp]                                             |
|  [ [V] Hải sản tôm cua ]  [ [V] Sữa bò Lactose ]  [ [ ] Đậu phộng ]  [ [ ] Gluten ]  [ [ ] Trứng ] |
|  [Ô nhập thêm tùy biến]: [Nhập dị ứng hoặc thực phẩm không ăn được khác...                       ] |
|                                                                                                    |
|  [Khối 3: Thói quen số bữa ăn trong ngày]                                                          |
|  [ ( ) 2 bữa/ngày ]  [ (o) 3 bữa chính/ngày ]  [ ( ) 4-5 bữa (có bữa phụ) ]  [ ( ) Nhịn gián đoạn] |
|  [Ô nhập thêm tùy biến]: [Nhập thói quen số bữa / giờ ăn riêng nếu có...                          ] |
|                                                                                                    |
|  [Khối 4: Lượng nước uống trung bình mỗi ngày]                                                     |
|  [ ( ) Dưới 1.5 Lít/ngày ]  [ (o) 1.5 - 2.5 Lít/ngày ]  [ ( ) Trên 2.5 Lít/ngày ]                  |
|  [Ô nhập thêm tùy biến]: [Nhập mức nước hoặc thức uống thường dùng khác...                       ] |
|                                                                                                    |
|  [Khối 5: Bệnh lý tiêu hóa & Lưu ý sức khỏe]                                                       |
|  [ [V] Đau dạ dày ]  [ [ ] Đại tràng ]  [ [ ] Trào ngược ]  [ [ ] Gout ]  [ [ ] Gan nhiễm mỡ ]     |
|  [Ô nhập thêm tùy biến]: [Nhập bệnh lý hoặc lưu ý tiêu hóa khác nếu có...                        ] |
|                                                                                                    |
|  [Khối 6: Dặn dò thêm cho HLV]: [Thường xuyên uống cà phê đen vào buổi sáng, ghét ăn cá béo...   ] |
|                                                                                                    |
|  [ NÚT BẤM: LƯU THÔNG TIN KHẢO SÁT DINH DƯỠNG ]                                                    |
+----------------------------------------------------------------------------------------------------+
```
|                                                                                                    |
|  [Ghi chú thêm cho HLV]: [Thường xuyên uống cà phê đen vào buổi sáng, không thích ăn thịt bò...  ] |
|                                                                                                    |
|  [ NÚT BẤM: GỬI KHẢO SÁT & MỞ KHÓA GIÁO ÁN ]                                                      |
+----------------------------------------------------------------------------------------------------+
```

#### Trường hợp 2: Đã gửi khảo sát thành công -> Chờ Huấn luyện viên thiết lập giáo án

```
+----------------------------------------------------------------------------------------------------+
|  [Logo] OmniGym - Giáo án Dinh dưỡng Cá nhân                                   [Tài khoản Hội viên]|
+----------------------------------------------------------------------------------------------------+
|                                                                                                    |
|  +----------------------------------------------------------------------------------------------+  |
|  |                                  [⏳ ĐỒNG HỒ CÁT ĐANG CHỜ]                                   |  |
|  |                                                                                              |  |
|  |  [HỒ SƠ KHẢO SÁT ĐÃ GỬI THÀNH CÔNG]                                                          |  |
|  |  Đang chờ Huấn luyện viên thiết lập Giáo án Dinh dưỡng                                       |  |
|  |                                                                                              |  |
|  |  Huấn luyện viên phụ trách đã nhận được thông tin khảo sát thói quen ăn uống của bạn.        |  |
|  |  PT đang tính toán mức Calo mục tiêu, phân bổ số bữa ăn và chọn món ăn phù hợp với bạn.      |  |
|  |  Giáo án dinh dưỡng chi tiết sẽ tự động hiển thị tại trang này ngay khi HLV kích hoạt!      |  |
|  |                                                                                              |  |
|  |  +----------------------------------------------------------------------------------------+  |  |
|  |  |  Tóm tắt hồ sơ dinh dưỡng bạn đã gửi đến PT:                                           |  |  |
|  |  |  * Mục tiêu: Giảm mỡ & Săn chắc            | Chế độ ăn: Eat Clean                      |  |  |
|  |  |  * Số bữa ăn: 4 bữa / ngày                 | Lượng nước: 1.5 - 2.5L / ngày             |  |  |
|  |  |  * Dị ứng: Hải sản, Sữa bò Lactose         | Lưu ý sức khỏe: Đau dạ dày                |  |  |
|  |  +----------------------------------------------------------------------------------------+  |  |
|  |                                                                                              |  |
|  |  [ NÚT BẤM: Chỉnh sửa / Cập nhật lại phiếu khảo sát dinh dưỡng ]                             |  |
|  +----------------------------------------------------------------------------------------------+  |
+----------------------------------------------------------------------------------------------------+
```

#### Trường hợp 3: Huấn luyện viên đã kích hoạt giáo án -> Hiển thị toàn diện Giáo án dinh dưỡng

```
+----------------------------------------------------------------------------------------------------+
|  [Logo] OmniGym - Giáo án Dinh dưỡng Cá nhân                                   [Tài khoản Hội viên]|
+----------------------------------------------------------------------------------------------------+
|                                                                                                    |
|  [Header Giáo án]  THỰC ĐƠN TĂNG CƠ NẠC VÀ SĂN CHẮC GIAI ĐOẠN 1                  [• ĐANG ÁP DỤNG]   |
|  HLV phụ trách: Nguyễn Văn A (PT)  |  Cập nhật: 28/10/2026       [Nút: Cập nhật khảo sát ăn uống]  |
|                                                                                                    |
|  [KPI Thẻ Tóm tắt]                                                                                 |
|  +-------------------------------+-------------------------------+-------------------------------+ |
|  |  [Flame] NĂNG LƯỢNG MỤC TIÊU   |  [Droplet] LƯỢNG NƯỚC UỐNG    |  [Utensils] SỐ BỮA ĂN         | |
|  |  2,000 kcal / ngày            |  2.5 Lít / ngày               |  4 bữa / ngày                 | |
|  +-------------------------------+-------------------------------+-------------------------------+ |
|                                                                                                    |
|  [Thanh đối chiếu Năng lượng]                                                                      |
|  Cộng dồn các bữa ăn: 1,950 kcal / Mục tiêu: 2,000 kcal  [███████████████████░] 97.5%             |
|                                                                                                    |
|  [DANH SÁCH BỮA ĂN TRONG NGÀY]                                                                     |
|  +-----------------------------------------------------------------------------------------------+ |
|  |  [Bữa 1] Bữa sáng (07:00 - 08:00)                                              500 kcal       | |
|  |  * Món ăn & Định lượng: 3 quả trứng gà luộc, 1 củ khoai lang luộc (150g), 1 quả chuối           | |
|  |  * Lưu ý chế biến: Luộc chín, không chiên dầu mỡ, uống thêm 300ml nước ấm.                     | |
|  +-----------------------------------------------------------------------------------------------+ |
|  |  [Bữa 2] Bữa trưa (12:00 - 13:00)                                              650 kcal       | |
|  |  * Món ăn & Định lượng: 200g ức gà áp chảo, 1 chén cơm gạo lứt (150g), 200g súp lơ xanh        | |
|  |  * Lưu ý chế biến: Dùng dầu ô-liu nguyên chất, hạn chế nêm quá mặn.                           | |
|  +-----------------------------------------------------------------------------------------------+ |
|  |  [Bữa 3] Bữa phụ trước tập (16:30)                                             350 kcal       | |
|  |  * Món ăn & Định lượng: 1 muỗng Whey Isolate pha 300ml nước, 1 quả táo xanh                   | |
|  |  * Lưu ý chế biến: Uống trước giờ tập gym 45 phút.                                             | |
|  +-----------------------------------------------------------------------------------------------+ |
|  |  [Bữa 4] Bữa tối (19:30 - 20:30)                                              450 kcal       | |
|  |  * Món ăn & Định lượng: 180g phi-lê cá hồi áp chảo, salad xà lách dầu giấm mè                  | |
|  |  * Lưu ý chế biến: Ăn trước khi đi ngủ ít nhất 2.5 tiếng để hệ tiêu hóa nghỉ ngơi.              | |
|  +-----------------------------------------------------------------------------------------------+ |
|                                                                                                    |
|  [LỜI DẶN DÒ CỦA HUẤN LUYỆN VIÊN]                                                                  |
|  +-----------------------------------------------------------------------------------------------+ |
|  |  "Tuyệt đối kiêng bia rượu, nước ngọt có ga và đồ chiên ngập dầu. Uống đủ 2.5L nước/ngày.        | |
|  |  Ăn đúng khung giờ quy định để đạt hiệu suất chuyển hóa tối ưu!"                               | |
|  +-----------------------------------------------------------------------------------------------+ |
|                                                                                                    |
|  [> Xem Lịch sử các giáo án dinh dưỡng cũ (Archived Plans)]                                        |
+----------------------------------------------------------------------------------------------------+
```

---

## 3. Function Details

### 3.1. Input & Parameters

#### A. Endpoint `GET /api/nutrition-plans/customer/:customerId/active`
- **Path Parameter:** `customerId` (UUID, bắt buộc) - Mã định danh của học viên.
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`.

#### B. Endpoint `GET /api/health-surveys/my-survey`
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`.
- **Payload:** Trích xuất tự động `customerId` từ `sub` trong JWT Payload của học viên.

#### C. Endpoint `POST /api/health-surveys` (DTO: `SaveCustomerHealthSurveyDto`)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>`, `Content-Type: application/json`.
- **Request Body Parameters:**
  - `fitnessGoal` (String, tùy chọn, tối đa 100 ký tự): Mục tiêu hình thể / thể trạng chính.
  - `dietaryPreference` (String, tùy chọn, tối đa 100 ký tự): Trường phái ăn uống ưa chuộng.
  - `allergies` (Array of Strings, tùy chọn): Danh sách các món ăn / thành phần dị ứng đã chọn nhanh.
  - `allergiesOther` (String, tùy chọn, tối đa 255 ký tự): Mô tả chi tiết món dị ứng nhập tay thêm.
  - `mealsPerDay` (Number / Integer, tùy chọn, từ 1 đến 8): Số bữa ăn quen thuộc trong ngày.
  - `waterIntake` (String, tùy chọn, tối đa 50 ký tự): Mức nước uống bình quân mỗi ngày.
  - `medicalConditions` (Array of Strings, tùy chọn): Danh sách bệnh lý tiêu hóa / chuyển hóa đã chọn.
  - `medicalNotes` (String, tùy chọn, Text): Chi tiết bệnh lý hoặc dặn dò riêng về thói quen ăn uống.
  - `activityLevel` (String, tùy chọn, tối đa 100 ký tự): Cường độ vận động thể chất & hoạt động thể thao thường ngày (để PT tính TDEE / Calo tiêu hao).
  - `dailyBudget` (String, tùy chọn, tối đa 100 ký tự): Ngân sách ăn uống dự kiến mỗi ngày của học viên (Dưới 100k, 100k-150k, 150k-200k, Trên 200k hoặc mức cụ thể).

---

### 3.2. Form Validation Rules

| Tên trường | Kiểu dữ liệu | Bắt buộc | Quy tắc kiểm tra (Validation Rule) | Thông báo lỗi nếu vi phạm |
| :--- | :--- | :---: | :--- | :--- |
| `fitnessGoal` | String | Không | Độ dài không vượt quá 100 ký tự | "Mục tiêu dinh dưỡng không được vượt quá 100 ký tự." |
| `dietaryPreference` | String | Không | Độ dài không vượt quá 100 ký tự | "Chế độ ăn ưa thích không được vượt quá 100 ký tự." |
| `allergies` | Array[String] | Không | Phải là mảng chuỗi hợp lệ | "Danh sách dị ứng phải là định dạng mảng." |
| `allergiesOther` | String | Không | Độ dài không vượt quá 255 ký tự | "Nội dung dị ứng nhập thêm tối đa 255 ký tự." |
| `mealsPerDay` | Integer | Không | Giá trị nằm trong khoảng từ 1 đến 8 bữa | "Số bữa ăn mỗi ngày phải từ 1 đến 8 bữa." |
| `waterIntake` | String | Không | Độ dài không vượt quá 50 ký tự | "Lượng nước uống tối đa 50 ký tự." |
| `medicalConditions` | Array[String] | Không | Phải là mảng chuỗi hợp lệ | "Danh sách bệnh lý phải là định dạng mảng." |
| `medicalNotes` | String | Không | Chuỗi ký tự tự do | Không |
| `activityLevel` | String | Không | Độ dài không vượt quá 100 ký tự | "Cường độ vận động thể thao tối đa 100 ký tự." |
| `dailyBudget` | String | Không | Độ dài không vượt quá 100 ký tự | "Ngân sách ăn uống mỗi ngày tối đa 100 ký tự." |

---

### 3.3. Output / Return Data Specification

#### A. Kết quả trả về của `GET /api/nutrition-plans/customer/:customerId/active`
```json
{
  "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "customerId": "89b5dc34-9243-462f-92ef-66f600f13a07",
  "trainerId": "4c940c6b-9c60-4965-8b36-7c9fae5e6e3f",
  "planName": "Thực đơn Tăng cơ Nạc và Săn chắc Giai đoạn 1",
  "dailyCalories": 2000,
  "waterLiters": 2.5,
  "status": "ACTIVE",
  "notes": "Tuyệt đối kiêng bia rượu, nước ngọt có ga và đồ chiên ngập dầu. Uống đủ 2.5L nước/ngày.",
  "createdAt": "2026-10-28T08:30:00.000Z",
  "updatedAt": "2026-10-28T09:15:00.000Z",
  "trainer": {
    "id": "4c940c6b-9c60-4965-8b36-7c9fae5e6e3f",
    "account": {
      "fullName": "Nguyễn Văn A (PT)",
      "avatarUrl": "https://cdn.omnigym.vn/avatars/trainer-a.png",
      "phoneNumber": "0987654321"
    }
  },
  "meals": [
    {
      "name": "Bữa sáng (07:00 - 08:00)",
      "items": "3 quả trứng gà luộc, 1 củ khoai lang luộc (150g), 1 quả chuối",
      "calories": 500,
      "notes": "Luộc chín, không chiên dầu mỡ, uống thêm 300ml nước ấm."
    },
    {
      "name": "Bữa trưa (12:00 - 13:00)",
      "items": "200g ức gà áp chảo, 1 chén cơm gạo lứt (150g), 200g súp lơ xanh",
      "calories": 650,
      "notes": "Dùng dầu ô-liu nguyên chất, hạn chế nêm quá mặn."
    },
    {
      "name": "Bữa phụ trước tập (16:30)",
      "items": "1 muỗng Whey Isolate pha 300ml nước, 1 quả táo xanh",
      "calories": 350,
      "notes": "Uống trước giờ tập gym 45 phút."
    },
    {
      "name": "Bữa tối (19:30 - 20:30)",
      "items": "180g phi-lê cá hồi áp chảo, salad xà lách dầu giấm mè",
      "calories": 450,
      "notes": "Ăn trước khi đi ngủ ít nhất 2.5 tiếng để hệ tiêu hóa nghỉ ngơi."
    }
  ]
}
```

#### B. Kết quả trả về của `POST /api/health-surveys` & `GET /api/health-surveys/my-survey`
```json
{
  "id": "f8a9e7d6-c5b4-3210-9876-fedcba098765",
  "customerId": "89b5dc34-9243-462f-92ef-66f600f13a07",
  "fitnessGoal": "Tăng cơ & Giảm mỡ bụng",
  "dietaryPreference": "Eat Clean",
  "allergies": ["Hải sản tôm cua", "Sữa bò Lactose"],
  "allergiesOther": "Dị ứng phấn hoa và hạt phỉ",
  "mealsPerDay": 4,
  "waterIntake": "1.5 - 2.5 Lít/ngày",
  "medicalConditions": ["Đau dạ dày"],
  "medicalNotes": "Thường xuyên đau thượng vị khi ăn đồ chua cay, uống 1 ly cà phê đen mỗi sáng",
  "activityLevel": "MODERATE",
  "createdAt": "2026-10-29T03:00:00.000Z",
  "updatedAt": "2026-10-29T03:45:00.000Z"
}
```

---

### 3.4. Exception Handling

| Mã lỗi (HTTP Status) | Trường hợp phát sinh | Cách thức xử lý & Phản hồi cho người dùng |
| :--- | :--- | :--- |
| **401 Unauthorized** | JWT Token của hội viên hết hạn hoặc không cung cấp token hợp lệ. | Điều hướng học viên về trang đăng nhập kèm thông báo *"Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."* |
| **403 Forbidden** | Người dùng có vai trò không phải `CUSTOMER` cố tình gọi API khảo sát học viên. | Chặn yêu cầu và trả về JSON: `{"statusCode": 403, "message": "Chỉ học viên mới có quyền thực hiện thao tác này."}` |
| **404 Not Found** | Học viên chưa có thực đơn dinh dưỡng nào ở trạng thái `ACTIVE`. | Trả về `null`, giao diện học viên hiển thị Empty State hướng dẫn thân thiện. |
| **500 Internal Server Error** | Lỗi kết nối cơ sở dữ liệu hoặc xung đột hệ thống. | Hiển thị Toast thông báo lỗi: *"Có lỗi xảy ra trong quá trình xử lý. Vui lòng thử lại sau giây lát."* |
