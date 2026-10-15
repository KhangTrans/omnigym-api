# 3.45.4 Function: Update Custom Exercises

## 3.45.4.1 Function Description
- **Primary Actor:** Trainer
- **Interface:** Trainer Web Portal Interface (`/trainer/exercises/[id]/edit`)
- **Data Processing Overview:**
  - Tiếp nhận và xác thực phiên làm việc qua JWT Bearer Token trong Authorization header của yêu cầu, kiểm tra quyền hạn của vai trò Huấn luyện viên (`TRAINER`) thông qua `JwtAuthGuard` và `RolesGuard`.
  - Tiếp nhận mã định danh bài tập (`id`) từ tham số đường dẫn URL và dữ liệu cập nhật từ Huấn luyện viên qua endpoint `PATCH /api/exercises/custom/:id` với payload `UpdateExerciseDto`: Tên bài tập (`name`), Nhóm cơ tác động chính (`muscle_group`), Dụng cụ tập luyện (`equipment`), Mức độ vận động (`level`), Hướng dẫn kỹ thuật và các bước thực hiện (`instruction`), Đường dẫn video thị phạm (`videoUrl`).
  - Kiểm tra tính hợp lệ của định dạng UUID của bài tập. Nếu mã không hợp lệ hoặc không tìm thấy bài tập trong hệ thống, ném ngoại lệ `NotFoundException` (HTTP 404) kèm thông báo "Không tìm thấy thông tin bài tập cần cập nhật."
  - Kiểm tra tính hợp lệ và quyền sở hữu: Bài tập bắt buộc phải có thuộc tính `isCustom = true` và `acc_id` trùng khớp với mã tài khoản của Huấn luyện viên đang đăng nhập. Nếu là bài tập chuẩn của hệ thống hoặc thuộc quyền sở hữu của Huấn luyện viên khác, từ chối và ném ngoại lệ `ForbiddenException` (HTTP 403) kèm thông báo "Bạn chỉ có quyền chỉnh sửa bài tập tùy chỉnh do chính mình tạo."
  - Kiểm tra tính duy nhất trong danh mục cá nhân (khi có thay đổi tên): Nếu tên bài tập mới khác với tên hiện tại, hệ thống truy vấn kiểm tra xem Huấn luyện viên đã có bài tập tùy chỉnh nào khác mang tên này hay chưa (so sánh không phân biệt hoa thường). Nếu trùng lặp, từ chối và ném ngoại lệ `ConflictException` (HTTP 409) kèm thông báo "Bạn đã có một bài tập tùy chỉnh khác với tên này trong danh mục cá nhân."
  - Cập nhật các trường thông tin thay đổi vào bảng `exercises` trong cơ sở dữ liệu qua Prisma.
  - Phản hồi dữ liệu bài tập vừa cập nhật với mã trạng thái `200 OK` và hiển thị thông báo toast thành công trên giao diện. Các giáo án tập luyện đang liên kết với bài tập này sẽ lập tức phản ánh thông tin kỹ thuật mới nhất.

---

## 3.45.4.2 Screen Layout

*Figure 45.4: Màn hình Cập Nhật Bài Tập Tùy Chỉnh dành cho Huấn Luyện Viên (Trainer Custom Exercise Edit Page)*

Giao diện cập nhật bài tập tùy chỉnh nằm trong phân hệ Huấn luyện viên (`/trainer/exercises/[id]/edit`), với bố cục 2 cột (Cột thông tin bài tập chính chiếm 2/3 và Cột video minh họa/hành động chiếm 1/3), tự động điền sẵn dữ liệu hiện tại của bài tập:

- **Thanh tiêu đề trang:** Hiển thị liên kết phân cấp "Bài tập" (`/trainer/exercises`), tiêu đề "Cập nhật bài tập tùy chỉnh" và mô tả phụ là tên hiện tại của bài tập.
- **Ô nhập Tên bài tập:** Ô nhập liệu dạng văn bản hiển thị tên bài tập hiện tại, bắt buộc nhập từ 3 đến 100 ký tự.
- **Hộp chọn Nhóm cơ chính:** Dropdown lựa chọn nhóm cơ tác động chính ("Ngực", "Lưng", "Bụng", "Chân", "Vai", "Tay trước", "Tay sau", "Toàn thân").
- **Hộp chọn Dụng cụ tập luyện:** Dropdown lựa chọn thiết bị hỗ trợ ("Tạ đơn", "Tạ đòn", "Máy khối", "Dây cáp", "Trọng lượng cơ thể", "Khác").
- **Hộp chọn Mức độ vận động:** Dropdown lựa chọn cấp độ vận động phù hợp ("Mới bắt đầu", "Trung bình", "Nâng cao").
- **Ô nhập Các bước thực hiện kỹ thuật:** Textarea nhiều dòng hiển thị các bước chuyển động kỹ thuật chuẩn, bắt buộc nhập.
- **Ô nhập Kỹ thuật nhịp thở chuẩn:** Ô nhập liệu dạng văn bản cho phép điều chỉnh hướng dẫn hít thở theo pha động tác.
- **Ô nhập Lưu ý an toàn & Lỗi sai thường gặp:** Textarea nhập lưu ý phòng tránh chấn thương và các lỗi kỹ thuật học viên cần tránh.
- **Vùng Video thị phạm minh họa:** Hiển thị trình phát video hiện tại kèm nút xóa/thay đổi video, hỗ trợ tải video mới từ thiết bị lên Cloudinary CDN (tối đa 50MB) hoặc dán link trực tiếp.
- **Dòng ghi chú phạm vi hiển thị:** Dòng chú thích ghi rõ "Bài tập tuỳ chỉnh chỉ hiển thị cho học viên của bạn."
- **Nút "Lưu bài tập":** Nút bấm chính (primary button) kích hoạt gửi yêu cầu cập nhật bài tập tùy chỉnh lên hệ thống.
- **Nút "Hủy":** Nút phụ (outline button) điều hướng quay trở lại danh sách bài tập `/trainer/exercises`.

---

## 3.45.4.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `id` | String (UUID) | Có | Mã định danh duy nhất của bài tập tùy chỉnh cần cập nhật (truyền qua URL param) |
| `name` | String | Không | Tên bài tập tùy chỉnh cập nhật (3 - 100 ký tự) |
| `muscle_group` | String | Không | Nhóm cơ tác động chính của bài tập (tối đa 50 ký tự) |
| `equipment` | String | Không | Thiết bị hoặc dụng cụ tập luyện cần thiết (tối đa 50 ký tự) |
| `level` | String | Không | Mức độ vận động ("Mới bắt đầu", "Trung bình", "Nâng cao") |
| `instruction` | String | Không | Hướng dẫn kỹ thuật, các bước thực hiện và lưu ý an toàn |
| `videoUrl` | String | Không | Đường dẫn HTTPS video thị phạm minh họa (tối đa 255 ký tự) |

### Validation Rules

- **Xác thực phiên đăng nhập:** Người dùng bắt buộc phải mang JWT Access Token hợp lệ của tài khoản có vai trò `TRAINER` đang hoạt động (`ACTIVE`, `APPROVED`).
- **Định dạng mã bài tập (`id`):** Phải là chuỗi định dạng UUID v4 hợp lệ.
- **Kiểm tra tồn tại:** Bản ghi bài tập phải tồn tại trong bảng `exercises` của hệ thống.
- **Quyền sở hữu:** Bài tập bắt buộc phải có `isCustom = true` và `acc_id` trùng khớp với mã tài khoản của Huấn luyện viên gửi yêu cầu.
- **Tên bài tập (`name`):** Nếu có gửi lên, độ dài tối thiểu 3 ký tự, tối đa 100 ký tự. Hệ thống tự động loại bỏ khoảng trắng thừa hai đầu (`trim`).
- **Ràng buộc tên duy nhất của Huấn luyện viên:** Nếu thay đổi tên bài tập, tên mới không được trùng lặp với bất kỳ bài tập tùy chỉnh nào khác của chính Huấn luyện viên đó (`name` so sánh case-insensitive, `id != currentId`, `acc_id = trainerId`, `isCustom = true`).
- **Nhóm cơ tác động (`muscle_group`):** Nếu có gửi lên, chuỗi ký tự tối đa 50 ký tự.
- **Dụng cụ tập luyện (`equipment`):** Tùy chọn, tối đa 50 ký tự.
- **Mức độ vận động (`level`):** Tùy chọn, tối đa 50 ký tự.
- **Đường dẫn video (`videoUrl`):** Tùy chọn, độ dài tối đa 255 ký tự, phải là đường dẫn URL hợp lệ.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `id` | String (UUID) | Mã định danh duy nhất của bài tập tùy chỉnh vừa cập nhật |
| `name` | String | Tên bài tập tùy chỉnh sau khi cập nhật |
| `muscle_group` | String | Nhóm cơ tác động chính |
| `equipment` | String / Null | Dụng cụ / thiết bị tập luyện |
| `level` | String | Mức độ vận động |
| `instruction` | String | Hướng dẫn kỹ thuật và các bước thực hiện sau khi cập nhật |
| `videoUrl` | String / Null | Đường dẫn video thị phạm |
| `isCustom` | Boolean | Giá trị `true` |
| `acc_id` | String (UUID) | Mã tài khoản Huấn luyện viên sở hữu bài tập |
