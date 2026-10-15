# 3.45.3 Function: Create Custom Exercises

## 3.45.3.1 Function Description
- **Primary Actor:** Trainer
- **Interface:** Trainer Web Portal Interface (`/trainer/exercises/create`)
- **Data Processing Overview:**
  - Tiếp nhận và xác thực phiên làm việc qua JWT Bearer Token trong Authorization header của yêu cầu, kiểm tra quyền hạn của vai trò Huấn luyện viên (`TRAINER`) thông qua `JwtAuthGuard` và `RolesGuard`.
  - Tùy chọn tải lên tệp video thị phạm bài tập từ Huấn luyện viên thông qua endpoint `POST /api/exercises/upload-video` (hỗ trợ multipart form-data hoặc Base64 Data URI).
  - Kiểm tra tính hợp lệ của tệp video: định dạng tệp (`MP4`, `WEBM`, `MOV`), giới hạn dung lượng tối đa 50MB. Hệ thống đẩy tệp lên CDN Cloudinary vào thư mục `omnigym/exercises/videos` và trả về đường dẫn an toàn HTTPS (`videoUrl`).
  - Tiếp nhận dữ liệu bài tập tùy chỉnh mới từ Huấn luyện viên qua endpoint `POST /api/exercises/custom` với payload `CreateExerciseDto`: Tên bài tập (`name`), Nhóm cơ tác động chính (`muscle_group`), Dụng cụ tập luyện (`equipment`), Mức độ vận động (`level`), Hướng dẫn kỹ thuật và các bước thực hiện (`instruction`), Đường dẫn video thị phạm (`videoUrl`).
  - Kiểm tra tính hợp lệ của dữ liệu đầu vào (ValidationPipe & Client-side validation): Tên bài tập (3 - 100 ký tự, bắt buộc), Nhóm cơ tác động (tối đa 50 ký tự, bắt buộc), Hướng dẫn kỹ thuật (bắt buộc). Tự động cắt khoảng trắng thừa hai đầu (`trim`).
  - Kiểm tra tính duy nhất trong danh mục cá nhân (Duplicate Custom Exercise Check): Truy vấn bảng `exercises` kiểm tra xem Huấn luyện viên hiện tại đã sở hữu bài tập tùy chỉnh nào có tên tương tự hay chưa (`name = trimmedName` không phân biệt hoa thường, `acc_id = trainerAccountId`, `isCustom = true`). Nếu trùng lặp, từ chối tạo mới và ném ngoại lệ `ConflictException` (HTTP 409).
  - Tự động gán quyền sở hữu và phạm vi bài tập: Thiết lập cố định `isCustom = true` và gán `acc_id` bằng ID tài khoản của Huấn luyện viên trích xuất từ JWT token (`@CurrentUser('sub')`).
  - Lưu bản ghi bài tập tùy chỉnh mới vào bảng `exercises` trong cơ sở dữ liệu qua Prisma.
  - Phản hồi dữ liệu bài tập vừa tạo với mã trạng thái `201 Created` và thông báo toast thành công trên giao diện, hỗ trợ Trainer đưa bài tập vào giáo án huấn luyện học viên.

---

## 3.45.3.2 Screen Layout

*Figure 45.3: Màn hình Tạo Bài Tập Tùy Chỉnh dành cho Huấn Luyện Viên (Trainer Custom Exercise Create Page)*

Giao diện tạo bài tập tùy chỉnh nằm trong phân hệ Huấn luyện viên (`/trainer/exercises/create`), với bố cục 2 cột (Cột thông tin bài tập chính chiếm 2/3 và Cột video minh họa/hành động chiếm 1/3):

- **Thanh tiêu đề trang:** Hiển thị liên kết phân cấp "Bài tập" (`/trainer/exercises`) và tiêu đề "Tạo bài tập tùy chỉnh".
- **Ô nhập Tên bài tập:** Ô nhập liệu dạng văn bản (text input) bắt buộc nhập, có placeholder mẫu (ví dụ: "VD: Hip thrust với ghế"), cảnh báo viền đỏ nếu để trống hoặc dưới 3 ký tự.
- **Ô nhập Nhóm cơ chính:** Ô nhập liệu dạng văn bản cho nhóm cơ tác động (ví dụ: "VD: Mông, đùi sau", "Ngực", "Lưng / Xô", "Chân / Đùi").
- **Ô nhập Dụng cụ:** Ô nhập liệu dạng văn bản cho thiết bị hỗ trợ (ví dụ: "VD: Tạ đòn, ghế băng", "Tạ đơn", "Dây cáp", "Trọng lượng cơ thể").
- **Hộp chọn Mức độ:** Dropdown lựa chọn cấp độ vận động phù hợp ("Cơ bản", "Trung bình", "Nâng cao").
- **Ô nhập Các bước thực hiện:** Textarea nhiều dòng bắt buộc nhập, có ghi chú "Mỗi dòng là một bước." để Trainer tuần tự hướng dẫn kỹ thuật động tác.
- **Ô nhập Lưu ý an toàn:** Textarea nhập lưu ý phòng tránh chấn thương (ví dụ: "Giữ lưng thẳng, không vung tạ...").
- **Ô nhập Đường dẫn video minh họa:** Ô nhập liệu dạng văn bản cho phép dán link video HTTPS hoặc kết hợp tải video thị phạm lên máy chủ đám mây.
- **Dòng ghi chú phạm vi hiển thị:** Dòng chú thích ghi rõ "Bài tập tuỳ chỉnh chỉ hiển thị cho học viên của bạn." nhằm giải thích quyền riêng tư của bài tập.
- **Nút "Lưu bài tập":** Nút bấm chính (primary button) kích hoạt gửi form lưu bài tập tùy chỉnh lên hệ thống.
- **Nút "Hủy":** Nút phụ (outline button) điều hướng quay trở lại danh sách bài tập `/trainer/exercises`.

---

## 3.45.3.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `name` | String | Có | Tên bài tập tùy chỉnh (3 - 100 ký tự) |
| `muscle_group` | String | Có | Nhóm cơ tác động chính của bài tập (tối đa 50 ký tự) |
| `equipment` | String | Không | Thiết bị hoặc dụng cụ tập luyện cần thiết (tối đa 50 ký tự) |
| `level` | String | Không | Mức độ vận động (Mặc định: "Mới bắt đầu", tối đa 50 ký tự) |
| `instruction` | String | Có | Hướng dẫn kỹ thuật, các bước thực hiện và lưu ý an toàn |
| `videoUrl` | String | Không | Đường dẫn HTTPS video thị phạm minh họa (tối đa 255 ký tự) |
| `file` / `video` | File / String | Không | Tệp video thị phạm tải lên Cloudinary (tối đa 50MB) |

### Validation Rules

- **Xác thực phiên đăng nhập:** Người dùng bắt buộc phải mang JWT Access Token hợp lệ của tài khoản có vai trò `TRAINER` đang hoạt động (`ACTIVE`, `APPROVED`).
- **Tên bài tập (`name`):** Bắt buộc nhập, độ dài tối thiểu 3 ký tự, tối đa 100 ký tự. Hệ thống tự động loại bỏ khoảng trắng thừa đầu cuối.
- **Nhóm cơ tác động (`muscle_group`):** Bắt buộc nhập, chuỗi ký tự tối đa 50 ký tự.
- **Dụng cụ tập luyện (`equipment`):** Tùy chọn, tối đa 50 ký tự.
- **Mức độ vận động (`level`):** Tùy chọn, tối đa 50 ký tự.
- **Hướng dẫn kỹ thuật (`instruction`):** Bắt buộc nhập, mô tả chi tiết phương pháp vận động.
- **Đường dẫn video (`videoUrl`):** Tùy chọn, độ dài tối đa 255 ký tự, phải là đường dẫn URL hợp lệ.
- **Dung lượng video tải lên:** Nếu tải tệp video trực tiếp, tệp phải thuộc định dạng MP4, WEBM, MOV với dung lượng không quá 50MB.
- **Ràng buộc tên duy nhất của Huấn luyện viên (Personal Duplicate Check):** Tên bài tập không được trùng với bất kỳ bài tập tùy chỉnh nào trước đó của chính Huấn luyện viên đó (`name` so sánh case-insensitive, `acc_id = trainerId`, `isCustom = true`).
- **Cờ phân định bài tập:** Thuộc tính `isCustom` luôn tự động thiết lập là `true`.
- **Liên kết tài khoản:** Thuộc tính `acc_id` tự động liên kết với mã tài khoản của Huấn luyện viên gửi yêu cầu.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | String (UUID) | Mã định danh duy nhất của bài tập tùy chỉnh vừa tạo |
| `name` | String | Tên bài tập tùy chỉnh đã lưu |
| `muscle_group` | String | Nhóm cơ tác động chính |
| `equipment` | String / Null | Dụng cụ / thiết bị tập luyện |
| `level` | String | Mức độ vận động |
| `instruction` | String | Hướng dẫn kỹ thuật và các bước thực hiện |
| `videoUrl` | String / Null | Đường dẫn video thị phạm |
| `isCustom` | Boolean | Luôn mang giá trị `true` |
| `acc_id` | String (UUID) | Mã tài khoản Huấn luyện viên sở hữu bài tập |
