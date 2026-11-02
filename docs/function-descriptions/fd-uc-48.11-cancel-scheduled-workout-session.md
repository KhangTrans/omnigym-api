# 3.48.11 Function: Hủy Ca Tập Đã Lên Lịch (UC-48.11: Cancel Scheduled Workout Session)

## 3.48.11.1 Function Description
- **Interface:** Web Management Portal Interface (Phân hệ Huấn luyện viên - Trainer Portal).
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu hủy/xóa ca tập đã lên lịch của học viên (`sessionId`) từ Huấn luyện viên (`Role.TRAINER`).
  - Kiểm tra quyền sở hữu ca tập: HLV chỉ được phép xóa ca dạy của chính mình (`sess.trn_id === trainerId`).
  - Tuân thủ quy định **BR-107**: Chỉ được hủy ca tập ở trạng thái `SCHEDULED` hoặc `RESCHEDULED`, bảo toàn số buổi và quyền lợi của học viên. Tuyệt đối cấm xóa ca tập đã hoàn thành (`COMPLETED`).
  - Quy tắc thông báo trước tối thiểu 12 tiếng: HLV chỉ được phép hủy ca tập nếu thời gian bắt đầu còn cách thời điểm hiện tại từ 12 tiếng trở lên nhằm đảm bảo tính chuyên nghiệp và quyền lợi học viên.
  - Thực thi xóa an toàn trong transaction: Xóa nhật ký tập luyện (`workout_logs`) nếu có, xóa bản ghi ca tập (`workout_sessions`), đồng thời dọn dẹp các giáo án tự tạo cục bộ gắn riêng với ca này (`CUSTOM_SESSION`).
  - Giải phóng khung giờ slot trên Bàn cờ lịch để hiển thị lại trạng thái Rảnh cho cả HLV và học viên.

---

## 3.48.11.2 Screen Layout

*Figure 48.11: Hộp Thoại Xác Nhận Hủy Buổi Tập*

Giao diện là hộp thoại cảnh báo (Confirmation Dialog) hiển thị khi Huấn luyện viên nhấn vào nút Xóa (biểu tượng thùng rác) trên menu thẻ ca tập:

- **[Header Cảnh Báo]:** Icon cảnh báo đỏ kèm tiêu đề "Xác nhận xóa buổi tập".
- **[Nội Dung Cảnh Báo]:** Thông báo rõ ràng về việc buổi tập sẽ bị xóa khỏi lịch học viên, các bài tập đã chuẩn bị sẽ được hủy bỏ và slot này sẽ được giải phóng.
- **[Nút Hủy Bỏ (Secondary Button)]:** Giữ nguyên buổi tập và đóng hộp thoại.
- **[Nút Đồng Ý Xóa (Destructive Button)]:** Gửi yêu cầu xóa ca tập lên hệ thống (`DELETE /api/workout-plans/sessions/:sessionId`).

---

## 3.48.11.3 Function Details

### Input Data
| Data Name | Description |
| :--- | :--- |
| `sessionId` | Mã UUID của ca tập cần hủy/xóa (truyền qua Path Parameter) |

### Validation Rules
- **Quyền hạn tác tử:** Chỉ Huấn luyện viên phụ trách ca dạy (`Role.TRAINER` và `sess.trn_id === trainerId`) mới có quyền xóa.
- **Tồn tại ca tập:** Ca tập phải tồn tại trong cơ sở dữ liệu bảng `workout_sessions`.
- **Ràng buộc hoàn thành (BR-107):** Nghiêm cấm xóa ca tập đã hoàn thành (`status === COMPLETED`).
- **Quy tắc 12 tiếng:** Thời gian bắt đầu ca tập (`startTime`) phải cách hiện tại tối thiểu 12 tiếng. Nếu dưới 12 tiếng, hệ thống ném lỗi `400 Bad Request`.

### Output Data
| Data Name | Description |
| :--- | :--- |
| `statusCode` | `200 OK` |
| `message` | "Đã xóa buổi tập khỏi lịch học viên thành công." |
