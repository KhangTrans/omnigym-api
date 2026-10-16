# 3.48.3 Function: Đề Xuất Giáo Án Thông Minh Bằng AI (Suggested Plan by AI)

## 3.48.3.1 Function Description
- **Interface:** Web Portal Interface (Khu vực Huấn luyện viên - Trainer Portal)
- **Data Processing Overview:**
  - Tiếp nhận và kiểm tra tính hợp lệ của tham số yêu cầu rèn luyện: mục tiêu (`goal`), thời lượng số tuần (`durationWeeks`), tần suất buổi tập (`daysPerWeek`), nhóm cơ ưu tiên (`focusMuscleGroup`), và ghi chú bổ sung (`customNotes`).
  - Kiểm tra thẩm quyền truy cập: Huấn luyện viên hợp lệ được gán phân công hoặc có quyền quản lý.
  - Truy xuất hồ sơ sinh trắc học InBody gần nhất của học viên: cân nặng, chiều cao, chỉ số BMI, tỷ lệ mỡ cơ thể, và tiền sử chấn thương xương khớp/bệnh lý.
  - Xử lý logic an toàn chấn thương (Injury & Safety Guard): phát hiện các chấn thương nhạy cảm (khớp gối, cột sống, vai) để đưa ra các hạn chế vận động tương ứng.
  - Ánh xạ kho bài tập tiêu chuẩn OmniGym và cấu trúc Prompt kỹ thuật gửi tới Google Gemini AI (`gemini-3.5-flash-lite`).
  - Nhận và phân tích cú pháp kết quả JSON từ Gemini AI, kèm cơ chế dự phòng tự động chuyển sang Sports Science Heuristic Engine nội bộ khi gặp sự cố mạng hoặc API timeout.
  - Lưu và kích hoạt giáo án: Thực thi database transaction lưu vào bảng `workout_plans` và `workout_plan_details`, tự động lưu trữ giáo án cũ và kích hoạt giáo án mới.

---

## 3.48.3.2 Screen Layout

*Figure 48.3: Giao diện Trợ lý AI Đề xuất Giáo án (AI Copilot Workout Planner)*

*(Mô tả bố cục tổng quan: Giao diện gồm 2 cột chính. Cột bên trái (4 phần) là bảng thiết lập tham số mục tiêu và nút bấm kích hoạt AI. Cột bên phải (8 phần) hiển thị kết quả phân tích chuyên sâu của AI gồm thẻ Thể trạng InBody, Calo tiêu hao, Cảnh báo chấn thương, Lời khuyên dinh dưỡng & phục hồi, cùng bảng lịch tập chi tiết phân bổ theo từng ngày trong tuần).*

- **Mục tiêu rèn luyện (Select Dropdown):** Chọn mục tiêu chính: Giảm Mỡ & Săn Chắc (`FAT_LOSS`), Tăng Cơ & Phì Đại (`MUSCLE_GAIN`), Tăng Sức Mạnh Cực Đại (`STRENGTH`), Thể Lực Toàn Diện (`GENERAL_FITNESS`).
- **Thời lượng lộ trình (Select Dropdown):** Lựa chọn thời gian lộ trình: 4 tuần, 8 tuần hoặc 12 tuần.
- **Tần suất buổi tập (Select Dropdown):** Lựa chọn số buổi tập trong tuần: 3, 4, 5 hoặc 6 buổi/tuần.
- **Vùng cơ ưu tiên (Input Text):** Ô nhập nhóm cơ học viên muốn tập trung phát triển (vd: Ngực, Lưng, Chân, Thân trên).
- **Ghi chú riêng từ HLV (Textarea):** Ô ghi chú chuyên môn từ HLV (vd: Học viên từng đau gối khi squat, thích tập tạ đơn hơn máy...).
- **Nút "AI Phân Tích & Sinh Giáo Án" (Button chính):** Kích hoạt gọi Google Gemini AI phân tích hồ sơ và tạo lộ trình rèn luyện tối ưu.
- **Thẻ Phân Tích Thể Trạng & Calo (Card):** Hiển thị trực quan tuổi, chiều cao, cân nặng, chỉ số BMI, % mỡ và lượng calo tiêu hao ước tính (kcal/buổi).
- **Thẻ Cảnh Báo An Toàn Chấn Thương (Alert Card):** Nổi bật các lưu ý chấn thương được AI phát hiện từ hồ sơ học viên.
- **Khung Lịch Tập Theo Ngày (Tabs & Data Table):** Cho phép HLV chuyển đổi linh hoạt giữa các buổi tập trong tuần. Bảng chi tiết gồm các cột: Tên bài tập, Nhóm cơ, Số hiệp (Sets), Số lần (Reps), Mức tạ đề xuất (kg), Thời gian nghỉ (s), và Ghi chú kỹ thuật.
- **Nút "Lưu Bản Nháp (Draft)" (Button phụ):** Lưu giáo án vào hệ thống ở trạng thái nháp để chỉnh sửa sau.
- **Nút "Kích Hoạt Giáo Án Cho Học Viên" (Button hành động chính):** Lưu và kích hoạt ngay giáo án cho học viên tập luyện.
- **Nút "Tạo lại với AI" (Button phụ):** Cho phép gọi AI sinh lại phương án giáo án mới.

---

## 3.48.3.3 Function Details

### Input Data
| Data Name | Type | Description |
| :--- | :--- | :--- |
| `customerId` | String (UUID) | Mã định danh học viên trong hệ thống (Path parameter) |
| `goal` | Enum | Mục tiêu tập luyện: `FAT_LOSS`, `MUSCLE_GAIN`, `STRENGTH`, `GENERAL_FITNESS` |
| `durationWeeks` | Number | Thời lượng lộ trình (mặc định: 4 tuần) |
| `daysPerWeek` | Number | Tần suất buổi tập trong tuần (mặc định: 4 buổi/tuần) |
| `focusMuscleGroup` | String | Vùng cơ ưu tiên phát triển (tùy chọn) |
| `customNotes` | String | Ghi chú và lưu ý riêng của HLV (tùy chọn) |
| `activateImmediately`| Boolean | Cờ xác định kích hoạt ngay (`true`) hay lưu bản nháp (`false`) |

### Validation Rules
- **Rule 1 (Bắt buộc):** `customerId` phải là chuỗi UUID chuẩn phiên bản 4.
- **Rule 2 (Phạm vi thời lượng):** `durationWeeks` phải thuộc các giá trị cho phép (1 đến 24 tuần, tối ưu từ 4 đến 12 tuần).
- **Rule 3 (Phạm vi tần suất):** `daysPerWeek` bắt buộc từ 2 đến 6 buổi/tuần để đảm bảo nguyên lý hồi phục cơ bắp.
- **Rule 4 (Phân quyền):** Chỉ người dùng mang vai trò `TRAINER` đã duyệt, `MANAGER`, hoặc `SYSTEM_ADMIN` mới được phép thao tác.
- **Rule 5 (Tính hợp lệ của học viên):** Học viên bắt buộc phải tồn tại trong cơ sở dữ liệu và đang có hợp đồng huấn luyện viên cá nhân hợp lệ.

### Output Data
| Data Name | Type | Description |
| :--- | :--- | :--- |
| `success` | Boolean | Trạng thái thực thi thành công (`true`/`false`) |
| `message` | String | Thông báo kết quả từ AI hoặc thông báo lưu giáo án |
| `customerSummary` | Object | Thông tin tóm tắt thể trạng (Họ tên, tuổi, BMI, cân nặng, chiều cao, ghi chú sức khỏe) |
| `aiInsights` | Object | Chiến lược rèn luyện, lượng calo đốt cháy ước tính, lời khuyên phục hồi và danh sách cảnh báo chấn thương |
| `suggestedPlan` | Object | Tên giáo án, mục tiêu, số tuần, số ngày, và lịch tập chi tiết từng bài (`schedule`) |
| `planId` | String (UUID) | Mã định danh giáo án được cấp sau khi lưu thành công vào Database |
| `status` | String | Trạng thái của giáo án trong Database: `ACTIVE` hoặc `DRAFT` |
