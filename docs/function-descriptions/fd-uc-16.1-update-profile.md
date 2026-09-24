# 3.16.1 Function: Update Profile

## 3.16.1.1 Function Description
- **Primary Actor:** Customer, Staff, Manager, Admin
- **Interface:** 
  - Giao diện Hội viên / Khách hàng (`/profile`): Giao diện web portal dành cho Customer (Hội viên/Khách hàng).
  - Giao diện Quản trị / Nhân viên (`/admin/profile`): Giao diện quản trị dành cho Staff (Lễ tân/Nhân viên) và các vai trò kế thừa quản lý nội bộ (Manager, Admin) với mã nhân viên (`staffCode`), thông tin ca trực và đổi mật khẩu an toàn.
- **Data Processing Overview:**
  - Tiếp nhận và xác thực JWT Bearer Token trong Authorization header của yêu cầu từ người dùng (`Customer`, `Staff`, `Trainer`, `Manager`, `Admin`) để trích xuất `userId`.
  - Kiểm tra trạng thái tài khoản người dùng trong cơ sở dữ liệu (`status = ACTIVE`). Nếu tài khoản không tồn tại hoặc ở trạng thái bị khóa (`BLOCKED`) / vô hiệu hóa (`INACTIVE`), từ chối yêu cầu và phản hồi mã lỗi tương ứng.
  - Tiếp nhận payload cập nhật thông tin cá nhân bao gồm: Họ và tên (`fullName`), Số điện thoại (`phone`), Ngày sinh (`dob`), Giới tính (`gender`), Địa chỉ (`address`), Ghi chú sức khỏe (`health_notes`), Chuyên môn (`specialization`), Tiểu sử (`bio`), hoặc Dữ liệu ảnh đại diện (`avatar` / `avatarUrl`).
  - Kiểm tra tính hợp lệ của dữ liệu đầu vào (ValidationPipe): kiểm tra định dạng số điện thoại Việt Nam hợp lệ (`/^(0|\+84)[3|5|7|8|9][0-9]{8}$/`), độ dài chuỗi tối đa, định dạng ngày sinh ISO (YYYY-MM-DD), giá trị enum giới tính (`MALE`, `FEMALE`).
  - Kiểm tra quy tắc nghiệp vụ về tính duy nhất của số điện thoại (BR-002, Exception EX-02): Nếu người dùng thay đổi số điện thoại, hệ thống truy vấn kiểm tra số điện thoại mới đã tồn tại trên bất kỳ tài khoản nào khác hay chưa. Nếu đã tồn tại, từ chối cập nhật và trả về lỗi Duplicate Phone Number.
  - Xử lý tệp hình ảnh đại diện (BR-016, Exception EX-03): Khi người dùng tải ảnh đại diện lên (chuỗi Base64 Data URI hoặc tệp ảnh), hệ thống kiểm tra định dạng cho phép (JPG, PNG, WEBP) và dung lượng tối đa không vượt quá 5 MB. Tạo chữ ký bảo mật SHA-1 và tải ảnh lên dịch vụ Cloudinary để nhận về `secure_url`.
  - Thực thi giao dịch cơ sở dữ liệu đồng bộ (Database Transaction): Cập nhật thông tin dùng chung trên bảng `Account` (`phone`, `avatarUrl`) và cập nhật thông tin tương ứng trên các bảng phân quyền vai trò ISA theo vai trò của người dùng (`Customer`: `fullName`, `gender`, `dob`, `address`, `health_notes`; `Staff`: `fullName`; `Trainer`: `fullName`, `specialization`, `bio`; `Manager`: `fullName`; `SystemAdmin`: `fullName`).
  - Trả về thông báo thành công và dữ liệu hồ sơ tài khoản hoàn chỉnh đã cập nhật cho phía Client.

## 3.16.1.2 Screen Layout

### 1. Giao diện Hồ sơ Cá nhân Hội viên / Khách hàng (`/profile`)

*Figure 16.1a: Màn hình Hồ sơ cá nhân Hội viên (Member Profile Page)*

Giao diện gồm thanh tiêu đề hồ sơ, thanh điều hướng tab chức năng (Thông tin cá nhân, Bảo mật & Mật khẩu, Thông báo, Gói tập hội viên). Tab Thông tin cá nhân bao gồm thẻ đại diện người dùng cùng biểu mẫu thông tin chi tiết được sắp xếp theo lưới 2 cột trực quan.

- **Thẻ tiêu đề hồ sơ (Header Banner):** Hiển thị khung avatar người dùng, họ tên, email đã xác thực và địa chỉ. Tiêu đề banner duy trì dữ liệu đã lưu chính thức từ cơ sở dữ liệu (`savedProfile`); khi người dùng đang soạn thảo các ô nhập liệu bên dưới, banner không bị thay đổi tạm thời mà chỉ cập nhật đồng bộ sau khi nhấn "Lưu Thay Đổi" và được máy chủ xác nhận thành công.
- **Ảnh đại diện (Avatar):** Khung hiển thị ảnh đại diện dạng tròn lớn, có lớp phủ hiệu ứng khi di chuột và nút biểu tượng máy ảnh (`Camera`) cho phép nhấp để mở cửa sổ chọn hoặc tải lên ảnh đại diện mới (hỗ trợ JPG, PNG, WEBP, tối đa 5 MB).
- **Họ và tên:** Ô nhập liệu dạng văn bản (text input) cho phép người dùng xem và cập nhật họ và tên đầy đủ của mình.
- **Email:** Ô nhập liệu dạng văn bản hiển thị địa chỉ email tài khoản, kèm huy hiệu nhãn "ĐÃ XÁC THỰC" nổi bật, được thiết lập chế độ chỉ đọc / vô hiệu hóa (disabled) để đảm bảo định danh đăng nhập an toàn.
- **Số điện thoại:** Ô nhập liệu dạng số điện thoại (tel input) cho phép cập nhật số điện thoại liên lạc, kèm kiểm tra định dạng số điện thoại Việt Nam hợp lệ và cảnh báo trùng lặp.
- **Ngày sinh:** Ô nhập liệu chọn ngày (date picker input) cho phép hội viên chọn ngày sinh định dạng DD/MM/YYYY.
- **Giới tính:** Hộp chọn thả xuống (select dropdown) cho phép chọn giới tính (`Nam` / `Nữ`).
- **Địa chỉ:** Ô nhập liệu dạng văn bản (text input) cho phép cập nhật địa chỉ nơi ở hoặc địa chỉ liên lạc thường trú.
- **Ghi chú sức khỏe (Dành riêng cho Hội viên):** Ô nhập liệu nhiều dòng (textarea) cho phép hội viên chia sẻ tiền sử bệnh lý, tình trạng chấn thương hoặc lưu ý vận động đặc biệt.
- **Chuyên môn & Tiểu sử (Dành riêng cho Huấn luyện viên - PT):** Các ô nhập liệu chuyên môn (text input) và giới thiệu bản thân / bio (textarea) dành cho huấn luyện viên cập nhật thế mạnh và kinh nghiệm.
- **Hộp thông báo trạng thái (Alert Box):** Khu vực thông báo trạng thái tải dữ liệu hoặc hiển thị thông báo lỗi chi tiết khi có dữ liệu không hợp lệ.
- **Nút "Lưu Thay Đổi":** Nút bấm chính (primary button) kích hoạt gửi biểu mẫu cập nhật thông tin cá nhân lên hệ thống, tự động hiển thị trạng thái đang xử lý (loading) để tránh bấm nhiều lần.
- **Thông báo Toast (Success Toast):** Khung thông báo xác nhận nổi ở góc màn hình xuất hiện khi quá trình cập nhật hồ sơ hoặc tải ảnh đại diện thành công.

---

### 2. Giao diện Hồ sơ Nhân viên Quầy / Lễ tân (`/admin/profile`)

*Figure 16.1b: Màn hình Hồ sơ Nhân viên Quầy / Quản trị (Staff Admin Profile Page)*

Giao diện chuyên biệt nằm trong phân hệ quản trị OmniGym Management (`/admin/profile`), được tối ưu cho Staff / Lễ tân và Quản lý cơ sở:

- **Thẻ định danh nhân viên (Staff Header Card):** Hiển thị khung avatar nhân viên với nút máy ảnh cập nhật ảnh đại diện, họ và tên nhân viên đã lưu chính thức (`savedProfile`), huy hiệu chức vụ ("Nhân Viên Lễ Tân" / "Quản Lý Cơ Sở" / "Quản Trị Viên"), cùng các thông tin nghiệp vụ: Mã nhân viên (`staffCode` / `managerCode`), Email đã xác thực, Số điện thoại và Cơ sở trực. Banner chỉ đồng bộ thông tin mới sau khi bấm lưu thành công.
- **Tab chuyển đổi nghiệp vụ:** Gồm tab "Thông Tin Nhân Viên" và tab "Bảo Mật & Mật Khẩu".
- **Ô nhập Họ và tên nhân viên:** Cho phép Staff cập nhật họ tên hiển thị trong hệ thống và trên phiếu điểm danh.
- **Ô nhập Số điện thoại liên lạc:** Cho phép Staff cập nhật SĐT liên lạc phục vụ công tác ca trực, kiểm tra trùng lặp trên toàn hệ thống.
- **Email đăng nhập & Mã định danh:** Hiển thị kèm huy hiệu nhãn "ĐÃ XÁC THỰC", thiết lập dưới dạng trường cố định (chỉ đọc / disabled) ngăn chặn chỉnh sửa trái phép.
- **Biểu mẫu Đổi mật khẩu nhân viên:** Hỗ trợ nhập Mật khẩu hiện tại, Mật khẩu mới và Xác nhận mật khẩu mới kèm nút ẩn/hiện mật khẩu, kiểm tra độ dài tối thiểu 8 ký tự.
- **Nút "Lưu Thông Tin Hồ Sơ":** Nút hành động chính lưu cập nhật cho Staff.

## 3.16.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `fullName` | Họ và tên đầy đủ của người dùng (Customer, Staff, Trainer, Manager, Admin) (tối đa 100 ký tự) |
| `phone` | Số điện thoại liên lạc của người dùng (tối đa 20 ký tự, định dạng số điện thoại Việt Nam) |
| `dob` | Ngày sinh của người dùng (định dạng ISO YYYY-MM-DD, dành cho Customer) |
| `gender` | Giới tính của người dùng (`MALE` hoặc `FEMALE`, dành cho Customer) |
| `address` | Địa chỉ cư trú/liên hệ của người dùng (tối đa 255 ký tự) |
| `avatarUrl` / `avatar` | Chuỗi Base64 Data URI hoặc đường dẫn URL của ảnh đại diện mới |
| `health_notes` | Ghi chú sức khỏe và lưu ý thể chất (dành cho vai trò Customer) |
| `specialization` | Lĩnh vực chuyên môn huấn luyện (dành cho vai trò Trainer, tối đa 100 ký tự) |
| `bio` | Tiểu sử tóm tắt kinh nghiệm huấn luyện (dành cho vai trò Trainer) |

### Validation Rules

- **Quy tắc xác thực phiên đăng nhập:** Người dùng bắt buộc phải gửi kèm Access Token hợp lệ, tài khoản phải tồn tại và có trạng thái hoạt động `ACTIVE`.
- **Quy tắc kiểm tra Họ tên (`fullName`):** Chuỗi ký tự độ dài không vượt quá 100 ký tự.
- **Quy tắc kiểm tra Số điện thoại (`phone`):** Phải tuân theo định dạng số điện thoại Việt Nam hợp lệ: `/^(0|\+84)[3|5|7|8|9][0-9]{8}$/`.
- **Quy tắc tính duy nhất của Số điện thoại (BR-002, EX-02):** Số điện thoại mới cập nhật không được trùng lặp với số điện thoại của bất kỳ tài khoản nào khác trong toàn bộ cơ sở dữ liệu (`accounts.phone`).
- **Quy tắc kiểm tra Ngày sinh (`dob`):** Phải là chuỗi ngày hợp lệ chuẩn ISO (YYYY-MM-DD).
- **Quy tắc kiểm tra Giới tính (`gender`):** Giá trị bắt buộc phải là một trong hai giá trị Enum hợp lệ: `MALE` hoặc `FEMALE`.
- **Quy tắc kiểm tra Địa chỉ (`address`):** Chuỗi ký tự độ dài không vượt quá 255 ký tự.
- **Quy tắc kiểm tra Ảnh đại diện (BR-016, EX-03):** Nếu tải ảnh lên dạng dữ liệu hình ảnh, định dạng tệp bắt buộc phải là JPG, PNG, hoặc WEBP. Dung lượng tệp tối đa không vượt quá 5 MB (5 * 1024 * 1024 bytes).
- **Quy tắc cập nhật toàn vẹn dữ liệu (ISA Transaction):** Cập nhật dữ liệu đồng bộ trong một transaction cho bảng tài khoản chung `Account` và bảng vai trò con tương ứng (`Customer`, `Staff`, `Manager`, `SystemAdmin`).

### Output Data

| Data Name | Description |
| :--- | :--- |
| `message` | Chuỗi thông báo kết quả xử lý thành công (ví dụ: "Cập nhật thông tin hồ sơ cá nhân thành công.") |
| `profile` | Đối tượng thông tin hồ sơ tài khoản đầy đủ sau khi cập nhật (`id`, `email`, `phone`, `fullName`, `avatarUrl`, `status`, `role`, cùng các trường thông tin đặc thù theo vai trò: `gender`, `dob`, `address`, `health_notes`, `customerCode`, `staffCode`, `specialization`, `bio`...) |
| `avatarUrl` | Đường dẫn URL hình ảnh an toàn trên Cloudinary sau khi hoàn tất tải lên ảnh đại diện |
