# 3.28 Function: View Exercise Guides/Videos

## 3.28.1 Function Description
- **Primary Actor:** Customer (Hội viên OmniGym)
- **Interface:**
  - Giao diện Thư viện bài tập Hội viên (`/bai-tap`): Màn hình danh mục tra cứu, tìm kiếm và lọc thư viện bài tập chuẩn dành cho Hội viên, tích hợp xem trực tiếp video thị phạm và hướng dẫn kỹ thuật qua cửa sổ đối thoại (Modal).
  - Cửa sổ Xem nhanh Kỹ thuật & Video (`ExerciseDetailModal`): Cửa sổ đối thoại Modal hiển thị toàn bộ nội dung video thị phạm, thông số và hướng dẫn kỹ thuật chuyên sâu khi Hội viên bấm vào bất kỳ bài tập nào tại Thư viện bài tập (`/bai-tap`) hoặc khi đang theo dõi buổi tập trong Lộ trình luyện tập cá nhân (`/luyen-tap`).
- **Data Processing Overview:**
  - Tiếp nhận và xác thực JWT Bearer Token trong Authorization header của yêu cầu từ người dùng thông qua `JwtAuthGuard` và `RolesGuard`, đảm bảo vai trò `Role.CUSTOMER` (cũng như `Role.TRAINER`, `Role.MANAGER`, `Role.SYSTEM_ADMIN`) được phép truy cập kho dữ liệu bài tập chuẩn của hệ thống. Nhân viên (Staff) không có nhiệm vụ và chuyên môn liên quan đến bài tập nên không được cấp quyền truy cập. Nếu chưa đăng nhập hoặc không có quyền truy cập, hệ thống phản hồi mã lỗi 401 Unauthorized hoặc 403 Forbidden.
  - **Truy xuất danh mục bài tập (`GET /api/exercises`):**
    - Tiếp nhận các tiêu chí tìm kiếm và phân trang từ truy vấn HTTP (`ExerciseQueryDto`) bao gồm: từ khóa tìm kiếm (`search`), nhóm cơ tác động chính (`muscle_group`), thiết bị / dụng cụ tập luyện (`equipment`), cấp độ khó (`level`), cờ bài tập tùy chỉnh (`isCustom`), số trang (`page`), số lượng bài tập mỗi trang (`limit`).
    - **Kiểm soát bảo mật phạm vi dữ liệu (Data Access Control):** Hệ thống tự động xác định vai trò của người dùng (`currentUser.role`) để phân định phạm vi dữ liệu bài tập:
      - Đối với `Role.CUSTOMER`, `Role.MANAGER`, `Role.SYSTEM_ADMIN`: Bắt buộc ép điều kiện `isCustom = false` (chỉ truy xuất kho bài tập chuẩn dùng chung của hệ thống). Tuyệt đối ngăn chặn rò rỉ bài tập tùy chỉnh riêng tư của các Huấn luyện viên.
      - Đối với `Role.TRAINER`: Được phép xem kho bài tập chuẩn hệ thống (`isCustom = false`) và kho bài tập cá nhân do chính mình tạo ra (`isCustom = true AND acc_id = currentTrainerId`). Tuyệt đối không xem được bài tập tùy chỉnh của Huấn luyện viên khác.
      - Đối với `Role.STAFF`: Bị chặn hoàn toàn quyền truy cập (HTTP 403 Forbidden).
    - Xây dựng điều kiện truy vấn Prisma ORM linh hoạt: tìm kiếm tên bài tập không phân biệt hoa thường (`name.contains`, `mode: 'insensitive'`), lọc nhóm cơ (`muscle_group`), lọc dụng cụ (`equipment`), lọc độ khó (`level`).
    - Thực thi truy vấn cơ sở dữ liệu đồng thời trên bảng `exercises`: đếm tổng số bài tập (`count`) và lấy danh sách bản ghi theo phân trang (`findMany`, `skip`, `take`, `orderBy: { name: 'asc' }`).
    - Đóng gói dữ liệu phản hồi: `data`, `total`, `page`, `limit`, `totalPages`, `standardCount`, `withVideoCount`.
  - **Truy xuất chi tiết kỹ thuật bài tập theo ID (`GET /api/exercises/:id`):**
    - Tiếp nhận tham số đường dẫn `:id` là mã UUID bài tập khi người dùng mở Modal xem chi tiết.
    - Kiểm tra tính hợp lệ định dạng chuỗi UUID ngay tại tầng Controller thông qua `ParseUUIDPipe`. Nếu tham số `id` không đúng định dạng UUID, hệ thống chặn ngay tại Controller và phản hồi mã lỗi `BadRequestException` (HTTP 400 Bad Request), không chuyển tiếp chuỗi không hợp lệ xuống tầng Service.
    - Tầng Service tiếp nhận tham số `id` đã được bảo đảm là UUID hợp lệ và thực thi truy vấn bản ghi duy nhất trên bảng `exercises`: `prisma.exercise.findUnique({ where: { id } })`.
    - Nếu bản ghi không tồn tại trong cơ sở dữ liệu, ném ngoại lệ `NotFoundException` (HTTP 404).
    - **Bảo vệ tính riêng tư của bài tập tùy chỉnh:** Nếu bài tập có `isCustom = true`, hệ thống đối chiếu người gửi yêu cầu phải là Huấn luyện viên và có `acc_id` trùng khớp với `currentUser.sub`. Nếu không khớp quyền sở hữu (Customer, Manager, Admin hoặc Trainer khác), hệ thống lập tức ném ngoại lệ `NotFoundException` (HTTP 404) để che giấu hoàn toàn sự tồn tại của bài tập private.
    - Phản hồi dữ liệu chi tiết bài tập đầy đủ: `id`, `name`, `muscle_group`, `equipment`, `level`, `videoUrl`, `instruction`, `isCustom`.
  - **Hiển thị Modal trực quan & Trải nghiệm người dùng:**
    - Toàn bộ nội dung chi tiết bài tập (video thị phạm, thông số, hướng dẫn kỹ thuật) được hiển thị gói gọn, trọn vẹn trong `ExerciseDetailModal` ngay trên màn hình hiện tại mà không điều hướng chuyển trang, đảm bảo trải nghiệm mượt mà, tiện lợi cho Hội viên.
    - Trình phát video chuẩn (`ExerciseVideoPlayer`): Hỗ trợ video CDN Cloudinary chất lượng cao và iframe nhúng YouTube. Tích hợp cơ chế bắt lỗi an toàn (fallback) hiển thị thông báo thân thiện và nút thử tải lại khi mất kết nối mạng hoặc liên kết video bị gián đoạn, tránh crash giao diện người dùng.
    - Phân tách cấu trúc hướng dẫn kỹ thuật (`parseExerciseInstruction`): Tách chuỗi hướng dẫn thành 3 khối trực quan: Tư thế chuẩn & Các bước thực hiện, Kỹ thuật thở chuẩn khi vận động, Lưu ý an toàn & Lỗi sai thường gặp cần tránh.
    - Trạng thái tải dữ liệu (Loading Skeleton shimmer) và Trạng thái rỗng (Empty State) khi không tìm thấy bài tập phù hợp.

---

## 3.28.2 Screen Layout

### 1. Màn hình Thư viện bài tập dành cho Hội viên (`/bai-tap`)

*Figure 28a: Màn hình Thư viện bài tập & Video thị phạm dành cho Hội viên*

Bố cục giao diện nền tối hiện đại (`#070b13`), các panel dạng kính mờ (`glass-panel`), viền xước tinh tế (`border-[#1a2438]`), màu nhấn xanh ngọc (`emerald-400`):

- **Thẻ Banner Đầu trang (Hero Section):**
  - *Huy hiệu danh mục:* "Thư viện bài tập chuẩn OmniGym".
  - *Tiêu đề trang:* "Hướng dẫn kỹ thuật & Video thị phạm".
  - *Mô tả ngắn:* Giới thiệu thư viện kỹ thuật chuẩn giúp Hội viên tập luyện an toàn, đúng form và tối ưu hiệu quả.
  - *Nút "Xem lộ trình tập":* Nút bấm chuyển hướng nhanh sang trang giáo án cá nhân (`/luyen-tap`).
  - *Dải chỉ số nhanh (Quick Metrics):* 2 ô thông số tinh gọn: Tổng số bài tập đang có trong kho và Số lượng bài tập đã có video thị phạm chuẩn.
- **Thanh tìm kiếm & Bộ lọc đa năng (ExerciseFilterBar):**
  - *Ô tìm kiếm:* Input dạng text với icon kính lúp, hỗ trợ tìm nhanh theo tên động tác (Squat, Bench Press, Lat Pulldown...).
  - *Nút xóa tìm kiếm:* Nút "X" xóa nhanh nội dung tìm kiếm.
  - *Bộ lọc Nhóm cơ (Muscle Group Pills):* Thanh trượt ngang các nút bấm chọn nhóm cơ nhanh (Tất cả, Ngực, Lưng, Bụng, Chân, Vai, Tay trước, Tay sau).
  - *Bộ chọn Dụng cụ (Equipment Dropdown):* Menu thả xuống chọn thiết bị (Tất cả, Tạ đơn, Tạ đòn, Máy khối, Dây cáp, Trọng lượng cơ thể).
  - *Bộ chọn Độ khó (Level Dropdown):* Menu thả xuống chọn cấp độ (Tất cả, Mới bắt đầu, Trung bình, Nâng cao).
  - *Nút gạt Lọc video:* Nút bấm lọc nhanh "Có video thị phạm".
  - *Nút "Đặt lại bộ lọc":* Khôi phục toàn bộ bộ lọc về trạng thái mặc định ban đầu khi có bộ lọc đang hoạt động.
- **Lưới thẻ bài tập (Exercise Cards Grid):**
  - *Thẻ bài tập (ExerciseCard):*
    - Huy hiệu video: "Có video hướng dẫn" (xanh ngọc) hoặc "Hướng dẫn minh họa" (xám).
    - Huy hiệu cấp độ: Mới bắt đầu (xanh), Trung bình (vàng hổ phách), Nâng cao (đỏ hồng).
    - Tên bài tập: Chữ in đậm nổi bật, hiệu ứng chuyển màu khi rê chuột.
    - Đoạn tóm tắt hướng dẫn kỹ thuật.
    - Huy hiệu nhóm cơ tác động chính và dụng cụ yêu cầu.
    - Nút bấm xem kỹ thuật: Nhấp trực tiếp để mở Modal xem chi tiết và video thị phạm.
- **Khung trạng thái rỗng (Empty State):** Xuất hiện khi không tìm thấy bài tập nào khớp bộ lọc, hiển thị biểu tượng tìm kiếm và nút "Đặt lại toàn bộ bộ lọc".
- **Thanh phân trang (Pagination):** Hiển thị số trang hiện tại, nút "Trang trước" và "Trang sau".

---

### 2. Cửa sổ Xem Kỹ thuật & Video Thị phạm Dạng Modal (`ExerciseDetailModal`)

*Figure 28b: Cửa sổ Modal hiển thị toàn diện video thị phạm & hướng dẫn chi tiết bài tập*

Cửa sổ Modal nổi giữa màn hình với lớp nền làm mờ (`backdrop-blur-md`), là giao diện duy nhất và toàn diện hiển thị thông tin bài tập cho Hội viên mà không cần chuyển trang:

- **Thanh tiêu đề Modal:**
  - Huy hiệu nhóm cơ và cấp độ bài tập.
  - Tên bài tập lớn in đậm.
  - Nút đóng cửa sổ (biểu tượng "X").
- **Khung Video Player thị phạm:**
  - Trình phát video chuẩn tỉ lệ 16:9 chất lượng cao, có đầy đủ nút điều khiển phát, tua và toàn màn hình.
  - Khung thông báo lỗi thân thiện kèm nút "Thử tải lại video" nếu đường truyền bị gián đoạn.
- **Bảng tóm tắt thông số kỹ thuật (Quick Specs):**
  - Nhóm cơ chính.
  - Dụng cụ tập luyện yêu cầu.
  - Mức độ áp dụng.
- **Khối hướng dẫn kỹ thuật chi tiết:**
  - *Tư thế chuẩn & Các bước thực hiện:* Từng bước chuyển động được đánh số rõ ràng.
  - *Kỹ thuật thở chuẩn:* Hướng dẫn nhịp hít vào và thở ra đúng thời điểm vận động.
  - *Lỗi sai thường gặp cần tránh & Lưu ý an toàn:* Cảnh báo lỗi sai kỹ thuật và nguy cơ chấn thương.
- **Chân trang Modal (Footer):**
  - Dòng ghi nhận tiêu chuẩn "Kỹ thuật chuẩn kiểm định bởi OmniGym".
  - Nút "Đóng cửa sổ" giúp người dùng nhanh chóng quay lại danh mục bài tập hoặc buổi tập hiện tại.

---

## 3.28.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `search` | Từ khóa tìm kiếm theo tên bài tập (tùy chọn, chuỗi ký tự) |
| `muscle_group` | Tên nhóm cơ chính cần lọc (tùy chọn, ví dụ: Ngực, Lưng, Bụng, Chân, Vai, Tay trước, Tay sau) |
| `equipment` | Tên thiết bị / dụng cụ tập luyện cần lọc (tùy chọn, ví dụ: Tạ đơn, Tạ đòn, Máy khối, Dây cáp, Trọng lượng cơ thể) |
| `level` | Mức độ khó cần lọc (tùy chọn: Mới bắt đầu, Trung bình, Nâng cao) |
| `page` | Số thứ tự trang hiện tại (tùy chọn, số nguyên dương >= 1, mặc định: 1) |
| `limit` | Số lượng bài tập trên mỗi trang (tùy chọn, số nguyên dương >= 1, mặc định: 12) |
| `id` | Mã định danh duy nhất của bài tập (bắt buộc khi xem chi tiết, chuỗi UUID v4 truyền qua URL parameter) |

### Validation Rules

- **Quy tắc xác thực quyền truy cập:** Yêu cầu người dùng gửi kèm Bearer Token JWT hợp lệ thuộc vai trò được phân quyền (`CUSTOMER`, `TRAINER`, `MANAGER`, `SYSTEM_ADMIN`). Vai trò Nhân viên (`STAFF`) không có quyền truy cập chức năng này. Nếu thiếu token hoặc không hợp lệ, hệ thống trả về mã lỗi HTTP 401 Unauthorized hoặc 403 Forbidden.
- **Quy tắc phân định phạm vi dữ liệu bài tập (Data Scope Isolation):** Kho bài tập hiển thị cho Hội viên (`Role.CUSTOMER`) và các vai trò quản trị (`MANAGER`, `SYSTEM_ADMIN`) chỉ bao gồm các bài tập chuẩn hệ thống (`isCustom = false`). Các bài tập tùy chỉnh do Huấn luyện viên tạo ra (`isCustom = true`) là tài sản riêng tư cá nhân, tuyệt đối được lọc bỏ và ẩn hoàn toàn khỏi danh mục của Hội viên cũng như các vai trò khác.
- **Quy tắc định dạng UUID bài tập:** Tham số `id` khi gọi API chi tiết phải tuân thủ chuẩn UUID v4 (36 ký tự hex dạng `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`), được kiểm tra hợp lệ tự động ngay tại tầng Controller thông qua `ParseUUIDPipe`. Nếu ID không đúng định dạng UUID, hệ thống phản hồi `BadRequestException` (HTTP 400 Bad Request). Nếu ID đúng định dạng UUID nhưng không tồn tại trong cơ sở dữ liệu, hệ thống phản hồi `NotFoundException` (HTTP 404): *"Không tìm thấy thông tin bài tập trong kho dữ liệu hệ thống."*.
- **Quy tắc bảo mật chi tiết bài tập tùy chỉnh:** Nếu bài tập là tùy chỉnh (`isCustom = true`) nhưng người gọi không phải là Huấn luyện viên sở hữu bài tập (`exercise.acc_id !== currentUser.sub`), hệ thống trả về `NotFoundException` (HTTP 404) như thể bài tập không tồn tại.
- **Quy tắc xử lý kết quả tìm kiếm rỗng:** Khi không có bài tập nào thỏa mãn bộ lọc tìm kiếm, hệ thống phản hồi mảng rỗng `data: []` kèm mã HTTP 200 OK. Phía giao diện hiển thị trạng thái Empty State thân thiện kèm nút đặt lại bộ lọc, không làm phát sinh lỗi hệ thống.
- **Quy tắc an toàn phát video (Fallback Media):** Khi bài tập chưa có liên kết video hoặc liên kết video trên CDN bị gián đoạn đường truyền, giao diện tự động bắt lỗi và hiển thị khung thông báo thân thiện giải thích rõ người dùng vẫn có thể xem hướng dẫn kỹ thuật dạng văn bản bên dưới, kèm nút thử tải lại.
- **Quy tắc vệ sinh giao diện (UI Sanitization):** Tuyệt đối không hiển thị các mã kỹ thuật như `UC-28`, `BR-xxx`, `EX-xxx` lên giao diện người dùng. Mọi nhãn, thông báo, trạng thái đều sử dụng ngôn ngữ tự nhiên, thân thiện và dễ hiểu.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `data` | Mảng danh sách các bài tập thỏa mãn điều kiện lọc và phân trang |
| `data[].id` | Mã định danh duy nhất của bài tập (UUID) |
| `data[].name` | Tên bài tập chuẩn (chuỗi ký tự, tối đa 100 ký tự) |
| `data[].muscle_group` | Nhóm cơ tác động chính (chuỗi ký tự, tối đa 50 ký tự) |
| `data[].equipment` | Dụng cụ / thiết bị tập luyện cần thiết (chuỗi ký tự hoặc null) |
| `data[].level` | Mức độ khó áp dụng ("Mới bắt đầu", "Trung bình", "Nâng cao") |
| `data[].videoUrl` | Đường dẫn HTTPS video thị phạm trên Cloudinary CDN hoặc YouTube (chuỗi ký tự hoặc null) |
| `data[].instruction` | Toàn văn hướng dẫn kỹ thuật, tư thế chuẩn, nhịp thở và lỗi sai thường gặp |
| `data[].isCustom` | Cờ phân định bài tập chuẩn hệ thống (false) hoặc tùy chỉnh (true) |
| `total` | Tổng số lượng bài tập thỏa mãn bộ lọc trong cơ sở dữ liệu |
| `standardCount` | Tổng số lượng bài tập chuẩn chung của hệ thống |
| `withVideoCount` | Tổng số lượng bài tập đã tích hợp video thị phạm |
| `page` | Số thứ tự trang hiện tại |
| `limit` | Số lượng phần tử hiển thị trên mỗi trang |
| `totalPages` | Tổng số trang tương ứng với bộ lọc |
