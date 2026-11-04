# 3.62 Function: View Post-Session Trainer Feedback (UC-62)

## 3.62.1 Function Description

- **Interface:** Web Portal Interface (Customer Workout History & Training Schedule - `/workout` & `/luyen-tap`)
- **Business Rule Applied:** **BR-112** (Post-Session Feedback Policy)
- **Data Processing Overview:**
  1. Xác thực danh tính học viên (Customer) qua Bearer JWT Token (`Role.CUSTOMER`).
  2. Tải danh sách lịch tập và ca tập cá nhân của học viên thông qua `GET /api/workout-plans/my-calendar`.
  3. Khi học viên chọn xem một ca tập đã hoàn thành, hệ thống phân tích cấu trúc dữ liệu JSON lưu trong cột `session_notes` và chỉ số `rpe_score` của bản ghi ca tập.
  4. Hiển thị bảng đánh giá chuyên môn toàn diện từ HLV gồm:
     - **Thang điểm lượng hóa (1–10):**
       + *Technique & Form:* Đánh giá độ chuẩn xác của kỹ thuật và biên độ chuyển động.
       + *Focus & Engagement:* Đánh giá tinh thần tập trung và thái độ luyện tập.
       + *Endurance & Stamina:* Đánh giá thể lực và khả năng phục hồi giữa các hiệp.
       + *RPE Exertion Score:* Thang đo gắng sức thực tế của buổi tập.
     - **Ba khối nhận xét chuyên sâu (theo chuẩn BR-112):**
       + *Member Performance & Attitude:* Ghi nhận điểm sáng, bài tập hoàn thành tốt, tinh thần nỗ lực.
       + *Form Correction & Technical Errors:* Chỉ rõ các lỗi sai kỹ thuật cần khắc phục ở các ca tập sau.
       + *Additional Notes:* Ghi chú thêm, hướng dẫn dinh dưỡng, bài tập giãn cơ và thời gian ngủ nghỉ.
  5. Đồng thời cung cấp endpoint tra cứu độc lập `GET /api/workout-plans/sessions/:sessionId/feedback`, bảo đảm kiểm tra ranh giới dữ liệu cá nhân (`session.cus_id === userId`).

---

## 3.62.2 Screen Layout

*Figure 62.1: Member Post-Session Evaluation Details Modal*

```
+----------------------------------------------------------------------------------------------------+
|  [Ca tap Slot 2: 07:00 - 08:30]                                                   [X Đóng Modal]   |
|  Ngay: 27/10/2026 | Thu: Thu Ba | Trang thai: [Completed] (Xanh duong)                             |
+----------------------------------------------------------------------------------------------------+
|  HLV Dong Hanh: Coach Le Van Nam (Master Trainer)                Goi: PT 1:1 Cao Cap 24 Buoi       |
+----------------------------------------------------------------------------------------------------+
|                                                                                                    |
|  [THONG TIN DANH GIA CHUYEN MON TU HLV - TRAINER POST-SESSION EVALUATION]             [Evaluated]  |
|  +-------------------+ +-------------------+ +-------------------+ +-------------------+           |
|  |     TECHNIQUE     | |       FOCUS       | |     ENDURANCE     | |     EXERTION      |           |
|  |      8 / 10       | |      9 / 10       | |      7 / 10       | |      8 / 10       |           |
|  +-------------------+ +-------------------+ +-------------------+ +-------------------+           |
|                                                                                                    |
|  [V] Member Performance & Attitude (Danh gia no luc & Tinh than hoc vien):                         |
|      "Hoi vien giu tinh than tap luyen rat cao, hoan thanh du 4 hiep Squat 60kg dung tien do."     |
|                                                                                                    |
|  [!] Form Correction & Technical Errors (Loi ky thuat can khac phuc o cac buoi toi):               |
|      "Can kiem soat giai doan ha ta cham lai o bai Bench Press, tranh dung quan tinh."             |
|                                                                                                    |
|  [*] Additional Notes (Ghi chu bo sung & Dan do hoi phuc):                                         |
|      "Thuc hien gian co dui sau 10 phut tai nha, uong du 2.5L nuoc va ngu du 8 tieng."            |
|                                                                                                    |
+----------------------------------------------------------------------------------------------------+
|  [DANH SACH BAI TAP TRONG BUOI (EXERCISE LIST - 5 BAI TAP)]                                        |
|  - Barbell Back Squat: 4 sets x 10 reps @ 60kg (Nghi: 90s)                                         |
|  - Dumbbell Bench Press: 4 sets x 12 reps @ 22kg (Nghi: 60s)                                       |
|  - Lat Pulldown: 3 sets x 12 reps @ 45kg (Nghi: 60s)                                               |
+----------------------------------------------------------------------------------------------------+
|  [Nut: Dong Modal]                                                       [Nut: Yeu cau doi lich]   |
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
  + Nếu HLV đã gửi đánh giá, hiển thị đầy đủ 4 điểm số lượng hóa và 3 khối nhận xét bắt buộc.
  + Nếu HLV chưa gửi đánh giá, hiển thị trạng thái "Awaiting Trainer Feedback" để học viên nắm rõ tiến độ.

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
| `feedback` | Object / null | Dữ liệu đánh giá chuyên môn: `techniqueScore`, `focusScore`, `enduranceScore`, `rpeScore`, `strengths`, `improvements`, `recoveryAdvice`, `submittedAt` |
| `exercises` | Array | Danh sách bài tập, hiệp, mức tạ và thời gian nghỉ của ca tập |
