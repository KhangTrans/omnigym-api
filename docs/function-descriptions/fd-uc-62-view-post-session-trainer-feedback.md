# 3.62 Function: View Post-Session Trainer Feedback (UC-62)

## 3.62.1 Function Description

- **Interface:** Web Portal Interface (Customer Workout History & Training Schedule - `/workout` & `/luyen-tap`)
- **Business Rule Applied:** **BR-112** (Post-Session Feedback Policy)
- **Data Processing Overview:**
  1. Xác thực danh tính học viên (Customer) qua Bearer JWT Token (`Role.CUSTOMER`).
  2. Tải danh sách lịch tập và ca tập cá nhân của học viên thông qua `GET /api/workout-plans/my-calendar`.
  3. Khi học viên chọn xem một ca tập đã hoàn thành (nhấp `Reviewed ✓` hoặc `Review →`), hệ thống mở modal chuyên biệt `CustomerSessionFeedbackModal` và phân tích cấu trúc dữ liệu JSON lưu trong cột chuyên biệt `trainer_feedback` của bản ghi ca tập.
  4. Hiển thị bảng đánh giá chuyên môn toàn diện từ HLV gồm:
     - **Hai trạng thái động:**
       + *Awaiting Trainer Evaluation:* Nếu HLV chưa gửi đánh giá, hiển thị thẻ thông báo lịch sự cùng icon đồng hồ nhắc nhở HLV đang chuẩn bị đánh giá.
       + *Evaluated:* Nếu đã có đánh giá, hiển thị đầy đủ bảng điểm và nhận xét chuyên sâu.
     - **Thang điểm lượng hóa với 4 thanh tiến trình đồng nhất màu xanh Emerald OmniGym (1–10):**
       + *Technique & Form:* Đánh giá độ chuẩn xác của kỹ thuật và biên độ chuyển động.
       + *Focus & Engagement:* Đánh giá tinh thần tập trung và thái độ luyện tập.
       + *Endurance & Stamina:* Đánh giá thể lực và khả năng phục hồi giữa các hiệp.
       + *RPE Exertion Score:* Thang đo gắng sức thực tế của buổi tập trích xuất từ dữ liệu đánh giá `trainer_feedback`.
     - **Các khối nhận xét chuyên sâu:**
       + *Member Performance & Attitude:* Ghi nhận điểm sáng, bài tập hoàn thành tốt, tinh thần nỗ lực (Bắt buộc).
       + *Form Correction & Technical Errors:* Chỉ rõ các lỗi sai kỹ thuật cần khắc phục ở các ca tập sau (Bắt buộc).
       + *Additional Notes:* Ghi chú thêm, hướng dẫn dinh dưỡng, bài tập giãn cơ và thời gian ngủ nghỉ (Tùy chọn `Optional` - hiển thị khi có dữ liệu).
     - **Tách biệt chuyên biệt:** Modal dành riêng cho việc xem đánh giá, hoàn toàn không hiển thị lẫn lộn danh sách bài tập (Exercise List) để tối ưu không gian hiển thị và sự tập trung của học viên.
  5. Cung cấp endpoint tra cứu độc lập `GET /api/workout-plans/sessions/:sessionId/feedback`, bảo đảm kiểm tra ranh giới dữ liệu cá nhân (`session.cus_id === userId`).

---

## 3.62.2 Screen Layout

*Figure 62.1: Member Post-Session Evaluation Details Modal*

```
+----------------------------------------------------------------------------------------------------+
|  [Slot 2 | 07:00 - 08:30]                                                         [X Close]        |
|  Date: Oct 27, 2026 | Day: Tuesday | Status: [COMPLETED] (Emerald Green)                           |
+----------------------------------------------------------------------------------------------------+
|  Trainer: Coach Le Van Nam (Master Trainer)                      Package: PT 1:1 Coaching 24 Sess  |
+----------------------------------------------------------------------------------------------------+
|                                                                                                    |
|  TRAINER POST-SESSION EVALUATION                                                      [Evaluated]  |
|                                                                                                    |
|  Technique & Form:                    [====================]                        8 / 10         |
|  Focus & Engagement:                  [======================]                      9 / 10         |
|  Endurance & Stamina:                 [=================]                           7 / 10         |
|  RPE Exertion Score:                  [====================]                        8 / 10         |
|  (Tất cả thanh tiến trình hiển thị màu xanh ngọc đồng nhất: bg-emerald-500)                        |
|                                                                                                    |
|  [V] MEMBER PERFORMANCE & ATTITUDE:                                                                |
|      "Member maintained exceptional focus, completed all 4 sets of 60kg Squats on pace."           |
|                                                                                                    |
|  [!] TECHNICAL ERRORS & FORM CORRECTION:                                                           |
|      "Control the eccentric phase on Dumbbell Bench Press, avoid using momentum."                  |
|                                                                                                    |
|  [*] ADDITIONAL NOTES (Optional - tự động ẩn nếu không có dữ liệu):                                |
|      "Perform 10 mins hamstring mobility daily, aim for 2.5L water and 8h sleep."                  |
|                                                                                                    |
+----------------------------------------------------------------------------------------------------+
|  [Button: Close]                                                                                   |
+----------------------------------------------------------------------------------------------------+
```

---

## 3.62.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `sessionId` | UUID | Mã định danh buổi tập cần xem đánh giá (truyền qua URL path hoặc khi click chọn ca tập) |
| `startDate` | String (YYYY-MM-DD) | Ngày bắt đầu khoảng thời gian xem lịch trình (Tùy chọn) |
| `endDate` | String (YYYY-MM-DD) | Ngày kết thúc khoảng thời gian xem lịch trình (Tùy chọn) |
| `viewMode` | Enum (`1week`, `2weeks`, `4weeks`) | Chế độ hiển thị thời gian của bàn cờ lịch |

### Validation Rules

- **Xác thực phiên & Phân quyền (Authentication & RBAC):** Bắt buộc Bearer Token hợp lệ với vai trò `Role.CUSTOMER`.
- **Ranh giới dữ liệu cá nhân (Data Isolation):** Học viên chỉ được xem đánh giá của chính mình (`session.cus_id === customer.id`). Việc cố tình truy cập ca tập của học viên khác bị chặn với mã lỗi HTTP 403 Forbidden.
- **Quy chuẩn Đánh giá Chuyên môn (BR-112):**
  + Chỉ hiển thị đánh giá khi ca tập đã diễn ra (`startTime <= now`) hoặc đã hoàn tất (`status = COMPLETED`).
  + Nếu HLV đã gửi đánh giá, hiển thị đầy đủ 4 điểm số lượng hóa, 2 khối nhận xét bắt buộc và khối ghi chú bổ sung tùy chọn (nếu có).
  + Nếu HLV chưa gửi đánh giá, hiển thị trạng thái "Awaiting Trainer Evaluation" để học viên nắm rõ tiến độ.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `sessionId` | UUID | Mã định danh ca tập |
| `status` | String | Trạng thái ca tập (`COMPLETED`) |
| `startTime` / `endTime` | ISO String | Khung thời gian ca tập và slot tập |
| `customer` | Object | Thông tin học viên (`id`, `fullName`, `avatarUrl`) |
| `trainer` | Object | Thông tin HLV phụ trách (`id`, `fullName`, `avatarUrl`, `phone`) |
| `planName` | String / null | Tên giáo án áp dụng |
| `packageName` | String / null | Tên gói huấn luyện cá nhân PT |
| `feedback` | Object / null | Dữ liệu đánh giá chuyên môn: `techniqueScore`, `focusScore`, `enduranceScore`, `rpeScore`, `strengths`, `improvements`, `recoveryAdvice`, `submittedAt` (trích xuất trực tiếp từ cột `trainer_feedback`) |
| `exercises` | Array | Danh sách bài tập, hiệp, mức tạ và thời gian nghỉ của ca tập |
