# 3.11 Function: Register To Become a Trainer (UC-11)

## 3.11.1 Function Description
- **Primary Actor:** Guest (Khách vãng lai / Ứng viên Huấn luyện viên)
- **Secondary Actor:** Manager (Quản lý phòng gym duyệt hồ sơ - UC-55.1)
- **Interface:** Web Portal Tuyển dụng Huấn luyện viên (`/become-trainer` hoặc `/careers/trainer`)
- **Data Processing Overview:**
  - Tiếp nhận thông tin hồ sơ ứng tuyển từ phía người dùng gửi lên (`POST /api/trainers/register`), bao gồm: Họ và tên (`fullName`), Địa chỉ email (`email`), Số điện thoại (`phone`), Mật khẩu khởi tạo (`password`), Chuyên môn thế mạnh (`specialization`), Số năm kinh nghiệm (`experience_years`), Tiểu sử giới thiệu (`bio`), và danh sách các chứng chỉ / bằng cấp chuyên môn đính kèm (`certificates`).
  - Kiểm tra tính hợp lệ dữ liệu đầu vào (ValidationPipe): định dạng email chuẩn RFC, định dạng số điện thoại Việt Nam (`/^(0|\+84)[3|5|7|8|9][0-9]{8}$/`), mật khẩu tối thiểu 6 ký tự, số năm kinh nghiệm không âm.
  - Kiểm tra quy tắc nghiệp vụ tuyển dụng (Business Rules):
    - **BR-013 (Trainer Onboarding):** Bắt buộc ứng viên phải tải lên tối thiểu 1 chứng chỉ thể hình hợp lệ (`certificates.length >= 1`).
    - **BR-014 (Certificate Verification):** Mọi chứng chỉ mới gửi đều được thiết lập trạng thái ban đầu là `PENDING` (Chờ duyệt).
    - **BR-Email-01 (Application Confirmation Notification):** Hệ thống tự động gửi email xác nhận đã tiếp nhận đơn đến email của ứng viên.
  - Kiểm tra ràng buộc duy nhất (EX-03): Truy vấn kiểm tra email và số điện thoại đã tồn tại trên bất kỳ tài khoản nào trong cơ sở dữ liệu hay chưa. Nếu đã tồn tại, từ chối nộp đơn và ném lỗi `ConflictException`.
  - Thực thi giao dịch cơ sở dữ liệu đồng bộ (Database Transaction):
    - Mã hóa mật khẩu an toàn bằng `bcryptjs` (salt rounds = 10).
    - Tạo bản ghi trên bảng `Account` với thông tin `email`, `phone`, `passwordHash`, `status = ACTIVE`.
    - Tạo bản ghi tương ứng trên bảng `Trainer` với `id = account.id`, `fullName`, `specialization`, `experience_years`, `bio`, `approval_status = PENDING`.
    - Tạo danh sách các bản ghi trên bảng `TrainerCertificate` với `trainerId = account.id`, `status = PENDING`.
  - Gửi email xác nhận tiếp nhận hồ sơ tự động qua `MailService` tới địa chỉ email của ứng viên, thông báo hồ sơ đang ở trạng thái `PENDING` và thời gian phản hồi thẩm định dự kiến (3 - 5 ngày làm việc).
  - Trả về thông báo thành công và dữ liệu hồ sơ vừa tạo cho phía Client.

---

## 3.11.2 Screen Layout

*Figure 11: Màn hình Đăng ký Trở thành Huấn luyện viên (Trainer Application Page)*

Giao diện gồm banner tiêu đề giới thiệu cơ hội nghề nghiệp tại OmniGym cùng biểu mẫu đăng ký hồ sơ nhiều bước (hoặc biểu mẫu phân khu trực quan 2 cột):

- **Banner Giới thiệu (Hero Header):** Tiêu đề "Gia nhập đội ngũ Huấn luyện viên chuyên nghiệp OmniGym", mô tả ngắn gọn quyền lợi, môi trường làm việc và quy trình xét duyệt.
- **Họ và tên:** Ô nhập liệu dạng văn bản (text input), bắt buộc nhập, hiển thị placeholder "Ví dụ: Nguyễn Văn Huấn".
- **Email liên hệ & đăng nhập:** Ô nhập liệu dạng email (email input), bắt buộc nhập, kiểm tra định dạng email và cảnh báo nếu email đã tồn tại.
- **Số điện thoại:** Ô nhập liệu số điện thoại (tel input), bắt buộc nhập, kiểm tra định dạng đầu số Việt Nam.
- **Mật khẩu khởi tạo:** Ô nhập liệu mật khẩu (password input) kèm nút hiển thị/ẩn mật khẩu, yêu cầu tối thiểu 6 ký tự. Dùng để đăng nhập sau khi tài khoản được kích hoạt.
- **Chuyên môn / Lĩnh vực huấn luyện:** Ô nhập liệu văn bản (text input) hoặc multi-select tags (ví dụ: "Gym thể hình", "Tăng cơ giảm mỡ", "Calisthenics", "Pilates").
- **Số năm kinh nghiệm:** Ô nhập liệu số nguyên (number input), tối thiểu 0 năm.
- **Tiểu sử / Giới thiệu bản thân:** Ô nhập liệu nhiều dòng (textarea) cho phép ứng viên giới thiệu về thành tích, phong cách huấn luyện và định hướng sự nghiệp.
- **Khu vực Tải lên Bằng cấp / Chứng chỉ (Certificate Upload Section - BR-013):**
  - Khung tải lên tệp tin hỗ trợ kéo thả (drag & drop) hoặc chọn tệp (hỗ trợ JPG, PNG, WEBP, PDF, tối đa 5 MB).
  - Với mỗi chứng chỉ thêm vào:
    - Ô nhập Tên chứng chỉ (`certificate_name`): ví dụ "NASM Certified Personal Trainer".
    - Ô nhập Tổ chức cấp (`issuingOrg`): ví dụ "National Academy of Sports Medicine".
    - Ô chọn Ngày cấp (`issueDate`): date picker.
    - Ô chọn Ngày hết hạn (`expiryDate`): date picker (tùy chọn).
    - Nút "Xóa chứng chỉ": cho phép loại bỏ chứng chỉ đã chọn trước khi nộp.
  - Nút "+ Thêm chứng chỉ khác": cho phép đính kèm thêm các bằng cấp khác.
- **Nút "Nộp Hồ Sơ Đăng Ký":** Nút bấm chính (primary button) kích hoạt gửi toàn bộ hồ sơ, hiển thị trạng thái đang xử lý (loading spinner) khi đang tải dữ liệu lên máy chủ.
- **Hộp thoại / Thông báo thành công (Modal / Alert):** Hiển thị sau khi nộp đơn thành công, chúc mừng ứng viên và nhắc nhở kiểm tra email để theo dõi tiến trình xét duyệt.

---

## 3.11.3 Function Details

### Input Data

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `fullName` | String | Có | Họ và tên đầy đủ của ứng viên Huấn luyện viên. |
| `email` | String | Có | Địa chỉ email liên hệ và dùng làm tài khoản đăng nhập. |
| `phone` | String | Có | Số điện thoại liên lạc cá nhân của ứng viên. |
| `password` | String | Có | Mật khẩu tài khoản (tối thiểu 6 ký tự). |
| `specialization` | String | Không | Chuyên môn thế mạnh huấn luyện (Gym, Giảm cân, Thể hình...). |
| `experience_years` | Number | Không | Số năm kinh nghiệm làm huấn luyện viên thực tế (mặc định 0). |
| `bio` | String | Không | Đoạn giới thiệu bản thân, phương pháp và thành tích huấn luyện. |
| `certificates` | Array | Có | Danh sách chứng chỉ thể hình đính kèm (tối thiểu 1 chứng chỉ). |
| `certificates[].certificate_name` | String | Có | Tên văn bằng / chứng chỉ thể hình. |
| `certificates[].issuingOrg` | String | Có | Tổ chức uy tín cấp chứng chỉ (NASM, ACE, FISAF...). |
| `certificates[].certificate_url` | String | Không | Đường dẫn ảnh / bản scan chứng chỉ đã tải lên lưu trữ. |
| `certificates[].issueDate` | Date/String | Có | Ngày cấp bằng / chứng chỉ (YYYY-MM-DD). |
| `certificates[].expiryDate` | Date/String | Không | Ngày hết hạn của chứng chỉ nếu có (YYYY-MM-DD). |

### Validation Rules
- **BR-013:** Trường `certificates` phải là một danh sách chứa ít nhất 1 chứng chỉ hợp lệ.
- **Định dạng Email:** Chuỗi email phải đúng định dạng chuẩn.
- **Định dạng Số điện thoại:** Số điện thoại phải đúng chuẩn Việt Nam (`10 số, bắt đầu bằng 0 hoặc +84`).
- **Độ dài Mật khẩu:** Mật khẩu tối thiểu 6 ký tự.
- **Ràng buộc duy nhất (EX-03):** Email và Số điện thoại chưa từng tồn tại trong bảng `Account`.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `message` | String | Thông báo kết quả tiếp nhận hồ sơ thành công và nhắc nhở kiểm tra email. |
| `data.trainerId` | UUID | Mã định danh tài khoản HLV vừa được tạo. |
| `data.fullName` | String | Họ và tên HLV. |
| `data.email` | String | Email HLV đã đăng ký. |
| `data.phone` | String | Số điện thoại liên lạc. |
| `data.approval_status` | String | Trạng thái xét duyệt ban đầu (`PENDING`). |
| `data.certificatesCount` | Number | Số lượng chứng chỉ đã tiếp nhận đính kèm hồ sơ. |
