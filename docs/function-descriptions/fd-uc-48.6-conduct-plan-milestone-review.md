# 3.48.6 Function: Conduct Plan Milestone Review (UC-48.6)

## 3.48.6.1 Function Description

- **Interface:** Web Portal Interface (Trainer Ops Area - `/trainer/customers/[id]` & `/trainer/lesson-plans/[id]/milestones`)
- **Business Rules Applied:** None (Không có quy định ràng buộc)
- **Data Processing Overview:**
  1. Xác thực danh tính của Huấn luyện viên thông qua Bearer JWT Token (`Role.TRAINER`).
  2. Huấn luyện viên truy cập màn hình tạo nhận xét cột mốc từ trang chi tiết học viên (`/trainer/customers/:id`) hoặc từ chi tiết giáo án.
  3. Kiểm tra tính hợp lệ và ranh giới quyền phân công của HLV đối với học viên mục tiêu.
  4. Hệ thống tự động truy vấn toàn bộ lịch sử đo InBody của học viên (`body_metrics`), xác định bản ghi đầu kỳ (Baseline) và bản ghi mới nhất (Current).
  5. Tính toán các độ biến thiên hình thể ($\Delta$ Cân nặng, $\Delta$ % Mỡ, $\Delta$ Khối lượng cơ, $\Delta$ BMI) cùng tổng số ca tập hoàn thành và tổng khối lượng tạ tích lũy trong kỳ.
  6. Hệ thống gợi ý điểm số đạt mục tiêu thông minh (Suggested Achievement Score) dựa trên tỷ lệ chuyên cần và độ chuyển biến chỉ số so với mục tiêu giáo án (`goal`).
  7. Huấn luyện viên thiết lập điểm số chính thức (% Goal Achievement: 0 - 100%), chọn trạng thái cột mốc (`ACHIEVED`, `IN_PROGRESS`, `NEEDS_ADJUSTMENT`), ghi nhận xét chuyên môn và định hướng giai đoạn tiếp theo.
  8. Huấn luyện viên lựa chọn trao tặng các huy hiệu cột mốc thành tích (Milestone Badges); hệ thống gắn nhãn dấu thời gian.
  9. Hệ thống lưu bản ghi đánh giá vào bảng `plan_milestone_reviews`, ghi nhật ký kiểm toán (Audit Trail) và phản hồi HTTP 201 Created.

---

## 3.48.6.2 Screen Layout

*Figure 48.6: Trainer Portal - Conduct Plan Milestone Review (`/trainer/customers/[id]`)*

```
+-----------------------------------------------------------------------------------------------------------------------+
| Plan Milestone Evaluation                                                                                [<- Back]    |
+-----------------------------------------------------------------------------------------------------------------------+
|  Nguyen Van A (CUS-0012) · Plan: Hypertrophy 4 Weeks                                                                  |
|  [ Attendance: 100% ]  |  [ Completed: 8/8 ]  |  [ Volume Load: 42.5t ]                                               |
+-----------------------------------------------------------------------------------------------------------------------+
|  INBODY PHYSICAL TRANSFORMATION (BASELINE VS CURRENT)                                                                 |
|  +--------------------+  +--------------------+  +--------------------+  +--------------------+                       |
|  | Body Weight        |  | Body Fat %         |  | Muscle Mass        |  | BMI                |                       |
|  | 60.0 kg (-1.2 kg)  |  | 18.5% (-1.0%)      |  | 28.5 kg (+0.5 kg)  |  | 21.8 (-0.4)        |                       |
|  | Start: 61.2 kg     |  | Start: 19.5%       |  | Start: 28.0 kg     |  | Start: 22.2        |                       |
|  +--------------------+  +--------------------+  +--------------------+  +--------------------+                       |
+-----------------------------------------------------------------------------------------------------------------------+
|  CONDUCT PLAN MILESTONE REVIEW                                                       [ Suggested Score: 95% ]         |
|                                                                                                                       |
|  Milestone Title: [ Mid-Term Phase Review (Week 4)                                                         ]          |
|  Milestone Phase: [ Week 4: Mid-Term Phase Review (Dropdown)                                               ]          |
|                                                                                                                       |
|  Goal Achievement Score: [=========================O==] 95%                                                           |
|  Milestone Status:       (•) Achieved    ( ) In Progress    ( ) Adjust Plan                                           |
|                                                                                                                       |
|  AWARD WORKOUT MILESTONE BADGES:                                                                                      |
|  [X] First Milestone Crushed       [X] Overload Master                                                               |
|  [ ] Tenacity & Discipline         [X] Body Recomposition Pro                                                         |
|                                                                                                                       |
|  Trainer Assessment & Clinical Feedback:                                                                              |
|  [ Hoc vien tuan thu lich tap rat tot (100%), kiem soat ky thuat Squat va Bench Press xuat sac...                  ]  |
|                                                                                                                       |
|  Next Phase Objectives & Plan Adjustments (Optional):                                                                 |
|  [ Tang muc ta Squat them 5kg, chuyen sang ky thuat RPE 8 cho cac hiep chinh...                                    ]  |
|                                                                                                                       |
|                                                                                       [ Submit Milestone Review ]     |
+-----------------------------------------------------------------------------------------------------------------------+
|  HISTORICAL MILESTONE REVIEWS (1 Recorded Reviews)                                                                    |
|  - Mid-Term Phase Review (Week 4) | Score: 95% | Status: ACHIEVED | Date: 10/11/2026                                 |
|    Notes: Hoc vien hoan thanh xuat sac chu ky 1...                                                                    |
|    Badges Awarded: [Trophy] First Milestone Crushed, [Trophy] Overload Master                                         |
+-----------------------------------------------------------------------------------------------------------------------+
```

---

## 3.48.6.3 Function Details

| Property | Details |
|---|---|
| **Function Name** | Conduct Plan Milestone Review (UC-48.6) |
| **Actor** | Trainer |
| **Input** | `planId` (UUID, optional), `milestoneTitle` (String, max 150), `milestonePhase` (String), `achievementScore` (Number, 0-100), `status` (Enum: `ACHIEVED`, `IN_PROGRESS`, `NEEDS_ADJUSTMENT`), `trainerNotes` (String, required), `nextPhaseGoals` (String, optional), `awardedBadges` (Array of AwardedBadgeDto, optional). |
| **Validation** | - `milestoneTitle` và `trainerNotes` không được để trống.<br>- `achievementScore` phải nằm trong đoạn [0, 100].<br>- `status` phải thuộc tập giá trị cho phép. |
| **Output** | HTTP 201 Created kèm dữ liệu bản ghi đánh giá chi tiết: `reviewId`, `planId`, `customerId`, `milestoneTitle`, `achievementScore`, `status`, `trainerNotes`, `nextPhaseGoals`, `baselineMetrics`, `currentMetrics`, `awardedBadges` và dấu thời gian `createdAt`. |
