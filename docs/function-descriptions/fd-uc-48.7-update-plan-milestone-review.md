# FUNCTION DESCRIPTION: UC-48.7 UPDATE PLAN MILESTONE REVIEW

## 3.48.7 Function: Update Plan Milestone Review

### 1. Function Description
Chức năng cho phép Huấn luyện viên (Trainer) chỉnh sửa, bổ sung các nhận định chuyên môn hoặc điều chỉnh mục tiêu và lộ trình rèn luyện cho giai đoạn tiếp theo của học viên sau khi đã tiến hành đánh giá cột mốc. Hệ thống cập nhật các nội dung mới vào cơ sở dữ liệu và đồng bộ hiển thị sang giao diện theo dõi tiến độ của học viên, giúp kế hoạch tập luyện luôn sát với thể trạng thực tế.

- **Mã chức năng:** UC-48.7
- **Tên chức năng:** Update Plan Milestone Review
- **Phân hệ:** Quản lý học viên & Huấn luyện viên (Trainer - Customer Management)
- **Tác nhân chính (Actor):** Huấn luyện viên (Trainer)
- **Mức độ phức tạp:** Đơn giản (Simple) - Iteration 3
- **Sinh viên phụ trách:** Đào Văn Hà Phương (CE181438)

---

### 2. Screen Layout
Giao diện cập nhật nhận xét cột mốc được tích hợp trực tiếp trên cửa sổ modal đánh giá của học viên (`ConductMilestoneReviewModal`), phân chia theo 2 Tab độc lập tránh xung đột bố cục:

```
+---------------------------------------------------------------------------------+
| Update Milestone Review (23h edit window left)                                 X |
| Client: Công Minh · Plan: AI Giáo Án Tăng Cơ & Phì Đại 4 Tuần                   |
+---------------------------------------------------------------------------------+
| [ 📝 Review Form ]   [ 🕒 Past Reviews (1) ]                                    |
+---------------------------------------------------------------------------------+
| Review Title *                                                                  |
| [ Milestone Review: Progress Check-in #4 (2026-11-09) - Công Minh             ] |
|                                                                                 |
| Clinical Feedback & Technical Evaluation *                           (Required) |
| +-----------------------------------------------------------------------------+ |
| | Kỹ thuật Squat đã cải thiện biên độ độ sâu, giữ lưng thẳng rất tốt.         | |
| | Đề xuất bổ sung bài tập bổ trợ bắp chuối và cơ bụng vào cuối buổi...       | |
| +-----------------------------------------------------------------------------+ |
|                                                                                 |
| Next Phase Objectives & Adjustments                                  (Optional) |
| +-----------------------------------------------------------------------------+ |
| | Tăng mức tạ Squat thêm 5kg trong 2 tuần tới, tập trung kỹ thuật RPE 8.5...  | |
| +-----------------------------------------------------------------------------+ |
|                                                                                 |
|                                                        [ Cancel ] [ Update Review ] |
+---------------------------------------------------------------------------------+
```

Khi chuyển sang Tab **`Past Reviews`**:
```
+---------------------------------------------------------------------------------+
| Conduct Milestone Review                                                      X |
| Client: Công Minh · Plan: AI Giáo Án Tăng Cơ & Phì Đại 4 Tuần                   |
+---------------------------------------------------------------------------------+
| [ 📝 Review Form ]   [ 🕒 Past Reviews (1) ]                     [+ New Review] |
+---------------------------------------------------------------------------------+
| MILESTONE REVIEWS HISTORY (1)                                                   |
| +-----------------------------------------------------------------------------+ |
| | Milestone Review: Progress Check-in #4 - Công Minh                   [Edit] | |
| | Date: 2026-11-09                                                            | |
| | +-------------------------------------------------------------------------+ | |
| | | Kỹ thuật Squat cải thiện rất tốt, lưng thẳng và giữ brace chuẩn...      | | |
| | +-------------------------------------------------------------------------+ | |
| | Next Goals: Tăng mức tạ Squat thêm 5kg...                                  | |
| +-----------------------------------------------------------------------------+ |
+---------------------------------------------------------------------------------+
```

---

### 3. Function Details

#### A. Input Parameters
- **Endpoint:** `PUT /api/trainers/me/customers/:customerId/milestones/:reviewId`
- **Path Variables:**
  - `customerId`: UUID của học viên.
  - `reviewId`: UUID của bản ghi đánh giá cột mốc cần cập nhật.
- **Request Body (UpdatePlanMilestoneReviewDto):**
  - `milestoneTitle`: Chuỗi ký tự, độ dài 1–150 ký tự (Tùy chọn khi cập nhật).
  - `trainerNotes`: Chuỗi ký tự nhận xét chuyên môn (Tùy chọn khi cập nhật).
  - `nextPhaseGoals`: Chuỗi ký tự mục tiêu giai đoạn tới (Tùy chọn khi cập nhật).
  - `achievementScore`: Điểm số đánh giá mục tiêu 0–100% (Tùy chọn).
  - `status`: Trạng thái cột mốc (`ACHIEVED`, `IN_PROGRESS`, `NEEDS_ADJUSTMENT`).

#### B. Validation Rules (Tuân thủ BR-051)
- Áp dụng **BR-051 (Plan Milestone Review Policy)**: Mỗi cột mốc chỉ được đánh giá 1 lần duy nhất và chỉ được chỉnh sửa trong vòng 24 giờ.
- `reviewId` và `customerId` phải là chuỗi định dạng UUID hợp lệ.
- Huấn luyện viên thực hiện phải là người trực tiếp phụ trách và tạo lập bản ghi đánh giá cột mốc này (`review.trainerId === trainer.id`).
- **Quy tắc thời hạn chỉnh sửa (24-Hour Edit Window):** Bản ghi đánh giá cột mốc chỉ được phép chỉnh sửa trong vòng **24 giờ** kể từ thời điểm tạo lập ban đầu (`Date.now() - review.createdAt <= 24h`). Quá 24 giờ, hệ thống tự động khóa bản ghi và từ chối cập nhật (`400 Bad Request`).
- **Quy tắc tính duy nhất (Single Milestone Review):** Mỗi cột mốc kiểm tra thể trạng (InBody check-in / milestone phase) chỉ được phép tạo đánh giá 1 lần duy nhất. Các điều chỉnh sau đó bắt buộc thực hiện qua chức năng cập nhật (trong hạn 24 giờ).
- Tiêu đề cột mốc không được vượt quá 150 ký tự.
- Điểm đánh giá nếu có phải thuộc khoảng từ 0 đến 100.
- Trạng thái nếu có phải thuộc danh sách hợp lệ: `ACHIEVED`, `IN_PROGRESS`, `NEEDS_ADJUSTMENT`.

#### C. Output Details
- **Mã phản hồi HTTP:** `200 OK`
- **Dữ liệu trả về (JSON):**
```json
{
  "statusCode": 200,
  "message": "Plan milestone review updated successfully.",
  "data": {
    "reviewId": "7a156209-a690-4e35-828a-6da669a25041",
    "planId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "planName": "AI Giáo Án Tăng Cơ & Phì Đại 4 Tuần",
    "customerId": "8bce7de9-c2ac-4540-b104-6deb4289762d",
    "customerName": "Công Minh",
    "milestoneTitle": "Milestone Review: Progress Check-in (Updated)",
    "milestonePhase": "Progress Check-in #4",
    "achievementScore": 90,
    "status": "ACHIEVED",
    "trainerNotes": "Kỹ thuật cải thiện đáng kể, đề xuất tăng tải tạ bài Squat...",
    "nextPhaseGoals": "Duy trì lịch tập 3 buổi/tuần, tăng mức calo nạp 150 kcal...",
    "updatedAt": "2026-11-11T09:30:00.000Z"
  }
}
```
