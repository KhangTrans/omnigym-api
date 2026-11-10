# 3.47.4 Function: View Training Progress & Metrics (UC-47.4)

## 3.47.4.1 Function Description

- **Interface:** Web Portal Interface (Trainer Ops Area - `/trainer/customers/[id]` -> Tab "Body Metrics & Progress")
- **Business Rules Applied:**
  - **BR-037 (Workout Logging):** Hệ thống tự động tính toán tổng khối lượng vận động (Sets x Reps x Mức tạ) và ước tính lượng calo tiêu hao của từng buổi tập.
- **Data Processing Overview:**
  1. Xác thực danh tính của Huấn luyện viên thông qua Bearer JWT Token (`Role.TRAINER`).
  2. Huấn luyện viên truy cập hồ sơ chi tiết học viên (`/trainer/customers/:id`) và mở tab **"Body Metrics & Progress"**.
  3. Kiểm tra tính hợp lệ và ranh giới quyền phân công của HLV đối với học viên mục tiêu (`trn_id === trainer.id`).
  4. Hiển thị các chỉ số sinh trắc học InBody biến đổi cơ thể (Cân nặng, Tỷ lệ mỡ, Khối lượng cơ, Số buổi đã hoàn thành).
  5. Truy vấn toàn bộ các ca tập đã hoàn thành (`status = COMPLETED`) trong khoảng thời gian chỉ định (`1month`, `3months`, `6months`, `all`) kèm các bản ghi nhật ký hiệp tập thực tế (`workout_logs`).
  6. Tính toán tiến độ khối lượng tạ tăng dần (Progressive Overload) và ước tính năng lượng calo tiêu hao theo quy định **BR-037**:
     - $\text{Session Volume (kg)} = \sum_{\text{completed sets}} (\text{Actual Reps} \times \text{Actual Weight})$.
     - $\text{Estimated Calories (kcal)} = \text{Volume} \times 0.045 + \text{Completed Sets} \times 10$.
  7. Phân tích tỷ trọng khối lượng vận động theo các nhóm cơ giải phẫu (Ngực, Lưng, Chân, Vai, Tay, Bụng) nhằm phát hiện sự mất cân bằng phát triển cơ bắp.
  8. Toàn bộ số liệu và đồ thị trực quan này đóng vai trò làm căn cứ dữ liệu đầu vào phục vụ cho chức năng **Đánh giá cột mốc định kỳ (UC-48.6)**.

---

## 3.47.4.2 Screen Layout

*Figure 47.4: Client Detail - Body Metrics & Training Progress Dashboard (`/trainer/customers/[id]`)*

```
+-----------------------------------------------------------------------------------------------------------------------+
| Body Metrics & Progress Dashboard                                                                                     |
+-----------------------------------------------------------------------------------------------------------------------+
|  [Weight] 60.0 kg             |  [Body Fat] 19.5%            |  [Muscle] 28.2 kg            |  [Completed] 2/10       |
+-----------------------------------------------------------------------------------------------------------------------+
|  PROGRESS TRACKING (INBODY EVOLUTION)                                                                                 |
|  (Line Chart: Weight kg, Muscle Mass kg, Body Fat % over measurement test dates)                                      |
+-----------------------------------------------------------------------------------------------------------------------+
|  Time Range Filter: [ 1 Month | 3 Months* | 6 Months | All ]                                                          |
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