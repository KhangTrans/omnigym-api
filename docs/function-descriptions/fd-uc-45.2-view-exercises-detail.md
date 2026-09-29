# 3.45.2 Function: View Exercises Detail

## 3.45.2.1 Function Description
- **Primary Actor:** Trainer (Huấn luyện viên), Manager (Quản lý)
- **Interface:**
  - Giao diện Không gian Huấn luyện viên (`/trainer/exercises/[id]`): Màn hình chuyên dụng cho Huấn luyện viên (Trainer) tra cứu thông tin kỹ thuật chuyên sâu và video thị phạm của bài tập phục vụ công tác thiết kế giáo án và hướng dẫn học viên tập luyện an toàn.
  - Giao diện Quản trị Cơ sở (`/admin/exercises/[id]`): Màn hình dành cho Quản lý (Manager) xem thông tin chi tiết, kiểm duyệt, giám sát chuẩn hóa động tác và chuẩn bị các bài tập dùng chung cho toàn bộ phòng tập. Khi nhấp chọn "Xem chi tiết" tại bảng danh sách hoặc thẻ bài tập ở trang `/admin/exercises`, hệ thống điều hướng trực tiếp sang trang chi tiết bài tập `/admin/exercises/[id]`.
- **Data Processing Overview:**
  - Tiếp nhận và xác thực mã định danh JWT Bearer Token trong Authorization header của yêu cầu từ người dùng (`Trainer`, `Manager`, `SystemAdmin`, `Customer`, `Staff`), kiểm tra trạng thái kích hoạt tài khoản và quyền hạn truy cập thông qua `JwtAuthGuard` và `RolesGuard`. Nếu chưa đăng nhập hoặc không có quyền truy cập, hệ thống từ chối yêu cầu và phản hồi mã lỗi 401 Unauthorized hoặc 403 Forbidden.
  - Tiếp nhận tham số đường dẫn `:id` đại diện cho mã UUID duy nhất của bài tập cần tra cứu.
  - Kiểm tra tính hợp lệ về định dạng chuỗi UUID (Regex UUID v4). Nếu tham số rỗng hoặc không đúng chuẩn UUID, hệ thống phản hồi ngoại lệ `NotFoundException` (HTTP 404) với thông điệp: *"Không tìm thấy thông tin bài tập trong kho dữ liệu hệ thống."*
  - Thực thi truy vấn cơ sở dữ liệu trên bảng `exercises` thông qua Prisma ORM:
    - Tìm bản ghi khớp khóa chính: `prisma.exercise.findUnique({ where: { id } })`.
    - Kết hợp truy vấn thông tin tài khoản người tạo: `include: { accounts: { select: { id: true, email: true, managers: { select: { fullName: true, managerCode: true } }, trainers: { select: { fullName: true } }, system_admins: { select: { fullName: true } } } } }`.
  - Xử lý trường hợp bài tập không tồn tại trong cơ sở dữ liệu (Exception EX-01 Not Found): Nếu kết quả truy vấn trả về `null`, hệ thống ném ngoại lệ `NotFoundException` (HTTP 404): *"Không tìm thấy thông tin bài tập trong kho dữ liệu hệ thống."*
  - Đóng gói và phản hồi dữ liệu chi tiết bài tập kèm thông tin người tạo với mã trạng thái HTTP 200 OK.
  - Xử lý nghiệp vụ tại giao diện Frontend (`TrainerExerciseDetail` & `AdminExerciseDetailPage`):
    - **Trình phát Video CDN & Xử lý lỗi ngoại lệ (EX-02):**
      - Nếu bài tập có `videoUrl`: Nhúng trình phát video Cloudinary CDN chất lượng cao hoặc nhúng khung phát video YouTube chuẩn.
      - Sự kiện `onError`: Nếu liên kết video bị hỏng hoặc gặp sự cố đường truyền mạng, giao diện bắt lỗi an toàn và hiển thị thông báo thân thiện: *"Không thể tải video thị phạm lúc này. Bạn vẫn có thể xem hướng dẫn kỹ thuật bằng văn bản bên dưới."* kèm nút bấm thử tải lại.
      - Nếu bài tập chưa có `videoUrl`: Hiển thị khung thông báo thân thiện: *"Bài tập này chưa được đính kèm video thị phạm."*
    - **Phân tách và cấu trúc hóa kỹ thuật chuyên sâu:** Phân tích trường `instruction` thành 3 khối trực quan:
      - *Tư thế chuẩn & Các bước thực hiện:* Đánh số thứ tự từng bước chuyển động rõ ràng, căn chỉnh khớp sinh cơ học.
      - *Kỹ thuật thở chuẩn:* Phân định nhịp hít vào (pha hạ tạ / eccentric) và nhịp thở ra (pha phát lực / concentric).
      - *Lưu ý an toàn & Lỗi sai thường gặp:* Cảnh báo các lỗi kỹ thuật dễ dẫn đến chấn thương và các biện pháp phòng ngừa.
    - **Phân quyền thao tác chỉnh sửa:** Nút "Chỉnh sửa bài tập" chỉ hiển thị khi bài tập là tùy chỉnh (`isCustom === true`) và do chính HLV đang đăng nhập khởi tạo (`acc_id === user.id`).

---

## 3.45.2.2 Screen Layout

### 1. Màn hình Chi tiết bài tập dành cho Huấn luyện viên (`/trainer/exercises/[id]`)

*Figure 45.2a: Màn hình Chi tiết bài tập dành cho Huấn luyện viên (Trainer Exercise Detail Page)*

Giao diện chuyên sâu tích hợp trong phân hệ Huấn luyện viên của OmniGym:

- **Thanh tiêu đề & Điều hướng:**
  - *Đường dẫn Breadcrumb:* Liên kết nhanh "Danh sách bài tập" (`/trainer/exercises`) > Tên bài tập.
  - *Tên bài tập:* Tiêu đề lớn hiển thị tên bài tập chuẩn.
  - *Nút "Quay lại danh sách":* Nút bấm có biểu tượng mũi tên quay trở lại trang danh mục bài tập.
  - *Nút "Chỉnh sửa bài tập":* Nút thao tác điều hướng sang trang cập nhật (`/trainer/exercises/[id]/edit`), chỉ xuất hiện nếu bài tập là tùy chỉnh của chính Trainer đó.
- **Khung Video thị phạm chuẩn (CDN Video Player):**
  - Khung phát video tỉ lệ 16:9 chất lượng cao, tích hợp nút phát, thanh tua, âm lượng và chế độ toàn màn hình.
  - Khung placeholder thông báo thân thiện khi không có video hoặc khi video bị lỗi tải mạng.
- **Bảng thông tin tổng quan (Quick Specs):**
  - *Nhóm cơ chính:* Huy hiệu màu xanh lục làm nổi bật nhóm cơ tác động chủ đạo (Ngực, Lưng, Chân, Vai, Tay...).
  - *Dụng cụ yêu cầu:* Tên thiết bị tập luyện cần dùng (Tạ đòn, Tạ đơn, Máy khối...) hoặc "Không yêu cầu dụng cụ".
  - *Nguồn gốc bài tập:* Huy hiệu phân định rõ "Thư viện chuẩn phòng gym" hoặc "Bài tập tùy chỉnh của bạn".
  - *Người khởi tạo:* Tên Quản lý, Huấn luyện viên khởi tạo hoặc "Hệ thống OmniGym".
- **Khối hướng dẫn kỹ thuật chuyên sâu & An toàn tập luyện:**
  - *Khối 1 - Tư thế chuẩn & Các bước thực hiện:* Từng bước chuyển động được đánh số rõ ràng kèm hướng dẫn sinh cơ học chuẩn xác.
  - *Khối 2 - Kỹ thuật thở chuẩn khi vận động:* Nổi bật nhịp hít vào sâu bằng mũi (pha âm) và thở ra dứt khoát bằng miệng (pha dương).
  - *Khối 3 - Lưu ý an toàn & Lỗi sai thường gặp:* Cảnh báo lỗi sai kỹ thuật có nguy cơ chấn thương kèm mẹo khắc phục an toàn.

---

### 2. Màn hình Chi tiết bài tập dành cho Quản lý (`/admin/exercises/[id]`)

*Figure 45.2b: Màn hình Quản trị Chi tiết bài tập dành cho Quản lý (Admin Exercise Detail Page)*

Giao diện tích hợp trong phân hệ Quản lý cơ sở (`/admin/exercises/[id]`):

- **Thanh điều hướng & Thao tác quản trị:**
  - *Đường dẫn Breadcrumb:* Kho bài tập chuẩn (`/admin/exercises`) > Chi tiết bài tập.
  - *Nút "Quay lại kho bài tập":* Nút quay lại trang danh mục bài tập quản trị.
  - *Nút "Chỉnh Sửa Bài Tập":* Nút bấm màu xanh lục nổi bật phục vụ cập nhật thông tin bài tập chuẩn.
- **Bố cục trình chiếu Video CDN & Thẻ thông số:**
  - Khung phát video chất lượng cao hỗ trợ CDN Cloudinary và YouTube kèm cơ chế bắt lỗi ngoại lệ an toàn.
  - Thẻ thông số kỹ thuật (Nhóm cơ, Thiết bị, Phân loại bài tập chuẩn hệ thống, Người khởi tạo).
- **Phân khu Hướng dẫn kỹ thuật chuẩn & Tiêu chuẩn vận động:**
  - Trình bày toàn văn các bước chuyển động kỹ thuật, nhịp thở chuẩn và các lỗi sai thường gặp cần tránh.

---

## 3.45.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất của bài tập (bắt buộc, chuỗi UUID v4 truyền qua URL parameter) |

### Validation Rules

- **Quy tắc xác thực phiên đăng nhập:** Người dùng bắt buộc phải gửi kèm Access Token JWT hợp lệ thuộc một trong các vai trò được phân quyền (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`, `CUSTOMER`, `STAFF`). Nếu thiếu token hoặc không có quyền truy cập, hệ thống từ chối truy cập và phản hồi mã lỗi HTTP 401 hoặc 403.
- **Quy tắc kiểm tra định dạng UUID:** Tham số `id` trên đường dẫn phải tuân thủ đúng cấu trúc UUID v4 (chuỗi 36 ký tự gồm 8-4-4-4-12 ký tự hex phân tách bằng dấu gạch ngang). Nếu sai định dạng, hệ thống phản hồi lỗi 404 Not Found.
- **Quy tắc xử lý bài tập không tồn tại (EX-01):** Nếu không tìm thấy bài tập khớp với mã `id` trong cơ sở dữ liệu, hệ thống ném ngoại lệ `NotFoundException` (HTTP 404): *"Không tìm thấy thông tin bài tập trong kho dữ liệu hệ thống."*. Phía giao diện hiển thị màn hình thông báo thân thiện và nút quay về danh sách bài tập.
- **Quy tắc xử lý lỗi phát video (EX-02):** Nếu đường dẫn `videoUrl` rỗng hoặc bị gián đoạn mạng/hỏng liên kết, giao diện không gây crash trang mà kích hoạt cơ chế fallback hiển thị placeholder thông báo thân thiện: *"Không thể tải video thị phạm lúc này. Bạn vẫn có thể xem hướng dẫn kỹ thuật bằng văn bản bên dưới."*.
- **Quy tắc phân quyền chỉnh sửa:** Nút thao tác "Chỉnh sửa bài tập" phía Huấn luyện viên chỉ được kích hoạt khi bài tập thỏa mãn đồng thời hai điều kiện: `isCustom === true` và `acc_id` trùng khớp với mã tài khoản người dùng đang đăng nhập.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã UUID định danh duy nhất của bài tập |
| `name` | Tên bài tập chuẩn |
| `muscle_group` | Nhóm cơ tác động chính (Ngực, Lưng, Bụng, Chân, Vai, Tay trước, Tay sau...) |
| `equipment` | Tên thiết bị / dụng cụ tập luyện cần thiết (Tạ đơn, Tạ đòn, Máy khối, Dây cáp...) |
| `videoUrl` | Đường dẫn HTTPS video thị phạm trên Cloudinary CDN hoặc video liên kết ngoài (nếu có) |
| `instruction` | Toàn văn nội dung hướng dẫn tư thế chuẩn, các bước chuyển động, nhịp thở và lưu ý an toàn |
| `isCustom` | Cờ phân định: `false` (bài tập chuẩn hệ thống) hoặc `true` (bài tập tùy chỉnh của HLV) |
| `acc_id` | Mã UUID tài khoản người tạo bài tập |
| `accounts` | Đối tượng thông tin tài khoản người tạo bài tập |
| `accounts.id` | Mã UUID tài khoản |
| `accounts.email` | Địa chỉ email người tạo |
| `accounts.managers` | Thông tin người quản lý khởi tạo bài tập (`fullName`, `managerCode`) |
| `accounts.trainers` | Thông tin huấn luyện viên khởi tạo bài tập (`fullName`) |
| `accounts.system_admins`| Thông tin quản trị viên hệ thống khởi tạo bài tập (`fullName`) |
