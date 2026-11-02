# 3.48.10 Function: Cập Nhật Ca Tập Đã Lên Lịch (UC-48.10: Update Scheduled Workout Session)

## 3.48.10.1 Function Description
- **Interface:** Web Management Portal Interface (Phân hệ Huấn luyện viên - Trainer Portal).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu điều chỉnh nội dung buổi tập đã lên lịch của học viên (`sessionId`) từ Huấn luyện viên (`Role.TRAINER`).
  - Hỗ trợ Huấn luyện viên thay đổi giáo án mẫu hoặc tự soạn lại các bài tập riêng lẻ cho ca tập (thay đổi bài tập, hiệp, số reps, mức tạ, thời gian nghỉ và ghi chú dặn dò).
  - Không bị giới hạn quy tắc 12 tiếng nhằm tạo sự linh hoạt tối đa cho HLV khi cần điều chỉnh bài tập thực tế tại phòng gym (ví dụ: học viên gặp chấn thương nhẹ, máy tập bị bận, cần hạ tạ hoặc đổi sang bài tập thay thế).
  - Kiểm tra và đảm bảo không cho phép chỉnh sửa ca tập đã hoàn thành (`COMPLETED`) tuân thủ nghiêm ngặt theo quy tắc **BR-107**.
  - Kiểm tra quyền sở hữu ca tập: HLV chỉ được phép chỉnh sửa ca dạy của chính mình (`sess.trn_id === trainerId`).
  - Cập nhật thông tin ca tập vào cơ sở dữ liệu (`workout_sessions` và `workout_plan_details`) và phản hồi kết quả trực quan về giao diện Bàn cờ lịch.

---

## 3.48.10.2 Screen Layout

*Figure 48.10: Modal Cập Nhật Ca Tập Đã Lên Lịch*

Giao diện là một hộp thoại (Modal popup) hiển thị khi Huấn luyện viên nhấn vào menu tùy chọn hoặc biểu tượng chỉnh sửa trên thẻ ca tập thuộc Bàn cờ lịch:

- **[Header Modal]:** Hiển thị tiêu đề "Cập nhật ca tập", thông tin ngày tập, khung giờ slot và tên học viên.
- **[Lựa chọn giáo án / Soạn bài tập]:**
  - Chuyển đổi nhanh giữa việc gán một giáo án mẫu khác từ kho giáo án hoặc tự chỉnh sửa danh sách bài tập của ca này.
  - Mỗi bài tập cho phép tinh chỉnh số hiệp (sets), số lần lặp (reps), mức tạ (weight kg) và thời gian nghỉ (rest seconds).
- **[Ghi chú dặn dò (Textarea)]:** Ô nhập liệu cho phép HLV ghi chú bổ sung, dặn dò học viên trước hoặc sau khi tập.
- **[Nút Đóng / Hủy bỏ (Secondary Button)]:** Đóng hộp thoại và giữ nguyên ca tập hiện tại.
- **[Nút Lưu thay đổi (Primary Button)]:** Gửi yêu cầu cập nhật lên hệ thống (`PUT /api/workout-plans/sessions/:sessionId`).

---

## 3.48.10.3 Function Details

### Input Data
| Data Name | Description |
| :--- | :--- |
| `sessionId` | Mã UUID của ca tập cần cập nhật (truyền qua Path Parameter) |
| `planId` | Mã UUID giáo án mẫu muốn đổi sang (tùy chọn) |
| `workoutTitle` | Tên tiêu đề buổi tập nếu tự soạn riêng (tùy chọn) |
| `customExercises` | Mảng danh sách bài tập tự chọn (`exerciseId`, `sets`, `reps`, `weightKg`, `restSeconds`) |
| `sessionNotes` | Ghi chú dặn dò cập nhật cho ca tập (tùy chọn) |

### Validation Rules
- **Quyền hạn tác tử:** Chỉ Huấn luyện viên phụ trách ca dạy (`Role.TRAINER` và `sess.trn_id === trainerId`) mới có quyền chỉnh sửa.
- **Tồn tại ca tập:** Ca tập phải tồn tại trong cơ sở dữ liệu bảng `workout_sessions`.
- **Ràng buộc hoàn thành (BR-107):** Nghiêm cấm chỉnh sửa ca tập đã hoàn thành (`status === COMPLETED`).
- **Tính toàn vẹn bài tập:** Mọi `exerciseId` trong `customExercises` phải tồn tại trong danh mục bài tập của hệ thống.

### Output Data
| Data Name | Description |
| :--- | :--- |
| `statusCode` | `200 OK` |
| `message` | "Cập nhật nội dung ca tập thành công!" |
| `sessionId` | Mã UUID ca tập vừa cập nhật |
| `planId` | Mã giáo án liên kết |
| `planName` | Tên giáo án hoặc buổi tập hiển thị |
| `sessionNotes` | Ghi chú ca tập đã cập nhật |
| `exercisesCount` | Tổng số lượng bài tập kỹ thuật có trong ca |
