# 3.45.7 Function: Update Exercises

## 3.45.7.1 Function Description
- **Primary Actor:** Manager (Quản lý)
- **Interface:** Management Dashboard Interface (`/admin/exercises/[id]/edit`)
- **Data Processing Overview:**
  - Tiếp nhận và xác thực JWT Bearer Token trong Authorization header của yêu cầu từ người dùng, kiểm tra trạng thái hoạt động của tài khoản và thẩm quyền vai trò Quản lý (`MANAGER` hoặc `SYSTEM_ADMIN`) thông qua `JwtAuthGuard` và `RolesGuard`. Nếu chưa xác thực hoặc không đủ thẩm quyền, hệ thống chặn truy cập và ném mã lỗi HTTP 401 Unauthorized hoặc HTTP 403 Forbidden.
  - Nạp dữ liệu ban đầu cho form chỉnh sửa: Khi Quản lý truy cập trang `/admin/exercises/[id]/edit`, hệ thống gửi yêu cầu `GET /api/exercises/:id` để lấy toàn bộ thông tin chi tiết bài tập hiện tại từ cơ sở dữ liệu.
    - Nếu bài tập không tồn tại hoặc mã định danh `:id` không hợp lệ (ngoại lệ EX-01), hệ thống phản hồi `404 Not Found` kèm thông điệp thân thiện: *"Không tìm thấy thông tin bài tập cần cập nhật."*, giao diện hiển thị trạng thái rỗng và cung cấp nút điều hướng quay về kho bài tập.
    - Nếu bài tập tồn tại hợp lệ, nạp dữ liệu cũ vào các trường form: Tên bài tập (`name`), Nhóm cơ chính (`muscle_group`), Dụng cụ tập luyện (`equipment`), Mức độ vận động (`level`), Hướng dẫn kỹ thuật (`instruction`) đã được phân tích cấu trúc, và đường dẫn video thị phạm hiện tại (`videoUrl`).
  - Quản lý tệp video thị phạm (Tùy chọn tải mới qua CDN Cloudinary):
    - Cho phép Quản lý chọn tệp video mới từ thiết bị (`MP4`, `WEBM`, `MOV`, tối đa 50MB) để thay thế video cũ.
    - Gửi tệp video lên endpoint `/api/exercises/upload-video`, hệ thống tạo chữ ký bảo mật HMAC-SHA1 và tải video lên CDN Cloudinary, nhận về đường dẫn bảo mật HTTPS (`secure_url`).
    - Hỗ trợ xem trước video mới ngay trên giao diện, đồng thời cho phép người dùng tùy chọn "Xóa video hiện tại" hoặc "Khôi phục video ban đầu" nếu muốn hoàn tác thay đổi media.
  - Tiếp nhận payload cập nhật bài tập chuẩn qua `UpdateExerciseDto` trên route `PATCH /api/exercises/:id`:
    - `name` (tùy chọn, 3 - 100 ký tự).
    - `muscle_group` (tùy chọn, tối đa 50 ký tự).
    - `equipment` (tùy chọn, cho phép chuỗi hoặc null).
    - `level` (tùy chọn, mức độ khuyến nghị: Mới bắt đầu, Trung bình, Nâng cao).
    - `videoUrl` (tùy chọn, đường dẫn video thị phạm CDN hợp lệ).
    - `instruction` (tùy chọn, hướng dẫn kỹ thuật chuẩn, nhịp thở và lưu ý lỗi sai).
  - Kiểm tra tính hợp lệ của dữ liệu (ValidationPipe & Client-side validation): Tên bài tập không để trống (tối thiểu 3 ký tự, tối đa 100 ký tự), nhóm cơ chính không để trống, các bước thực hiện kỹ thuật không để trống. Tự động cắt bỏ khoảng trắng thừa ở hai đầu chuỗi (`trim`).
  - Kiểm tra trùng lặp tên bài tập trong kho chung (EX-03 Duplicate Exercise Name Check):
    - Nếu tên bài tập mới được gửi lên và có sự thay đổi so với tên hiện tại của bài tập: Hệ thống thực hiện truy vấn bảng `exercises` tìm bài tập khác (`id !== currentId`) có tên trùng khớp theo cơ chế không phân biệt hoa thường (`mode: 'insensitive'`).
    - Nếu phát hiện trùng lặp, hệ thống từ chối cập nhật và ném ngoại lệ `ConflictException` (HTTP 409): *"Tên bài tập đã tồn tại trong kho bài tập chung của hệ thống."*. Phía giao diện hiển thị cảnh báo viền đỏ tại trường tên và giữ nguyên dữ liệu trên form để Quản lý tiếp tục chỉnh sửa.
  - Thực thi cập nhật cơ sở dữ liệu trên bảng `exercises` qua Prisma Client: Ghi đè các trường có dữ liệu mới vào bản ghi bài tập tương ứng, bảo toàn nguyên vẹn cờ chuẩn hệ thống `isCustom = false`.
  - Phản hồi dữ liệu bài tập đã cập nhật kèm thông tin người khởi tạo, hiển thị thông báo toast thành công trên giao diện: *"Cập nhật bài tập thành công!"* và tự động điều hướng người dùng về trang chi tiết bài tập `/admin/exercises/[id]`. Toàn bộ Huấn luyện viên và Hội viên đang tham chiếu bài tập này trong hệ thống sẽ thấy ngay thông tin mới nhất.

---

## 3.45.7.2 Screen Layout

*Figure 45.7: Màn hình Chỉnh Sửa Bài Tập dành cho Quản Lý (Admin Exercise Edit Page)*

Giao diện chuyên biệt nằm trong phân hệ quản trị OmniGym (`/admin/exercises/[id]/edit`), được thiết kế để Quản lý (Manager) cập nhật thông tin chuẩn hóa của các bài tập trong kho chung với bố cục trực quan 2 cột (Cột thông tin kỹ thuật 2/3 và Cột đa phương tiện/hành động 1/3):

- **Thanh tiêu đề trang & Điều hướng (Header Navigation):**
  - *Đường dẫn Breadcrumb:* Kho bài tập > [Tên bài tập hiện tại] > Chỉnh sửa.
  - *Nút "Quay lại" (`ArrowLeft`):* Nút icon điều hướng nhanh về trang chi tiết bài tập `/admin/exercises/[id]`.
  - *Tiêu đề trang:* Hiển thị "Chỉnh Sửa Bài Tập: [Tên bài tập]" kèm biểu tượng ngọn lửa xanh lục nổi bật.
  - *Liên kết "Hủy / Quay lại":* Nút phụ cho phép hủy bỏ thao tác và quay về trang chi tiết an toàn.
- **Ô nhập Tên bài tập:** Ô nhập văn bản dạng text input, hiển thị số đếm ký tự trực tiếp (`x/100`), cảnh báo viền đỏ và thông điệp lỗi nếu để trống, dưới 3 ký tự hoặc khi bị trùng tên với bài tập khác trong kho.
- **Hộp chọn Nhóm cơ chính:** Dropdown/Select cho phép chọn lại nhóm cơ tác động chủ đạo (Ngực, Lưng, Bụng, Chân, Vai, Tay trước, Tay sau).
- **Hộp chọn Thiết bị / Dụng cụ tập luyện:** Dropdown/Select chọn thiết bị hỗ trợ (Tạ đơn, Tạ đòn, Máy khối, Dây cáp, Trọng lượng cơ thể, hoặc Khác).
- **Ô nhập Dụng cụ khác:** Xuất hiện linh hoạt khi người dùng chọn "Dụng cụ khác..." để nhập thiết bị chuyên biệt.
- **Bộ nút chọn Mức độ vận động khuyến nghị:** 3 nút bấm trực quan (Mới bắt đầu, Trung bình, Nâng cao) để Quản lý gắn nhãn độ khó của bài tập.
- **Khu vực Kỹ thuật thực hiện chi tiết:**
  - *Ô nhập Các bước thực hiện:* Textarea nhiều dòng bắt buộc mô tả trình tự chuyển động từ thế chuẩn bị, pha hạ tạ đến pha phát lực.
  - *Ô nhập Kỹ thuật nhịp thở:* Textarea nhập cách điều hòa hơi thở chuẩn (hít sâu bằng mũi, thở dứt khoát bằng miệng).
  - *Ô nhập Lỗi sai thường gặp & Cảnh báo an toàn:* Textarea ghi nhận các tư thế sai dễ dẫn đến chấn thương cần lưu ý.
- **Khu vực Quản lý Video thị phạm (CDN Video Manager):**
  - *Khung phát video xem trước (Video Player):* Hiển thị khung phát video hiện tại của bài tập với đầy đủ thanh điều khiển (Play, Pause, âm lượng, toàn màn hình). Nếu bài tập chưa có video, hiển thị khung đứt nét để chọn tệp tải lên.
  - *Nút "Thay đổi video":* Kích hoạt hộp thoại chọn file video mới từ máy tính (`.mp4`, `.webm`, `.mov`, tối đa 50MB).
  - *Nút "Xóa video hiện tại":* Cho phép gỡ bỏ video đang gắn với bài tập.
  - *Nút "Khôi phục video ban đầu":* Xuất hiện linh hoạt khi video đã bị thay đổi hoặc gỡ bỏ, cho phép Quản lý nhanh chóng hoàn tác về video gốc trước khi chỉnh sửa.
  - *Thanh tiến trình tải lên (Progress Bar 0% - 100%):* Hiển thị tỷ lệ phần trăm kèm spinner khi đang tải video mới lên máy chủ Cloudinary CDN.
  - *Ô dán đường dẫn trực tiếp:* Cho phép nhập hoặc dán đường dẫn video trực tiếp nếu đã có sẵn.
- **Hộp thông báo Đồng bộ tức thì:** Thông báo màu lam giải thích thông tin sau khi cập nhật sẽ ngay lập tức được áp dụng cho toàn bộ Huấn luyện viên và Hội viên đang tham chiếu bài tập này trong hệ thống.
- **Nút "Lưu Thay Đổi":** Nút bấm chính (primary button) màu xanh lục kích hoạt gửi yêu cầu cập nhật lên server, tự động khóa nút và hiển thị spinner trạng thái loading khi đang xử lý.
- **Nút "Hủy / Quay lại":** Nút phụ giúp người dùng quay trở về trang chi tiết bài tập `/admin/exercises/[id]` mà không lưu các thay đổi.

---

## 3.45.7.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh UUID của bài tập cần cập nhật (bắt buộc, truyền qua URL parameter) |
| `name` | Tên bài tập chuẩn cần chỉnh sửa (tùy chọn, 3 - 100 ký tự) |
| `muscle_group` | Nhóm cơ tác động chính của bài tập (tùy chọn, tối đa 50 ký tự) |
| `equipment` | Thiết bị / dụng cụ tập luyện cần thiết (tùy chọn, tối đa 50 ký tự, cho phép null) |
| `level` | Mức độ vận động khuyến nghị: Mới bắt đầu, Trung bình, Nâng cao (tùy chọn) |
| `videoUrl` | Đường dẫn HTTPS video thị phạm trên Cloudinary CDN (tùy chọn, tối đa 255 ký tự) |
| `instruction` | Hướng dẫn kỹ thuật chuyển động chuẩn, nhịp thở và lưu ý lỗi sai an toàn (tùy chọn) |
| `video` / `file` | Tệp video mới tải lên từ thiết bị (Multipart file hoặc chuỗi Base64 Data URI) |

### Validation Rules

- **Quy tắc xác thực phiên đăng nhập:** Người dùng bắt buộc phải gửi kèm Access Token JWT hợp lệ, tài khoản phải tồn tại, có trạng thái hoạt động `ACTIVE` và mang vai trò `MANAGER` hoặc `SYSTEM_ADMIN`.
- **Quy tắc định dạng mã bài tập (`id`):** Phải là chuỗi định danh đúng chuẩn UUID v4. Nếu sai định dạng hoặc không tìm thấy bài tập trong hệ thống, phản hồi ngoại lệ `NotFoundException` (HTTP 404): *"Không tìm thấy thông tin bài tập cần cập nhật."*.
- **Quy tắc Tên bài tập (`name`):** Nếu có gửi lên, độ dài tối thiểu 3 ký tự, tối đa 100 ký tự. Tự động cắt bỏ khoảng trắng thừa ở hai đầu chuỗi.
- **Quy tắc Nhóm cơ chính (`muscle_group`):** Tối đa 50 ký tự, thuộc danh mục nhóm cơ tiêu chuẩn.
- **Quy tắc Thiết bị (`equipment`):** Tối đa 50 ký tự (cho phép null nếu không dùng dụng cụ).
- **Quy tắc Video thị phạm (`video` / `file`):** Định dạng tệp video bắt buộc là MP4, WEBM, MOV hoặc QuickTime. Dung lượng tệp tối đa không vượt quá 50 MB (50 * 1024 * 1024 bytes).
- **Quy tắc Kiểm tra trùng tên bài tập (EX-03 Duplicate Exercise Name Check):** Nếu tên bài tập được chỉnh sửa khác với tên hiện tại của bài tập, hệ thống kiểm tra sự tồn tại của tên này trên các bản ghi khác trong bảng `exercises` (ngoại trừ bản ghi hiện tại `id !== currentId`, không phân biệt hoa thường). Nếu trùng lặp, hệ thống ném ngoại lệ `ConflictException` (HTTP 409): *"Tên bài tập đã tồn tại trong kho bài tập chung của hệ thống."*.
- **Quy tắc Bảo toàn phân loại Single Gym:** Thuộc tính `isCustom` giữ nguyên giá trị `false` (bài tập chuẩn dùng chung cho phòng gym độc lập duy nhất), tuyệt đối không chứa bất kỳ logic đa chi nhánh nào.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã UUID định danh duy nhất của bài tập |
| `name` | Tên bài tập chuẩn sau khi cập nhật |
| `muscle_group` | Nhóm cơ tác động chính sau khi cập nhật |
| `equipment` | Thiết bị / dụng cụ tập luyện sau khi cập nhật |
| `videoUrl` | Đường dẫn HTTPS của video thị phạm sau khi cập nhật (hoặc null nếu đã xóa) |
| `instruction` | Toàn văn hướng dẫn kỹ thuật chuẩn, nhịp thở và các lỗi sai sau khi cập nhật |
| `isCustom` | Cờ phân định bài tập chuẩn hệ thống (giá trị `false`) |
| `acc_id` | Mã UUID tài khoản người tạo bài tập |
| `accounts` | Thông tin tài khoản người tạo bài tập (email, họ tên, mã quản lý) |
