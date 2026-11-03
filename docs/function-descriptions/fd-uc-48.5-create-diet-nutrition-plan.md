# 3.48.5 Function: Create Diet & Nutrition Plan (UC-48.5)

---

## 1. Function Description

### 1.1. Context & Objectives
Chức năng **Create Diet & Nutrition Plan (UC-48.5)** thuộc phân hệ Huấn luyện viên (Trainer Portal), cho phép Huấn luyện viên thiết lập thực đơn ăn uống chi tiết từng bữa trong ngày và cấu hình mức năng lượng Calo cùng lượng nước uống mục tiêu phù hợp với thể trạng học viên. Hệ thống tự động cộng dồn Calo các bữa ăn và đối chiếu trực quan theo thời gian thực với mục tiêu đề ra, lưu chế độ dinh dưỡng vào tài khoản học viên để tiện theo dõi hàng ngày và tự động lưu trữ các kế hoạch cũ đang kích hoạt theo quy tắc nghiệp vụ **BR-047**.

### 1.2. Primary Actor & Permissions
- **Primary Actor:** Trainer (Huấn luyện viên cá nhân).
- **Secondary Actors:** Customer (Học viên theo dõi chế độ), Manager / Admin (Giám sát).
- **Endpoint API Backend:**
  - `POST /api/nutrition-plans`: Huấn luyện viên tạo và kích hoạt kế hoạch dinh dưỡng (áp dụng quy tắc BR-047).
  - `GET /api/nutrition-plans/customer/:customerId/active`: Tra cứu kế hoạch dinh dưỡng đang kích hoạt của học viên.
  - `GET /api/nutrition-plans/customer/:customerId/history`: Tra cứu lịch sử các kế hoạch dinh dưỡng của học viên.
  - `GET /api/nutrition-plans/:id`: Xem chi tiết 1 kế hoạch dinh dưỡng.
- **Frontend Route:**
  - `/trainer/customers/[id]/nutrition-plan`

### 1.3. Business Rules Compliance
- **BR-047 (Plan Publishing):** Khi Huấn luyện viên xuất bản kế hoạch dinh dưỡng mới ở trạng thái kích hoạt (`status = 'ACTIVE'`), hệ thống tự động cập nhật toàn bộ các kế hoạch dinh dưỡng đang ở trạng thái kích hoạt trước đó của học viên này sang trạng thái lưu trữ (`status = 'ARCHIVED'`).

---

## 2. Screen Layout

### 2.1. Giao diện Màn hình Thiết lập Kế hoạch Dinh dưỡng (`TrainerNutritionPlan.tsx`)

```
+----------------------------------------------------------------------------------------------------+
|  < [Họ tên Học viên] / Khu vực huấn luyện / Thiết lập Kế hoạch Dinh dưỡng                          |

|                                                                                                    |
|  [THỰC ĐƠN ĐANG KÍCH HOẠT CỦA HỌC VIÊN] (Nếu có)                                                  |
|  * [•] Thực đơn Tăng cơ & Săn chắc v1.0  [ĐANG ÁP DỤNG]                   Tổng: 2000 kcal/ngày     |
|    HLV: Lê Minh Tú • Cập nhật: 20/10/2026                                                          |
|    +---------------------------------------------+----------------------------------------------+  |
|    |              2000 kcal/ngày                 |                 4 bữa ăn/ngày                |  |
|    |            Mục tiêu Calo/ngày               |            Số bữa trong thực đơn             |  |
|    +---------------------------------------------+----------------------------------------------+  |
|                                                                                                    |
|  [KHẢO SÁT DINH DƯỠNG & THỂ TRẠNG HỌC VIÊN] (Chỉ hiển thị các trường phục vụ lên thực đơn)         |
|  +---------------------+--------------------+--------------------+-------------------------------+ |
|  | Mục tiêu thể hình   | Thể trạng hiện tại | Chế độ & Số bữa ăn | Cảnh báo Dị ứng & Tiêu hóa    | |
|  | Giảm mỡ & Thon gọn  | 72 kg • Cao 175 cm | Eat Clean          | Dị ứng: Hải sản, Đậu phộng    | |
|  | Mục tiêu: 65 kg     | BMI: 23.5          | 3 bữa/ngày • 150k  | Tiêu hóa: Đau dạ dày (IBS)    | |
|  +---------------------+--------------------+--------------------+-------------------------------+ |
|                                                                                                    |
+-----------------------------------------+----------------------------------------------------------+
| CỘT 1: MỤC TIÊU DINH DƯỠNG              | CỘT 2 & 3: THỰC ĐƠN CHI TIẾT CÁC BỮA TRONG NGÀY          |
+-----------------------------------------+----------------------------------------------------------+
| * Tên kế hoạch thực đơn:                | Thực đơn chi tiết các bữa           [+ Thêm bữa ăn]      |
|   [ Thực đơn Tăng cơ Nạc - Giai đoạn 1 ]|                                                          |
|                                         | [Flame] Tổng Calo các bữa: 1730 / 2000 kcal (87%) [===   ] |
| * Calo mục tiêu mỗi ngày:               | (Còn thiếu 270 kcal để đạt mục tiêu hàng ngày)           |
|   [ 2000 ] kcal                         |                                                          |
|   (Calo thực tế các bữa: 1730 kcal)     | +-- [1] Bữa sáng ------------------------- [ 420 kcal ]--+ |
|                                         | | Món ăn & Khẩu phần:                                    | |
| * Nước uống khuyến nghị:                | | [ Yến mạch 50g, 2 quả trứng gà luộc, 1 quả chuối...  ] | |
|                                         | +--------------------------------------------------------+ |
|                                         |                                                          |
|                                         | +-- [2] Bữa trưa ------------------------- [ 580 kcal ]--+ |
|                                         | | Món ăn & Khẩu phần:                                    | |
|                                         | | [ Cơm gạo lứt 150g, ức gà 150g, súp lơ xanh luộc...   ] | |
|                                         | +--------------------------------------------------------+ |
|                                         |                                                          |
|                                         | +-- [3] Bữa phụ trước tập ---------------- [ 250 kcal ]--+ |
|                                         | | [ Sữa chua Hy Lạp, 1 nắm hạt hạnh nhân, 1 quả táo...  ] | |
|                                         | +--------------------------------------------------------+ |
|                                         |                                                          |
|                                         | +-- [4] Bữa tối -------------------------- [ 480 kcal ]--+ |
|                                         | | [ Cá hồi 120g, khoai lang nướng 150g, salad...         ] | |
|                                         | +--------------------------------------------------------+ |
|                                         |                                                          |
|                                         | * Lời khuyên & Dặn dò chung của Huấn luyện viên:         |
|                                         |   [ Uống đủ 2.5 - 3 lít nước mỗi ngày. Tránh ăn thực     |
|                                         |     phẩm chế biến sẵn, nước ngọt có gas và đồ chiên...   ]
|                                         |                                                          |
|                                         |   [>> LƯU VÀ KÍCH HOẠT THỰC ĐƠN CHO HỌC VIÊN            ]|
+-----------------------------------------+----------------------------------------------------------+
|  [LỊCH SỬ KẾ HOẠCH DINH DƯỠNG (ARCHIVED)]                                                          |
|  * Thực đơn Duy trì v1.0 • 1800 kcal • 4 bữa ăn [Đã lưu trữ]  - HLV Lê Minh Tú (10/09/26)         |
+----------------------------------------------------------------------------------------------------+
```

---

## 3. Function Details

### 3.1. Input Parameters (`CreateNutritionPlanDto`)

| Tên trường | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Giới hạn | Ý nghĩa nghiệp vụ |
| :--- | :--- | :---: | :--- | :--- |
| `customerId` | `string` (UUID v4) | Có | Định dạng UUID hợp lệ | Mã định danh học viên nhận kế hoạch dinh dưỡng |
| `planName` | `string` | Có | Độ dài 1 – 150 ký tự | Tên kế hoạch thực đơn dinh dưỡng |
| `dailyCalories`| `number` (Int) | Có | $800 \le \text{dailyCalories} \le 6000$ | Tổng mức năng lượng Calo mục tiêu mỗi ngày (kcal) |
| `waterLiters` | `number` (Decimal) | Không | Mặc định `2.5`, từ $1.0$ đến $8.0$ | Lượng nước uống khuyến nghị mỗi ngày (lít) |
| `meals` | `Array<MealItem>` | Có | Danh sách object bữa ăn ($\ge 1$ bữa) | Chi tiết thực phẩm, khẩu phần và calo từng bữa ăn |
| `notes` | `string` | Không | Kiểu Text | Ghi chú, lời khuyên và thực phẩm cần kiêng cữ |
| `status` | `plan_status_enum` | Không | `ACTIVE` (mặc định) hoặc `DRAFT` | Trạng thái phát hành kế hoạch (kích hoạt hoặc nháp) |

### 3.2. Validation & Business Logic Rules
1. **Tuân thủ quy tắc BR-047 (Plan Publishing):**
   Khi `status === 'ACTIVE'`, hệ thống thực thi cập nhật toàn bộ các bản ghi `nutrition_plans` trước đó của học viên có `status = 'ACTIVE'` chuyển thành `status = 'ARCHIVED'`.
2. **Đối chiếu Calo Thực đơn với Mục tiêu Năng lượng:**
   Hệ thống tự động cộng dồn mức năng lượng từ các bữa ăn trong ngày:
   $$\text{totalMealsCalories} = \sum_{i=1}^{n} \text{meal}[i].\text{calories}$$
   Sau đó so sánh trực quan theo thời gian thực với `dailyCalories` mục tiêu (hiển thị tỷ lệ phần trăm hoàn thành, số kcal chênh lệch thừa/thiếu) giúp Huấn luyện viên thiết lập khẩu phần ăn chuẩn xác mà không cần cộng nhẩm thủ công.
3. **Chuẩn hóa tỷ lệ dinh dưỡng thể thao ngầm định (Backend Automation):**
   Để tối ưu hóa trải nghiệm người dùng và giúp Huấn luyện viên thao tác nhanh chóng không phải nhập thủ công từng tỷ lệ %, hệ thống ngầm gán tỷ lệ dinh dưỡng thể thao chuẩn (30% Protein, 45% Carb, 25% Fat) và tự động tính toán khối lượng gam lưu vào cơ sở dữ liệu.

### 3.3. Output Results

#### Phản hồi thành công (HTTP 201 Created):
```json
{
  "message": "Đã thiết lập và kích hoạt kế hoạch dinh dưỡng thành công.",
  "data": {
    "id": "a90f23e1-8840-4299-b1d5-e8d19a4f2105",
    "customerId": "d1a8582e-8c06-46f0-b099-164534733e55",
    "trainerId": "d73bef0c-d0be-4303-b50a-240d3322e700",
    "planName": "Thực đơn Tăng cơ Nạc - Giai đoạn 1",
    "dailyCalories": 2000,
    "waterLiters": 2.5,
    "meals": [
      {
        "name": "Bữa sáng",
        "time": "07:00",
        "items": "Yến mạch 50g, 2 quả trứng gà luộc, 1 quả chuối sứ",
        "calories": 420,
        "notes": "Ăn trong vòng 30 phút sau khi thức dậy"
      },
      {
        "name": "Bữa trưa",
        "time": "12:00",
        "items": "Cơm gạo lứt 150g, ức gà áp chảo 150g, bông cải xanh luộc 100g",
        "calories": 580,
        "notes": "Nhai kỹ, hạn chế gia vị mặn"
      }
    ],
    "notes": "Uống đủ 2.5 - 3 lít nước mỗi ngày. Tránh ăn thực phẩm chế biến sẵn.",
    "status": "ACTIVE",
    "createdAt": "2026-10-27T08:00:00.000Z",
    "updatedAt": "2026-10-27T08:00:00.000Z",
    "customer": {
      "id": "d1a8582e-8c06-46f0-b099-164534733e55",
      "fullName": "Trần Dũy Khang",
      "customerCode": "CUS-001"
    },
    "trainer": {
      "id": "d73bef0c-d0be-4303-b50a-240d3322e700",
      "fullName": "Master PT Lê Minh Tú"
    }
  }
}
```
