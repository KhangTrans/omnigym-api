# 3.34 Function: View Training Progress & Metrics (UC-34)

## 3.34.1 Function Description

- **Interface:** Web Portal Customer Interface (`/body-metrics`)
- **Business Rules Applied:**
  - **BR-037 (Workout Logging):** Hệ thống tự động tính toán tổng khối lượng vận động (Sets x Reps x Mức tạ) và ước tính lượng calo tiêu hao của từng buổi tập.
- **Data Processing Overview:**
  1. Xác thực danh tính của Hội viên thông qua Bearer JWT Token (`Role.CUSTOMER`).
  2. Hội viên truy cập trang theo dõi thể chất (`/body-metrics`) từ thanh điều hướng chính.
  3. Hệ thống hiển thị các chỉ số sinh trắc học InBody biến đổi cơ thể (Cân nặng, Tỷ lệ mỡ, Khối lượng cơ, Số buổi đã hoàn thành).
  4. Truy vấn toàn bộ các ca tập đã hoàn thành (`status = COMPLETED`) trong khoảng thời gian chỉ định (`1month`, `3months`, `6months`, `all`) kèm các bản ghi nhật ký hiệp tập thực tế (`workout_logs`) của chính hội viên.
  5. Tính toán tiến độ khối lượng tạ tăng dần (Progressive Overload) theo quy định **BR-037**:
     - $\text{Session Volume (kg)} = \sum_{\text{completed sets}} (\text{Actual Reps} \times \text{Actual Weight})$.
     - $\text{Estimated Calories (kcal)} = \text{Volume} \times 0.045 + \text{Completed Sets} \times 10$.
  6. Tổng hợp tần suất rèn luyện trung bình hàng tuần (Weekly Frequency = Số buổi hoàn thành / Số tuần).
  7. Phân tích tỷ trọng khối lượng vận động theo các nhóm cơ giải phẫu (Chest, Back, Legs, Shoulders, Arms, Core) nhằm phát hiện sự mất cân bằng phát triển cơ bắp.
  8. Hiển thị Dashboard phân tích trực quan, chuyên nghiệp, hỗ trợ chuyển đổi bộ lọc thời gian mượt mà với cơ chế giữ dữ liệu nền (`keepPreviousData`), không gây giật hay tải lại trang.

---

## 3.34.2 Screen Layout

*Figure 34: Member Body Metrics & Training Progress Dashboard (`/body-metrics`)*

```
+-----------------------------------------------------------------------------------------------------------------------+
| Body Metrics & Progress                                                                            [ Sync Data ]      |
| Track your physical transformation, InBody scans, and certified coaching milestones                                   |
+-----------------------------------------------------------------------------------------------------------------------+
|  [Trainer Card] Certified Personal Trainer: Coach Nguyen Van A · Package: 1:1 Elite Coaching                          |
+-----------------------------------------------------------------------------------------------------------------------+
|  [Weight] 60.0 kg             |  [Body Fat] 19.5%            |  [Muscle] 28.2 kg            |  [Completed] 2/10       |
+-----------------------------------------------------------------------------------------------------------------------+
|  BODY METRICS EVOLUTION (INBODY SCANS)                                                                                |
|  (Line Chart: Weight kg, Muscle Mass kg, Body Fat % over measurement test dates)                                      |
+-----------------------------------------------------------------------------------------------------------------------+
|  Historical InBody Test Records (Table: Date | Weight | BMI | Body Fat % | Muscle Mass kg)                            |
+-----------------------------------------------------------------------------------------------------------------------+
|                                                                                                                       |
|  SCIENTIFIC TRAINING PROGRESS & PERFORMANCE METRICS                                                                   |
|  Comprehensive performance analytics: Progressive volume load and muscle group distribution.                          |
|  Time Range Filter: [ 1 Month | 3 Months* | 6 Months | All Time ]                                                     |
|                                                                                                                       |
|  [Dumbbell] CUMULATIVE VOLUME                                  |  [Flame] ESTIMATED CALORIC BURN                        |
|  2.40 tons                                                    |  282 kcal                                              |
|  Progressive Overload Load                                    |  Resistance Energy Expenditure                         |
+-----------------------------------------------------------------------------------------------------------------------+
|                                                              |                                                        |
|  TRAINING VOLUME PROGRESSION (PROGRESSIVE OVERLOAD)          |  MUSCLE GROUP VOLUME SHARE                             |
|  (Line Chart: Volume kg over workout session dates)          |  (Donut Chart: Legs 55%, Back 27%, Chest 18%)          |
|  [=========================================================] |             [   (O) Total: 2.4t   ]                    |
|                                                              |                                                        |
+-----------------------------------------------------------------------------------------------------------------------+
```

---

## 3.34.3 Function Details

### 1. Input Data
- `Authorization`: Bearer JWT Token của Hội viên (`Role.CUSTOMER`).
- `timeRange`: Tham số lọc thời gian (`1month` | `3months` | `6months` | `all`, mặc định: `3months`).

### 2. Validation Rules
- Người dùng phải đăng nhập hợp lệ với vai trò `Role.CUSTOMER`.
- `timeRange` phải thuộc tập giá trị hợp lệ: `1month`, `3months`, `6months`, `1year`, `all`.
- Nếu phiên đăng nhập hết hạn hoặc không hợp lệ, hệ thống phản hồi `HTTP 401 Unauthorized`.

### 3. Processing Details
- Truy vấn cơ sở dữ liệu bảng `workout_sessions` theo `cus_id` của hội viên hiện tại với điều kiện `status = COMPLETED`.
- Bóc tách toàn bộ `workout_logs` kèm `exercises` tương ứng.
- Tính toán khối lượng lũy tiến `Volume = Reps x Weight` (kg) và Calo tiêu hao theo **BR-037**.
- Tính toán tần suất tập luyện hàng tuần dựa trên ngày bắt đầu ca tập.
- Gom nhóm và tính toán tỷ lệ phần trăm khối lượng theo từng nhóm cơ giải phẫu (Chest, Back, Legs, Shoulders, Arms, Core).

### 4. Output Data
- HTTP 200 OK trả về cấu trúc `TrainingProgressResponseDto` gồm:
  - `customer`: Tóm tắt thông tin gói tập và tiến độ hoàn thành buổi tập.
  - `kpis`: Số buổi tập hoàn thành (`completedSessionsCount`), tổng khối lượng tạ (`cumulativeVolumeKg`), calo tiêu hao (`totalCaloriesBurned`), tần suất tập hàng tuần (`weeklyFrequency`).
  - `progressiveOverload`: Mảng chuỗi số liệu khối lượng và calo theo từng ngày tập.
  - `muscleGroupDistribution`: Tỷ trọng khối lượng theo từng nhóm cơ giải phẫu.
