# 3.45.6 Function: Create Exercises

## 3.45.6.1 Function Description
- **Primary Actor:** Manager
- **Interface:** Management Dashboard Interface (`/admin/exercises/create`)
- **Data Processing Overview:**
  - Tiếp nhận và xác thực JWT Bearer Token trong Authorization header của yêu cầu từ người dùng, kiểm tra quyền hạn của vai trò Quản lý (`MANAGER` hoặc `SYSTEM_ADMIN`) thông qua `JwtAuthGuard` và `RolesGuard`.
  - Tiếp nhận tệp video thị phạm bài tập từ Quản lý thông qua endpoint `/api/exercises/upload-video` (hỗ trợ multipart form-data hoặc Base64 Data URI).
  - Kiểm tra tính hợp lệ của tệp video: định dạng cho phép (`MP4`, `WEBM`, `MOV`), giới hạn dung lượng tối đa 50MB (50 * 1024 * 1024 bytes). Tạo chữ ký số HMAC-SHA1 bảo mật và đẩy tệp lên CDN Cloudinary vào thư mục `omnigym/exercises/videos`, nhận về đường dẫn an toàn HTTPS (`secure_url`).
  - Tiếp nhận dữ liệu bài tập chuẩn mới qua payload `CreateExerciseDto`: Tên bài tập (`name`), Nhóm cơ tác động chính (`muscle_group`), Thiết bị / dụng cụ tập luyện (`equipment`), Mức độ vận động (`level`), Đường dẫn video thị phạm (`videoUrl`), và Hướng dẫn kỹ thuật chuẩn (`instruction`).
  - Kiểm tra tính hợp lệ của dữ liệu đầu vào (ValidationPipe & Client-side validation): Tên bài tập không được để trống (3 - 100 ký tự), nhóm cơ chính không được để trống (tối đa 50 ký tự), hướng dẫn kỹ thuật chuẩn không được để trống. Tự động cắt bỏ khoảng trắng thừa đầu cuối (`trim`).
  - Kiểm tra quy tắc nghiệp vụ về tính duy nhất của bài tập (Duplicate Exercise Name Check): Truy vấn bảng `exercises` kiểm tra tên bài tập đã tồn tại hay chưa theo cơ chế không phân biệt hoa thường (`mode: 'insensitive'`). Nếu tên bài tập đã tồn tại, từ chối tạo mới và ném ngoại lệ `ConflictException` (HTTP 409) với thông báo thân thiện.
  - Gán quyền hạn và cờ phạm vi bài tập: Tự động thiết lập `isCustom = false` (bài tập chuẩn chung toàn hệ thống) và gán `acc_id` bằng ID tài khoản của Quản lý đang thực hiện thao tác trích xuất từ JWT token (`@CurrentUser('sub')`).
  - Thực thi lưu bài tập mới vào cơ sở dữ liệu bảng `exercises` qua Prisma Client.
  - Phản hồi dữ liệu bài tập mới tạo với mã trạng thái `201 Created` và thông báo toast thành công trên giao diện, tự động chuyển hướng về trang danh mục bài tập.

---

## 3.45.6.2 Screen Layout

*Figure 45.6: Màn hình Khai Báo Bài Tập Chuẩn Mới dành cho Quản Lý (Admin Exercise Create Page)*

Giao diện chuyên biệt nằm trong phân hệ quản trị OmniGym (`/admin/exercises/create`), được tối ưu cho Quản lý (Manager) khai báo các bài tập chuẩn mẫu của phòng gym với bố cục 2 cột (Cột thông tin kỹ thuật chính 2/3 và Cột đa phương tiện/hành động 1/3):

- **Thanh tiêu đề trang (Header Navigation):** Bao gồm nút biểu tượng "Quay lại" (`ArrowLeft`) điều hướng về danh sách bài tập, tiêu đề "Khai Báo Bài Tập Chuẩn Mới" nổi bật kèm biểu tượng, mô tả chức năng, và liên kết "Hủy bỏ".
- **Ô nhập Tên bài tập:** Ô nhập liệu dạng văn bản (text input) bắt buộc, có đếm số lượng ký tự trực tiếp (`0/100`), cảnh báo viền đỏ và thông điệp lỗi tự nhiên nếu để trống, dưới 3 ký tự hoặc khi server báo trùng tên.
- **Hộp chọn Nhóm cơ chính:** Dropdown/Select bắt buộc chọn nhóm cơ tác động chủ đạo (Ngực, Lưng / Xô, Chân / Đùi, Vai, Tay trước, Tay sau, Cơ bụng / Core, Cardio / Toàn thân).
- **Hộp chọn Dụng cụ / Thiết bị:** Dropdown/Select chọn thiết bị hỗ trợ (Tạ đơn, Tạ đòn, Máy khối, Máy cáp, Dây kháng lực, Trọng lượng cơ thể, Bóng tập, Không dụng cụ, hoặc Dụng cụ khác).
- **Ô nhập Dụng cụ khác:** Ô văn bản xuất hiện linh hoạt khi người dùng chọn "Dụng cụ khác..." để nhập thiết bị chuyên biệt.
- **Bộ nút chọn Mức độ vận động:** Nhóm 3 nút bấm trực quan (Mới bắt đầu, Trung bình, Nâng cao) để Quản lý gắn nhãn độ khó của bài tập.
- **Khu vực Kỹ thuật thực hiện chi tiết:**
  - *Ô nhập Các bước thực hiện:* Textarea nhiều dòng bắt buộc mô tả trình tự chuyển động từ vào thế chuẩn bị, pha hạ tạ đến pha đẩy tạ.
  - *Ô nhập Kỹ thuật nhịp thở:* Textarea nhập cách điều hòa hơi thở chuẩn (hít sâu, thở dứt khoát).
  - *Ô nhập Lỗi sai thường gặp:* Textarea ghi nhận các tư thế sai dễ dẫn đến chấn thương cần học viên và HLV lưu ý.
- **Khu vực Tải lên Video thị phạm (CDN Video Uploader):**
  - Khung kéo thả hoặc bấm nút "Chọn tệp video" từ thiết bị máy tính, chấp nhận `MP4`, `WEBM`, `MOV` tối đa 50MB.
  - *Thanh tiến trình tải lên (Progress Bar):* Hiển thị tỷ lệ phần trăm (0% - 100%) kèm spinner khi đang đẩy video lên máy chủ Cloudinary CDN.
  - *Trình phát video xem trước (Video Preview Player):* Khung phát video tích hợp sẵn các nút Play, Pause, âm lượng để Quản lý kiểm tra góc máy và kỹ thuật thị phạm ngay sau khi tải lên thành công.
  - *Nút gỡ bỏ video:* Nút icon chữ X ở góc trên video cho phép xóa video đã chọn để tải tệp khác thay thế.
  - *Ô nhập đường dẫn trực tiếp:* Cho phép dán trực tiếp đường link video CDN nếu đã có sẵn.
- **Hộp thông tin Bản quyền & Phạm vi:** Thông báo nhấn mạnh bài tập tạo ra mang cờ dùng chung toàn hệ thống, ngay lập tức hiển thị công khai cho toàn thể HLV và Hội viên.
- **Nút "Lưu Bài Tập Vào Kho Chung":** Nút bấm chính (primary button) kích hoạt gửi form lên hệ thống, tự động khóa nút và hiển thị spinner trạng thái loading trong khi gửi dữ liệu.
- **Nút "Quay lại danh sách bài tập":** Nút phụ giúp người dùng quay trở về trang `/admin/exercises` an toàn mà không lưu dữ liệu.

---

## 3.45.6.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `name` | Tên bài tập chuẩn cần khai báo (bắt buộc, 3 - 100 ký tự) |
| `muscle_group` | Nhóm cơ tác động chính của bài tập (bắt buộc, tối đa 50 ký tự) |
| `equipment` | Thiết bị hoặc dụng cụ tập luyện cần thiết (tùy chọn, tối đa 50 ký tự) |
| `level` | Mức độ vận động khuyến nghị: Mới bắt đầu, Trung bình, Nâng cao (tùy chọn) |
| `videoUrl` | Đường dẫn HTTPS video thị phạm trên Cloudinary CDN (tùy chọn, tối đa 255 ký tự) |
| `instruction` | Hướng dẫn kỹ thuật chuyển động chuẩn, nhịp thở và lưu ý lỗi sai an toàn (bắt buộc) |
| `video` / `file` | Tệp video thực tế tải lên từ thiết bị (Multipart file hoặc chuỗi Base64 Data URI) |

### Validation Rules

- **Quy tắc xác thực phiên đăng nhập:** Người dùng bắt buộc phải gửi kèm Access Token hợp lệ, tài khoản phải tồn tại, có trạng thái hoạt động `ACTIVE` và mang vai trò `MANAGER` hoặc `SYSTEM_ADMIN`.
- **Quy tắc Tên bài tập (`name`):** Bắt buộc nhập, độ dài tối thiểu 3 ký tự, tối đa 100 ký tự. Tự động cắt bỏ khoảng trắng thừa ở hai đầu chuỗi.
- **Quy tắc Nhóm cơ chính (`muscle_group`):** Bắt buộc nhập, tối đa 50 ký tự (thuộc các nhóm cơ thể hình tiêu chuẩn).
- **Quy tắc Thiết bị (`equipment`):** Tùy chọn nhập, tối đa 50 ký tự.
- **Quy tắc Video thị phạm (`video` / `file`):** Định dạng tệp video bắt buộc phải là MP4, WEBM, MOV hoặc QuickTime. Dung lượng tệp tối đa không vượt quá 50 MB (50 * 1024 * 1024 bytes).
- **Quy tắc Hướng dẫn kỹ thuật (`instruction`):** Bắt buộc nhập, mô tả chi tiết các bước thực hiện.
- **Quy tắc Tính duy nhất của tên bài tập (Duplicate Exercise Check):** Tên bài tập không được trùng lặp với bất kỳ bài tập nào đã có trong cơ sở dữ liệu `exercises.name` (kiểm tra không phân biệt hoa thường). Nếu trùng lặp, hệ thống trả về lỗi Conflict (HTTP 409).
- **Quy tắc Phân định bài tập chuẩn hệ thống:** Thuộc tính `isCustom` luôn được hệ thống gán cố định là `false` khi Quản lý tạo mới bài tập cho toàn hệ thống.
- **Quy tắc Liên kết Quản lý:** Trường `acc_id` lưu trữ khóa ngoại liên kết tới tài khoản Quản lý đang thực hiện yêu cầu.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất của bài tập vừa tạo (UUID) |
| `name` | Tên bài tập chuẩn đã lưu |
| `muscle_group` | Nhóm cơ tác động chính của bài tập |
| `equipment` | Thiết bị / dụng cụ tập luyện đã lưu |
| `videoUrl` | Đường dẫn HTTPS của video thị phạm trên Cloudinary CDN |
| `instruction` | Toàn văn hướng dẫn kỹ thuật chuẩn, nhịp thở và các lỗi sai cần tránh |
| `isCustom` | Cờ phân định bài tập chuẩn chung của hệ thống (giá trị `false`) |
| `acc_id` | Mã UUID tài khoản Quản lý khởi tạo bài tập |
| `accounts` | Thông tin tóm tắt của tài khoản Quản lý khởi tạo (email, họ tên, mã quản lý) |
