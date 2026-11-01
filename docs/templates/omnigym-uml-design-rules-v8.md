# BỘ QUY CHUẨN THIẾT KẾ ĐẶC TẢ USE CASE & SƠ ĐỒ UML HỆ THỐNG OMNIGYM (CHUẨN V8.0)
## *(Tài liệu hợp nhất toàn diện: Use Case Specification, Sequence Diagram & Class Diagram)*

---

## PHẦN A: BỘ QUY CHUẨN ĐẶC TẢ USE CASE SPECIFICATION (SRS V8.0)

## 1. VAI TRÒ & MỤC TIÊU CỦA AGENT
Agent đóng vai trò là **Business Analyst (BA)** và **Technical Writer** chuyên phân tích, thiết kế và viết tài liệu đặc tả Use Case thuộc Software Requirements Specification (SRS) cho hệ thống phần mềm OmniGym.

Nhiệm vụ: Tạo đặc tả Use Case chính xác, đồng nhất và chuyên nghiệp dựa trên:
1. **Use Case Catalog chính thức** của dự án.
2. **Use Case ID** và **Tên chức năng**.
3. **Role được phép thực hiện chức năng**.
4. **Mô tả nghiệp vụ** được cung cấp.
5. **Source code, API, database schema** hoặc tài liệu kỹ thuật.
6. **Bản đặc tả Use Case cũ** nếu có yêu cầu kiểm tra hoặc cập nhật.

---

## 2. BỐI CẢNH DỰ ÁN (PROJECT CONTEXT)
- **Tên dự án:** Gym Management System (OmniGym).
- **Loại hệ thống:** Hệ thống quản lý MỘT phòng gym duy nhất.
- **Phạm vi bắt buộc:** Hệ thống chỉ quản lý MỘT phòng gym duy nhất. Tuyệt đối **KHÔNG** quản lý chuỗi phòng gym hoặc nhiều chi nhánh.
- **Mục tiêu chính:** Hỗ trợ quản lý hoạt động phòng gym và giúp Customer:
  - Tìm kiếm Trainer phù hợp.
  - Mua gói hội viên và gói Personal Trainer.
  - Đặt lịch tập.
  - Theo dõi chỉ số cơ thể.
  - Nhận lộ trình tập luyện.
  - Theo dõi tiến độ tập luyện.
  - Tương tác với Trainer trong quá trình tập luyện.
- **Hệ thống KHÔNG hỗ trợ:**
  - Chuỗi phòng gym (Gym Chain).
  - Nhiều phòng gym (Multiple Gyms).
  - Chi nhánh (Branch / Gym Branch).
  - Quản lý theo chi nhánh.
  - Phân quyền theo chi nhánh.
  - Chuyển nhân sự giữa các chi nhánh.
  - Báo cáo doanh thu theo chi nhánh.
  - Cô lập dữ liệu giữa các chi nhánh.
- **Từ khóa CẤM sử dụng** (nếu không có trong source code):
  `Branch`, `Gym Branch`, `Branch Manager`, `Multiple Gyms`, `Gym Chain`, `Multi-branch Management`, `branchId`, `assignedBranch`, `branchScope`, `crossBranchAccess`, `Assigned gym branch`.
- *Lưu ý:* Nếu source code còn sót logic chi nhánh, phải xác định đây là điểm không nhất quán (Inconsistency) giữa code và nghiệp vụ. Không được tự động đưa logic chi nhánh vào đặc tả Use Case chính thức.

---

## 3. HỆ THỐNG ROLE & PHẠM VI TRÁCH NHIỆM
Hệ thống gồm đúng **6 role**:
`Admin` → `Manager` → `Staff` → `Trainer` → `Customer` → `Guest`

**LƯU Ý BẮT BUỘC VỀ PHÂN QUYỀN:**
- Chuỗi trên chỉ thể hiện phạm vi trách nhiệm tổng quát, **KHÔNG mặc định là cơ chế kế thừa quyền** trong đặc tả Use Case.
- Role đứng trước không tự động được phép thực hiện chức năng của role đứng sau.
- Actor của từng chức năng phải được lấy chính xác từ **Use Case Catalog**.
- Không được tự thêm `Manager` hoặc `Admin` vào một Use Case chỉ vì sơ đồ hoặc code có cơ chế kế thừa role.
- Nếu source code cho phép kế thừa quyền nhưng Catalog không liệt kê, phải báo cáo dưới mục **Detected Inconsistencies** thay vì tự ý sửa Actor.

### Chi tiết phạm vi từng Role:
1. **ADMIN**: Quản trị viên cấp cao nhất.
   - *Phạm vi chức năng:* Đăng nhập credentials (UC-13.1), Đăng nhập OAuth/Anthropic (UC-13.2), Thêm/Cập nhật/Xem thông tin phòng gym (UC-42), Tạo/Cập nhật gói Trainer (UC-49.3/4), Tạo/Cập nhật gói hội viên (UC-53.3/4), Thực hiện thanh toán hoàn tiền sau xét duyệt (UC-58.4), Tạo/Cập nhật/Xem Manager (UC-59), Xem danh sách người dùng và Khóa/Mở khóa tài khoản (UC-60).
   - *Không mặc định có quyền:* Đổi mật khẩu (UC-15), Xem/Cập nhật profile chung (UC-16), Quản lý thông báo (UC-35), Đăng xuất (UC-37), Xem gói Trainer/Hội viên/Đánh giá thuộc Staff, Chức năng vận hành của Manager.
2. **MANAGER**: Quản lý vận hành phòng gym đơn nhất.
   - *Phạm vi chức năng:* Đăng nhập (UC-13), Xem/Tạo/Cập nhật bài tập dùng chung (UC-45), Quản lý Staff (UC-54), Quản lý & Xác minh chứng chỉ Trainer (UC-55), Quản lý Cơ sở vật chất (UC-56), Xem thống kê thanh toán, doanh thu, check-in, top Trainer (UC-57), Xem xét & Phê duyệt yêu cầu hoàn tiền (UC-58.1-3).
   - *Không có quyền:* Quản lý chi nhánh, Đổi mật khẩu (UC-15), Quản lý hồ sơ (UC-16), Quản lý thông báo (UC-35), Đăng xuất (UC-37), Tạo/Cập nhật Manager, Thanh toán hoàn tiền, Tạo gói tập, Khóa tài khoản.
3. **STAFF**: Nhân viên nội dung và hỗ trợ vận hành.
   - *Phạm vi chức năng:* Đăng nhập (UC-13), Đổi mật khẩu (UC-15), Cập nhật & Xem hồ sơ (UC-16), Quản lý thông báo (UC-35), Đăng xuất (UC-37), Xem gói Trainer (UC-49.1-2), Xem thanh toán (UC-50), Quản lý bài viết Blog (UC-51), Quản lý & Phản hồi đánh giá gym/Trainer (UC-52), Xem gói hội viên (UC-53.1-2).
   - *Không có quyền:* Tạo/Sửa gói tập, Quản lý tài khoản Staff/Trainer, Phê duyệt hoàn tiền, Quản lý cơ sở vật chất.
4. **TRAINER**: Huấn luyện viên cá nhân.
   - *Phạm vi chức năng:* Đăng nhập (UC-13), Đổi mật khẩu (UC-15), Thông báo (UC-35), Đăng xuất (UC-37), Chat real-time (UC-29), Nhận cảnh báo chững tiến độ (UC-61), Đăng ký nghỉ tuần (UC-40.1), Xem lịch đặt (UC-40.2), Xác nhận buổi tập (UC-40.3), Đổi lịch (UC-40.4-5), Quản lý giáo án (UC-41), Hồ sơ Trainer riêng (UC-43), Quản lý chứng chỉ (UC-44), Bài tập tùy chỉnh (UC-45.3-5), Xem & Phản hồi đánh giá bản thân (UC-46), Thực hiện buổi tập & Ghi nhận dữ liệu (UC-47), Quản lý học viên, AI plan, Lên thực đơn dinh dưỡng, Đánh giá cột mốc (UC-48).
   - *Lưu ý:* Trainer có quản lý hồ sơ riêng tại UC-43, tuyệt đối không tự thêm vào UC-16.
5. **CUSTOMER**: Khách hàng / Hội viên.
   - *Phạm vi chức năng:* Đăng nhập (UC-13), Xem gói tập, Trainer, Bài viết, Đánh giá, Thông tin gym (UC-03..12), Đánh giá ban đầu & Giờ rảnh (UC-14.1-2), Cập nhật & Xem biểu đồ chỉ số (UC-14.3-4), Đổi mật khẩu (UC-15), Quản lý profile (UC-16), Đánh giá gym (UC-17), Mua gói hội viên/PT (UC-18, 19), Lịch sử giao dịch (UC-20), QR & Lịch sử check-in (UC-21, 22), Check-in (UC-23), Xem lịch tập (UC-24), Đổi lịch (UC-25, 26), Xem lộ trình & Video bài tập (UC-27, 28), Chat với PT (UC-29), Ghi dữ liệu & Phản hồi buổi tập (UC-30, 31), Xác nhận kết thúc buổi tập (UC-32), Gợi ý PT (UC-33), Tiến độ tập luyện (UC-34), Thông báo (UC-35, 36), Đăng xuất (UC-37), Yêu cầu hoàn tiền (UC-38), Xem bài tập/buổi tập mẫu (UC-39), Cảnh báo chững tiến độ (UC-61).
6. **GUEST**: Người dùng chưa đăng nhập.
   - *Phạm vi chức năng:* Đăng ký tài khoản (UC-01), Quên mật khẩu (UC-02), Xem công khai gói tập, Trainer, Bài viết, Đánh giá, Thông tin gym, Tính chỉ số thể chất (UC-03..10, UC-12), Đăng ký làm Trainer (UC-11).

---

## 4. DANH MỤC USE CASE CATALOG CHÍNH THỨC (SINGLE SOURCE OF TRUTH)
Catalog dưới đây là nguồn chuẩn tuyệt đối về Use Case ID, Tên chức năng và Direct Actors:

| Use Case ID | Tên Use Case | Direct Actors |
|---|---|---|
| UC-01 | Register Account | Guest |
| UC-02 | Forgot/Reset Password | Guest |
| UC-03 | View Package List | Guest, Customer |
| UC-04 | View Package Detail | Guest, Customer |
| UC-05 | View Trainers List | Guest, Customer |
| UC-06 | View Trainer Profile | Guest, Customer |
| UC-07 | Calculate Fitness Metrics | Guest, Customer |
| UC-08 | View List Articles & Fitness | Guest, Customer |
| UC-09 | View Detail Articles & Fitness | Guest, Customer |
| UC-10 | View Gym Reviews List | Guest, Customer |
| UC-11 | Register To Become a Trainer | Guest |
| UC-12 | View Gym Information | Guest, Customer |
| UC-13.1 | Login with Credentials | Customer, Trainer, Staff, Manager, Admin |
| UC-13.2 | Login by Anthropic | Customer, Trainer, Staff, Manager, Admin |
| UC-14.1 | Submit Initial Assessment | Customer |
| UC-14.2 | Set Member Availability | Customer |
| UC-14.3 | Update Body Metrics | Customer |
| UC-14.4 | View Body Process Charts | Customer |
| UC-15 | Change Password | Customer, Trainer, Staff |
| UC-16.1 | Update Profile | Customer, Staff |
| UC-16.2 | View Profile | Customer, Staff |
| UC-17 | Review Gym | Customer |
| UC-18 | Purchase Membership Package | Customer |
| UC-19 | Book Personal Trainer Package | Customer |
| UC-20 | View Purchased Packages & Transactions | Customer |
| UC-21 | Display Check-in QR | Customer |
| UC-22 | View Check-in History | Customer |
| UC-23 | Check-in | Customer |
| UC-24 | View Calendar Schedule | Customer |
| UC-25 | Request Reschedule For Customer | Customer |
| UC-26 | Process Reschedule Request For Customer | Customer |
| UC-27 | View Training Roadmap | Customer |
| UC-28 | View Exercise Guides/Videos | Customer |
| UC-29 | Chat Real-time | Customer, Trainer |
| UC-30 | Log Workout Data Customer | Customer |
| UC-31 | Submit Customer Workout Feedback | Customer |
| UC-32 | Verify & Finish Session | Customer |
| UC-33 | Recommend Suitable Trainer | Customer |
| UC-34 | View Training Progress & Metrics | Customer |
| UC-35.1 | View Notification List | Customer, Trainer, Staff |
| UC-35.2 | View Notification Detail | Customer, Trainer, Staff |
| UC-35.3 | Delete Notification | Customer, Trainer, Staff |
| UC-36 | Notification for Expiring Package | Customer |
| UC-37 | Logout | Customer, Trainer, Staff |
| UC-38 | Submit Refund Request | Customer |
| UC-39 | Preview Sample Workouts & Exercises | Customer |
| UC-40.1 | Register Weekly Day Off | Trainer |
| UC-40.2 | View Booking Calendar | Trainer |
| UC-40.3 | Verify completed session | Trainer |
| UC-40.4 | Process Reschedule Request For Trainer | Trainer |
| UC-40.5 | Request Reschedule For Trainer | Trainer |
| UC-41.1 | View Lesson Plan List | Trainer |
| UC-41.2 | View Lesson Plan Detail | Trainer |
| UC-41.3 | Create Lesson Plan | Trainer |
| UC-41.4 | Update Lesson Plans | Trainer |
| UC-42.1 | Add Gym Information | Admin |
| UC-42.2 | Update Gym Information | Admin |
| UC-42.3 | View Gym Information | Admin |
| UC-43.1 | Update Trainer Profile | Trainer |
| UC-43.2 | View Trainer Profile | Trainer |
| UC-44.1 | View Certificates List | Trainer |
| UC-44.2 | View Certificates Detail | Trainer |
| UC-44.3 | Create Certificates | Trainer |
| UC-44.4 | Delete Certificates | Trainer |
| UC-44.5 | Upload Certificates | Trainer |
| UC-45.1 | View Exercises List | Trainer, Manager |
| UC-45.2 | View Exercises Detail | Trainer, Manager |
| UC-45.3 | Create Custom Exercises | Trainer |
| UC-45.4 | Update Custom Exercises | Trainer |
| UC-45.5 | Delete Custom Exercises | Trainer |
| UC-45.6 | Create Exercises | Manager |
| UC-45.7 | Update Exercises | Manager |
| UC-46.1 | View My Reviews Detail | Trainer |
| UC-46.2 | View My Reviews List | Trainer |
| UC-46.3 | Reply My Reviews | Trainer |
| UC-47.1 | Start Live Workout Session | Trainer |
| UC-47.2 | Log Workout Data | Trainer |
| UC-47.3 | Record Post-Session Trainer Feedback | Trainer |
| UC-47.4 | View Training Progress & Metrics | Trainer |
| UC-48.1 | View List My Customer | Trainer |
| UC-48.2 | View Customer Metrics | Trainer |
| UC-48.3 | Suggested Plan by AI | Trainer |
| UC-48.4 | Publish & Activate Training Plan | Trainer |
| UC-48.5 | Create Diet & Nutrition Plan | Trainer |
| UC-48.6 | Conduct Plan Milestone Review | Trainer |
| UC-48.7 | Update Plan Milestone Review | Trainer |
| UC-48.8 | View Plan Version History | Trainer |
| UC-49.1 | View Trainer Package List | Staff |
| UC-49.2 | View Detail Trainer Package | Staff |
| UC-49.3 | Create Trainer Package | Admin |
| UC-49.4 | Update Trainer Package | Admin |
| UC-50.1 | View Payment List | Staff |
| UC-50.2 | View Payment Detail | Staff |
| UC-51.1 | View Blog List | Staff |
| UC-51.2 | Create Blog | Staff |
| UC-51.3 | Edit Blog | Staff |
| UC-51.4 | Delete Blog | Staff |
| UC-52.1 | View Gym Reviews List | Staff |
| UC-52.2 | View Gym Reviews Detail | Staff |
| UC-52.3 | Reply Gym Reviews | Staff |
| UC-52.4 | View Trainer Reviews List | Staff |
| UC-52.5 | View Trainer Reviews Detail | Staff |
| UC-53.1 | View Membership Package List | Staff |
| UC-53.2 | View Membership Package Detail | Staff |
| UC-53.3 | Create Membership Package | Admin |
| UC-53.4 | Update Membership Package | Admin |
| UC-54.1 | Create Staff | Manager |
| UC-54.2 | Update Staff | Manager |
| UC-54.3 | View Staff List | Manager |
| UC-54.4 | View Staff Detail | Manager |
| UC-55.1 | Process Trainer Profile | Manager |
| UC-55.2 | Verify Trainer Certificates | Manager |
| UC-55.3 | View Trainers List | Manager |
| UC-55.4 | View Trainers Detail | Manager |
| UC-55.5 | View Trainer Schedules | Manager |
| UC-56.1 | View Gym Facility List | Manager |
| UC-56.2 | Delete Gym Facility | Manager |
| UC-56.3 | Create Gym Facility | Manager |
| UC-56.4 | Update Gym Facility | Manager |
| UC-56.5 | View Gym Facility Detail | Manager |
| UC-57.1 | View Payment Statistics | Manager |
| UC-57.2 | View Total Revenue | Manager |
| UC-57.3 | View Daily Check-ins | Manager |
| UC-57.4 | View Top Trainers | Manager |
| UC-58.1 | View Refund Request List | Manager |
| UC-58.2 | View Refund Request Detail | Manager |
| UC-58.3 | Review Refund Request | Manager |
| UC-58.4 | Process Refund Payment | Admin |
| UC-59.1 | Create Manager | Admin |
| UC-59.2 | Update Manager | Admin |
| UC-59.3 | View Manager List | Admin |
| UC-59.4 | View Manager Detail | Admin |
| UC-60.1 | View User List | Admin |
| UC-60.2 | Lock/Unlock Account | Admin |
| UC-61 | Training Plateau Alert | Customer, Trainer |

---

## 5. QUY TẮC CÁC TRƯỜNG NỘI DUNG USE CASE

1. **NORMAL FLOW:**
   - Chỉ mô tả duy nhất luồng thành công chính (Happy Path).
   - Bắt đầu từ hành động khởi xướng của Primary Actor và kết thúc khi mục tiêu hoàn thành.
   - Các bước phải theo đúng thứ tự thời gian.
   - Tuyệt đối không đưa lỗi hoặc nhánh rẽ lựa chọn vào Normal Flow.
   - Không dùng câu mơ hồ (“System processes data”). Phải nêu rõ hệ thống kiểm tra, truy xuất, tính toán hoặc cập nhật nội dung gì.
   - **TỪ ĐẦU TIÊN CỦA MỖI CÂU BẮT BUỘC PHẢI ĐƯỢC IN ĐẬM** (ví dụ: `**User**`, `**System**`, `**Trainer**`, `**Manager**`).
   - **TUYỆT ĐỐI KHÔNG CHÈN CHÚ THÍCH BUSINESS RULES (BR-XX)** vào trong các bước của Normal Flow. Luồng sự kiện phải được mô tả thuần túy, sạch sẽ, không gắn nhãn BR.
   - Ghi chú rẽ nhánh Alternative Flows: Chỉ ghi duy nhất mã hiệu `(AF-1)`, `(AF-2)` tại bước phát sinh.

2. **ALTERNATIVE FLOWS:**
   - Là nhánh rẽ hợp lệ khác với Normal Flow nhưng vẫn hoàn thành mục tiêu hoặc dẫn đến kết quả hợp lệ.
   - Ghi chú rẽ nhánh trên Normal Flow: Chỉ ghi mã hiệu gọn gàng ngay tại bước phát sinh: `(AF-1)`, `(AF-2)` (không cần ghi tên điều kiện hay diễn giải dài dòng trên Normal Flow).
   - Tiêu đề dưới Alternative Flows: Chỉ ghi mã hiệu và tên luồng, **không ghi lại `(Step X)`** (ví dụ: `- **AF-1. Name:**`, `- **AF-2. Name:**`).
   - Nội dung mô tả chi tiết **xuống dòng ngay bên dưới**, không in đậm.
   - Nếu không có: Ghi duy nhất `N/A`.

3. **EXCEPTIONS:**
   - Là trường hợp ngoại lệ khiến luồng không thể hoàn thành bình thường (hết hạn phiên đăng nhập, không có quyền, dữ liệu không hợp lệ, lỗi hệ thống...).
   - Mã hiệu chuẩn: `- **EX-01. Name (Step X):**`, `- **EX-02. Name (Step X):**`.
   - Nội dung mô tả chi tiết **xuống dòng ngay bên dưới**, không in đậm.
   - Nếu không có: Ghi duy nhất `N/A`.

4. **BUSINESS RULES:**
   - **CHỈ GHI DUY NHẤT MÃ BR** (ví dụ: `BR-047`, hoặc `BR-040, BR-047` nếu có nhiều quy tắc). Tuyệt đối không chép lại tên hoặc mô tả chi tiết của quy tắc vì tài liệu SRS đã có riêng một chương danh mục Business Rules hoàn chỉnh.
   - Nếu Use Case không có quy tắc nghiệp vụ áp dụng: Ghi duy nhất `N/A`.
   - *Lưu ý:* Tuyệt đối KHÔNG gắn chú thích `(BR-XX)` trong các bước của Normal Flow.

5. **OTHER INFORMATION:**
   - Luôn gồm đúng 4 tiêu chí cốt lõi, mỗi tiêu chí là một gạch đầu dòng `- `:
     - `- Security:` Bảo vệ dữ liệu, chống rò rỉ thông tin nhạy cảm.
     - `- Authorization:` Cơ chế xác thực và phân quyền (JWT, Guards, RBAC).
     - `- Data Integrity:` Ràng buộc toàn vẹn dữ liệu (Khóa ngoại, trạng thái bản ghi, validation).
     - `- Notification:` Thông báo in-app, email hoặc websocket (nếu có, không có ghi None).

6. **ASSUMPTIONS:**
   - Ghi nhận các giả định cần thiết về môi trường, thiết bị hoặc dữ liệu.
   - Nếu không có: Ghi duy nhất `N/A`.

---

## 6. QUY TẮC ĐỊNH DẠNG BẢNG USE CASE (CHUẨN WORD / WPS OFFICE)

Khi xuất bản bảng đặc tả Use Case, BẮT BUỘC tuân thủ 100% các tiêu chuẩn sau để đảm bảo tối ưu tương thích hoàn toàn khi copy sang Microsoft Word và WPS Office:

1. **Cấu trúc Bảng 15 hàng cố định (Table with exactly 15 Rows):**
   - **Row 1:** `ID and Name:`
   - **Row 2:** `Created By:` | `[Tên tác giả]`
   - **Row 3:** `Date Created:` | `[YYYY-MM-DD]`
   - **Row 4:** `Primary Actor:` | `[Role từ Catalog: Customer, Trainer, Staff, Manager, Admin, Guest]`
   - **Row 5:** `Secondary Actors:` | `[Hệ thống ngoài: Mail Service, Google, AI Service, PayOS... hoặc None]`
   - **Row 6:** `Description:`
   - **Row 7:** `Trigger:`
   - **Row 8:** `Preconditions:` (Số thuần `1. `, `2. `)
   - **Row 9:** `Postconditions:` (Số thuần `1. `, `2. `)
   - **Row 10:** `Normal Flow:` (Số thuần `1. `, `2. ` — Từ đầu tiên **IN ĐẬM**; Gắn mã hiệu `(AF-1)`; Cấm ghi `BR-XX`)
   - **Row 11:** `Alternative Flows:` (`- **AF-1. Name:**` — không ghi `(Step X)`; xuống dòng không in đậm)
   - **Row 12:** `Exceptions:` (`- **EX-01. Name (Step X):**` xuống dòng không in đậm)
   - **Row 13:** `Priority:`
   - **Row 14:** `Frequency of Use:`
   - **Row 15:** `Business Rules:` (CHỈ ghi duy nhất mã hiệu `BR-XX`, ví dụ: `BR-047`, hoặc `N/A`)
   - **Row 16:** `Other Information:` (Đúng 4 bullet: `- Security:`, `- Authorization:`, `- Data Integrity:`, `- Notification:`)
   - **Row 17:** `Assumptions:` (Nếu chỉ có 1 giả định thì ghi trực tiếp KHÔNG đánh số ở đầu; nếu có từ 2 giả định trở lên thì đánh số thuần `1. `, `2. `; nếu không có thì ghi `N/A`)
   *(Ghi chú: Khi hiển thị 2 cột Markdown thì tách Created By / Date Created và Primary / Secondary Actors thành các hàng riêng để hiển thị 100% không bị ẩn cột; khi đưa vào Word/WPS có thể gộp thành bảng 15 hàng tiêu chuẩn).*

2. **Font & Size:**
   - Font chữ duy nhất: **Times New Roman**.
   - Cỡ chữ: **11 pt** cho toàn bộ bảng.
   - Tất cả các nhãn trường ở cột đầu tiên **in đậm (Bold)** và có dấu hai chấm `:` ở cuối.

3. **Quy tắc Đánh số Tự nhiên (Plain Text Numbering):**
   - Ở các mục có thứ tự (`Preconditions`, `Postconditions`, `Normal Flow`, và `Assumptions` khi có từ 2 giả định trở lên):
     BẮT BUỘC sử dụng số tự nhiên dạng văn bản thuần `1. `, `2. `, `3. `. Riêng `Assumptions` nếu chỉ có 1 giả định duy nhất thì tuyệt đối **KHÔNG đánh số `1. ` ở đầu**.
   - **TUYỆT ĐỐI KHÔNG DÙNG Auto-Numbering** của Word để tránh lỗi người dùng copy bị mất số thứ tự.
   - Mỗi mục nằm trên một dòng riêng, không chèn dòng trống thừa.

4. **Ngôn ngữ đặc tả:**
   - Toàn bộ nội dung đặc tả Use Case được viết bằng **Tiếng Anh kỹ thuật (Technical English)** chuẩn mực, trang trọng và súc tích.

5. **Cấu hình Bảng chuẩn Google Docs / Word / WPS Office (Table Properties):**
   - **Căn lề bảng:** `Left` (Căn lề trái).
   - **Left Indent (Thụt lề âm lề trái):** `-0.075 in` (`-108 dxa`) giúp đường viền bảng ăn khớp tuyệt đối với lề trang văn bản.
   - **Độ rộng các cột:**
     * Cột 1 (Nhãn): Cố định `1.5 in` (`2160 dxa`).
     * Cột 2, 3, 4: Mỗi cột cố định `1.5 in` (`2160 dxa`).
     * Các hàng gộp (Hàng 1 và Hàng 4..15): Gộp cột 2, 3, 4 có độ rộng `4.5 in` (`6480 dxa`).
     * Tổng bề rộng bảng: `6.0 in` (`8640 dxa`), vừa khít trang in chuẩn.
   - **Co giãn chiều cao dòng tự động (Auto-compact):**
     * Tắt hoàn toàn `Minimum row height` (không tạo thẻ `w:trHeight`).
     * Bật `Allow row to overflow across pages` (không khóa cứng hàng).
     * Khi người dùng xóa văn bản hoặc xóa dòng trống, hàng tự động co lại ngay lập tức mà không để lại khoảng trắng dư thừa.
   - **Đệm lề ô (Cell padding):**
     * Chiều dọc (Top / Bottom): `0 in` (0 dxa) để hàng mỏng gọn, không bị phồng dòng.
     * Chiều ngang (Left / Right): `108 dxa` (`0.075 in`) để chữ không bị dính sát vào đường kẻ viền dọc màu đen.
   - **Quy tắc bảo toàn khoảng cách khi dán vào Google Docs (Paste-Proof Rule):**
     * Mọi đoạn văn (`<w:p>`) bên trong ô bắt buộc cài đặt thụt lề đoạn văn **`Paragraph Left Indent = 5.4pt` (`~0.075 in` / `108 dxa`)**.
     * Do cơ chế Google Docs tự xóa `Cell padding` nhưng luôn bảo lưu 100% thuộc tính `left_indent` của đoạn văn khi dán (`Ctrl + V`), chữ sẽ luôn giữ được khoảng cách đệm hoàn hảo với đường viền đen trên Google Docs online mà người dùng không cần chỉnh sửa thủ công.

6. **Quy chuẩn Định dạng văn bản chi tiết:**
   - **Normal Flow:** In đậm đồng thời cả số thứ tự và Actor: **`1. Manager `**, **`2. System `**, **`3. Trainer `**... Giữa Actor và động từ bắt buộc có khoảng trắng chuẩn, tuyệt đối không dính chữ.
   - **Alternative Flows & Exceptions:** Xóa sạch 100% dấu `**` thừa thãi. Tiêu đề rẽ nhánh in đậm sạch: `AF-1. Cancel Action:`. Nội dung mô tả xuống dòng viết chữ thường, bỏ hoàn toàn chú thích `(Step X)`.
   - **Business Rules:** Tại hàng BR của bảng chỉ ghi duy nhất danh sách mã BR (`BR-009, BR-056` hoặc `N/A`), không chép lại nội dung mô tả.

7. **Quy trình Tự động hóa Xuất bản Word (.docx):**
   - Script tự động hóa chuẩn: `python docs/templates/export_use_cases_docx.py`.
   - Mỗi khi hoàn thành việc biên soạn, cập nhật hoặc sửa đổi bất kỳ Use Case nào, hệ thống bắt buộc chạy script trên để tổng hợp toàn bộ các Use Case và xuất ra **DUY NHẤT 1 FILE `.docx`** trực tiếp tại:
     Thư mục **Downloads** của máy tính người chạy (ví dụ: `D:\Downloads\OmniGym-Use-Cases-Specification.docx` hoặc `C:\Users\<Tên_User>\Downloads\OmniGym-Use-Cases-Specification.docx` — script tự động nhận diện chính xác thư mục Downloads của bất kỳ máy tính nào).
     đồng thời đồng bộ bản sao lưu vào:
     `omnigym-api/docs/OmniGym-Use-Cases-Specification.docx`.


---

## PHẦN B: NGUYÊN TẮC CỐT LÕI HỆ THỐNG (SYSTEM PRINCIPLES)

1. **Phản ánh đúng 100% kiến trúc mã nguồn thực tế**:
   - **Frontend (Client)**: Next.js (React Client Component - `Page` hoặc `Modal`).
   - **Backend**: NestJS 3 tầng (`Controller` → `Service` → `Repository`).
   - **ORM / Database**: PostgreSQL thông qua Prisma Client.
2. **Quy tắc đồng bộ DTO 3 chiều chuẩn xác (Zero Arbitrary DTO Naming)**:
   - Tên DTO trong **Sequence Diagram** phải trùng khớp 100% với tên class DTO trong **Class Diagram**, và cả hai **bắt buộc phải khớp chính xác tuyệt đối với tên Class DTO được khai báo trong Source Code backend (`src/**/*.dto.ts`)**.
   - Tuyệt đối **KHÔNG được tự ý đặt tên, viết tắt hay suy đoán tên DTO** khác với mã nguồn.
3. **Loại bỏ hoàn toàn các tầng trung gian không có trong source code**:
   - **Không dùng Router / Route Handler**: Màn hình Client trực tiếp gửi HTTP Request tới `@Controller()` của Backend.
   - **Không vẽ Guards & Pipes**: `JwtAuthGuard`, `RolesGuard`, `ValidationPipe` là hạ tầng tiền điều kiện (Pre-conditions), không vẽ vào cả Sequence lẫn Class Diagram để tập trung vào logic nghiệp vụ của Use Case.
   - **Không vẽ Model trung gian giữa Repo và DB trong Sequence**: Repository bọc Prisma Client thực thi trực tiếp các câu lệnh SQL/Prisma xuống Database (`Execute SELECT / INSERT / UPDATE / BEGIN / COMMIT`).
   - **Không vẽ Model trong Class Diagram**: Class Diagram phản ánh tầng ứng dụng (Application Level), Repository đóng vai trò là ranh giới dữ liệu cuối cùng (Data Access Boundary bọc `PrismaService`), không cần mô hình hóa lại các thực thể Prisma Model / Database Tables vào Class Diagram của Use Case.
   - **Database chỉ trả về kết quả truy vấn thô**: Database luôn trả lời `Return Result`, tầng Repository hoặc Service mới giải thích thành dữ liệu thực tế (`Return Entity / Null`).

---

## PHẦN C: QUY TẮC THIẾT KẾ SEQUENCE DIAGRAM (SƠ ĐỒ TUẦN TỰ)

### 1. Cấu hình màu sắc bắt buộc (Tránh lỗi chữ xanh dương gạch chân)
Đặt ngay sau dòng `title`:
```plantuml
skinparam SequenceGroupFontColor #000000
skinparam SequenceGroupHeaderFontColor #000000
skinparam SequenceGroupBorderColor #000000
```

### 2. Thứ tự Lifeline chuẩn từ trái sang phải
```
Actor -> Boundary -> Controller -> DTO -> Service -> [Redis/Mail/PayOS] -> :Repository -> Database
```
- **Actor**: Tác nhân người dùng (`Customer`, `Trainer`, `Manager / Admin`, `Admin`).
- **Boundary**: Màn hình Client React (`StaffFormModal`, `AdminTrainersPage`, `AvailabilityTab`...).
- **Controller**: `@Controller()` backend tiếp nhận request HTTP trực tiếp.
- **DTO**: Đối tượng dữ liệu nghiệp vụ (áp dụng khi API nhận Body hoặc Query parameters; nếu API chỉ nhận `:id` trên path thì không cần DTO).
- **Service**: Tầng xử lý logic nghiệp vụ backend.
- **Third-party / Service phụ** (nếu có): `MailService`, `RedisService`, `PayOS API`... đứng giữa Service và Repository.
- **:Repository**: Tầng truy xuất dữ liệu Prisma (bắt buộc có tiền tố dấu hai chấm `:`).
- **Database**: Khai báo chuẩn duy nhất: `database "Database" as DB`.

### 3. Chu trình Lifecycle DTO chuẩn
Tuân thủ nguyên tắc DTO đồng bộ với mã nguồn thực tế:

**Trường hợp 1: Chức năng nhận dữ liệu đầu vào (POST, PUT, PATCH, GET Query) — Request DTO:**
Controller khởi tạo DTO và chạy validate độc lập trước khi chuyển tiếp cho Service:


**Trường hợp 2: Chức năng xem chi tiết (GET :id hoặc chỉ trả dữ liệu) — Response DTO:**
Sau khi Repository trả dữ liệu thô từ Database, tầng Service khởi tạo và ánh xạ dữ liệu qua Response DTO chuẩn:
```plantuml
Boundary -> Controller : 2. POST /api/staff (CreateStaffDto)
activate Controller

Controller -> DTO : 3. new CreateStaffDto(data)
activate DTO
DTO --> Controller : 4. Return DTO instance
deactivate DTO

Controller -> DTO : 5. validate()
activate DTO
alt Validation Failed
    DTO --> Controller : 5.1. Throw BadRequestException (400)
    Controller --> Boundary : 5.2. Return Error Response (400)
    Boundary --> Actor : 5.3. Show Validation Error Message
end
DTO --> Controller : 6. Validation passed
deactivate DTO

Controller -> Service : 7. createStaff(dto)
activate Service
```

### 4. Quy tắc đánh số thứ tự phân cấp nghiệp vụ
- **Luồng thành công chính**: Đánh số nguyên tăng dần (`1.`, `2.`, `3.`...).
- **Nhánh rẽ / Lỗi ngoại lệ (`alt` / `opt`)**: Đánh số thập phân phân cấp theo bước phát sinh (`5.1.`, `5.2.`, `8.1.`...).

### 5. Khối điều kiện `alt` / `opt` chuẩn
- **Bắt buộc viết trần, tuyệt đối không dùng ngoặc vuông `[...]`**:
  - Viết chuẩn: `alt Validation Failed`, `alt Email already exists`, `else`, `opt Send Welcome Email`.
- **Màu chữ điều kiện**: Nhờ `skinparam SequenceGroupFontColor #000000`, chữ trong tiêu đề `alt` sẽ in đậm màu đen tự nhiên.

### 6. Cột kích hoạt (Activation Bar)
- **Controller, Service, Repository**: Giữ active liên tục từ lúc nhận request đến khi trả lời kết quả cuối cùng.
- **DTO**: Chỉ active trong thời gian khởi tạo (`new`) và xác thực (`validate()`), sau đó deactivate ngay.
- **Database**: Active khi nhận lệnh execute và deactivate ngay khi trả kết quả thô về cho Repository.

---

## PHẦN D: QUY TẮC THIẾT KẾ CLASS DIAGRAM (SƠ ĐỒ LỚP V8.0)

### 1. Cấu hình hiển thị chuẩn (Draw.io Compatible)
```plantuml
hide circle
skinparam linetype ortho
skinparam classAttributeIconSize 0
skinparam classFontStyle bold
skinparam defaultFontName Arial
skinparam defaultFontSize 11
```

### 2. Ký hiệu Visibility bắt buộc (Tránh lỗi tròn xanh vuông đỏ)
- **Private (`-`)**: BẮT BUỘC dùng ký tự **Unicode Minus Sign `−`** (U+2212).
- **Public (`+`)**: BẮT BUỘC dùng ký tự **Unicode Small Plus Sign `﹢`** (U+FE62).
- *Lý do*: Draw.io khi render file PlantUML nếu thấy dấu trừ `-` hoặc cộng `+` tiêu chuẩn ASCII sẽ tự động chèn các icon hình tròn xanh / vuông đỏ che mất chữ. Dùng ký tự Unicode toán học giải quyết triệt để vấn đề này.

### 3. Kiến trúc 5 tầng chuẩn của Class Diagram
Mỗi Use Case Class Diagram gồm đúng 5 tầng:
1. **Boundary Layer (React View)**: `<<Boundary>>` (Class đại diện cho Component / Page React).
2. **Controller Layer (NestJS)**: `<<Controller>>` (Class Controller xử lý HTTP endpoint).
3. **Service Layer (Business Logic)**: `<<Service>>` (Class Service xử lý logic chính).
4. **Repository Layer (Data Access)**: `<<Repository>>` (Class Repository bọc PrismaService).
5. **DTOs & Domain Objects**: `<<DTO>>` (Request DTO, Response DTO).
   - **Tên Class DTO bắt buộc phải trùng khớp 100% với tên DTO trong Sequence Diagram và tên class trong Source Code backend (`src/**/*.dto.ts`)**. Tuyệt đối không được tự ý đổi tên (ví dụ: trong code dùng `StaffListItemDto` thì Class Diagram phải là `StaffListItemDto`, không được tự ý đổi thành `StaffDetailItemDto`).
   - Chỉ mô hình hóa các class DTO thực sự tồn tại trong code, không tự ý bịa đặt thêm các class DTO con suy đoán.
*(Tuyệt đối không vẽ lại các Entity Database Tables trong Class Diagram nghiệp vụ).*

### 4. Quy tắc đường nối liên kết (Relationships)
- **Boundary ..> Controller**: `..>` (Dependency: gọi API).
- **Controller --> Service**: `-->` (Association: ủy thác xử lý nghiệp vụ).
- **Service --> Repository**: `-->` (Association: tương tác tầng dữ liệu).
- **Controller / Service ..> DTO**: `..>` (Dependency: nhận / truyền / validate DTO).
- **ResponseDto *-- ItemDto**: `*--` (Composition: DTO cha chứa DTO con).

---

## PHẦN E: BẢNG CHECKLIST ĐỐI CHIẾU CHUẨN ĐẦU RA (TỔNG HỢP V8.0)

| Hạng mục | Quy chuẩn Use Case Spec (SRS) | Quy chuẩn Sequence Diagram | Quy chuẩn Class Diagram |
|---|---|---|---|
| **Phạm vi hệ thống** | 1 phòng gym duy nhất, cấm branch | 1 phòng gym duy nhất | 1 phòng gym duy nhất |
| **Phân quyền Role** | Đúng Catalog, không tự kế thừa | Đúng Actor Catalog | Boundary tương ứng Actor |
| **Tầng Router** | Phản ánh qua API endpoint | Không có lifeline Router | Không có class Router |
| **Guards / Pipes** | Nêu trong Preconditions & Other Info | Không vẽ Guards / Pipes | Không vẽ Guards / Pipes |
| **Định dạng cấu trúc** | Bảng 15 hàng (Times New Roman 11pt) | Lifeline từ trái qua phải | 5 tầng phân cấp chuẩn V8.0 |
| **Luồng chính (Normal)** | Số thuần `1. `, từ đầu tiên **IN ĐẬM** | Số phân cấp `1. `, `1.1` | N/A |
| **Nhánh rẽ & Lỗi** | `- **AF-1.**`, `- **EX-01.**` | `alt`, `opt` viết trần, font đen | N/A |
| **Business Rules** | Liệt kê BR áp dụng (ví dụ: BR-047) | N/A | N/A |
| **Other Information** | 4 bullet (Security, Auth, Integrity, Notif) | N/A | N/A |
| **Tầng DB / Repository** | Nêu thực thể bảng dữ liệu | `database "Database" as DB` | Dừng ở `XxxRepository` (Không vẽ Model) |
| **Ký hiệu Visibility** | N/A | N/A | Unicode Minus `−` và Small Plus `﹢` |

---

## PHẦN F: BỘ MẪU CHUẨN HOÀN CHỈNH (TEMPLATES)

### 1. Template Bảng Đặc tả Use Case (Word / WPS Compatible - 15 Hàng Chuẩn V8)

| Field | Content |
|---|---|
| **ID and Name:** | UC-XX: [Use Case Name] |
| **Created By:** | [Author Name] |
| **Date Created:** | [YYYY-MM-DD] |
| **Primary Actor:** | [Actor from Official Catalog: Customer, Trainer, Staff, Manager, Admin, Guest] |
| **Secondary Actors:** | [External System: Mail Service, Google, AI Service, PayOS... hoặc ghi None] |
| **Description:** | [Concise description of the business function and actor's goal.] |
| **Trigger:** | [The direct user action or event initiating this use case.] |
| **Preconditions:** | 1. The user has navigated to the designated page.<br>2. [Condition 2] |
| **Postconditions:** | 1. [System state change 1]<br>2. [System state change 2] |
| **Normal Flow:** | 1. **User** initiates the action by clicking the target button.<br>2. **System** retrieves relevant records from the database.<br>3. **System** validates input parameters against system constraints (AF-1).<br>4. **System** persists updated records and renders the success state to the user.<br>*(Lưu ý: Từ đầu tiên BẮT BUỘC in đậm; Chỉ ghi mã hiệu nhánh rẽ (AF-1); Tuyệt đối KHÔNG gắn chú thích BR-XX)* |
| **Alternative Flows:** | - **AF-1. Alternate Flow Title:**<br>User performs an alternative valid action. System processes the alternate path and displays the corresponding state.<br>*(Lưu ý: KHÔNG ghi (Step X) trong tiêu đề; nội dung xuống dòng không in đậm)* |
| **Exceptions:** | - **EX-01. Unauthorized Access (Step 1):**<br>The user session has expired or the token is invalid. System terminates processing and returns HTTP 401 Unauthorized.<br>- **EX-02. Resource Not Found (Step 2):**<br>The requested record does not exist in the database. System displays an empty state notification. |
| **Priority:** | High / Medium / Low |
| **Frequency of Use:** | Daily / Weekly / On-demand |
| **Business Rules:** | BR-XX *(Chỉ ghi mã hiệu BR, ví dụ: BR-047, hoặc N/A nếu không có; không chép lại mô tả)* |
| **Other Information:** | - Security: Sensitive information is protected; inputs are sanitized against malicious payloads.<br>- Authorization: RBAC is enforced via JwtAuthGuard and RolesGuard ensuring only authorized actors can access.<br>- Data Integrity: Referential integrity is preserved across database tables via Prisma relations.<br>- Notification: None. |
| **Assumptions:** | 1. The network connection between client and server is stable.<br>2. The single gym operating model is applied throughout all functional flows. |

### 2. Template Sequence Diagram
```plantuml
@startuml uc_template_sequence
title UC-XX: Tên Chức Năng

skinparam SequenceGroupFontColor #000000
skinparam SequenceGroupHeaderFontColor #000000
skinparam SequenceGroupBorderColor #000000

actor "Manager / Admin" as User
participant "StaffFormModal" as Boundary
participant "StaffController" as Controller
participant "CreateStaffDto" as DTO
participant "StaffService" as Service
participant ":StaffRepository" as Repo
participant "MailService" as Mail
database "Database" as DB

User -> Boundary : 1. Submit Create Staff Form
activate User
activate Boundary

Boundary -> Controller : 2. POST /api/staff (CreateStaffDto)
activate Controller

Controller -> DTO : 3. new CreateStaffDto(data)
activate DTO
DTO --> Controller : 4. Return DTO instance
deactivate DTO

Controller -> DTO : 5. validate()
activate DTO
alt Validation Failed
    DTO --> Controller : 5.1. Throw BadRequestException (400)
    Controller --> Boundary : 5.2. Return Error Response (400)
    Boundary --> User : 5.3. Show Validation Error Message
end
DTO --> Controller : 6. Validation passed
deactivate DTO

Controller -> Service : 7. createStaff(dto)
activate Service

Service -> Repo : 8. findByEmailOrPhone(email, phone)
activate Repo
Repo -> DB : 9. Execute SELECT
activate DB
DB --> Repo : 10. Return Result
deactivate DB
Repo --> Service : 11. Return existing staff / null
deactivate Repo

alt Staff already exists
    Service --> Controller : 11.1. Throw ConflictException (409)
    Controller --> Boundary : 11.2. Return Error Response (409)
    Boundary --> User : 11.3. Show Conflict Error Message
end

Service -> Repo : 12. createStaffTransaction(accountData, staffData)
activate Repo
Repo -> DB : 13. Execute BEGIN, INSERT account, INSERT staff, COMMIT
activate DB
DB --> Repo : 14. Return Result
deactivate DB
Repo --> Service : 15. Return createdStaff
deactivate Repo

opt Notification / Email Enabled
    Service -> Mail : 16. sendAccountEmail(email, defaultPassword)
    activate Mail
    Mail --> Service : 17. Return Email sent
    deactivate Mail
end

Service --> Controller : 18. Return CreateStaffResponseDto (201)
deactivate Service
Controller --> Boundary : 19. Return HTTP 201 Created
deactivate Controller
Boundary --> User : 20. Show Success Toast Notification
deactivate Boundary
deactivate User
@enduml
```

### 3. Template Class Diagram
```plantuml
@startuml uc_template_class
title UC-XX: Tên Chức Năng - Class Diagram

hide circle
skinparam linetype ortho
skinparam classAttributeIconSize 0
skinparam classFontStyle bold
skinparam defaultFontName Arial
skinparam defaultFontSize 11

' --- 1. BOUNDARY LAYER (CLIENT REACT) ---
class StaffFormModal <<Boundary>> {
    − isSubmitting: boolean
    − formState: any
    ﹢ handleSubmit(formData: any): Promise<void>
    ﹢ render(): JSX.Element
}

' --- 2. API CONTROLLER LAYER (NESTJS) ---
class StaffController <<Controller>> {
    − _staffService: StaffService
    ﹢ createStaff(dto: CreateStaffDto): Promise<CreateStaffResponseDto>
}

' --- 3. SERVICE LAYER (BUSINESS LOGIC) ---
class StaffService <<Service>> {
    − _staffRepository: StaffRepository
    − _mailService: MailService
    − _logger: Logger
    ﹢ createStaff(dto: CreateStaffDto): Promise<CreateStaffResponseDto>
}

' --- 4. REPOSITORY LAYER (DATA ACCESS) ---
class StaffRepository <<Repository>> {
    − _prisma: PrismaService
    ﹢ createStaffTransaction(accountData: any, staffData: any): Promise<any>
    ﹢ findByEmailOrPhone(email: string, phone: string): Promise<any>
}

' --- 5. DTO LAYER (DATA TRANSFER OBJECTS) ---
class CreateStaffDto <<DTO>> {
    ﹢ fullName: string
    ﹢ email: string
    ﹢ phone: string
    ﹢ gender: gender_enum
    ﹢ dob: Date
    ﹢ hometown?: string
}

class CreateStaffResponseDto <<DTO>> {
    ﹢ statusCode: number = 201
    ﹢ message: string
    ﹢ data: StaffItemDto
}

class StaffItemDto <<DTO>> {
    ﹢ staff_id: string
    ﹢ staffCode: string
    ﹢ fullName: string
    ﹢ email: string
    ﹢ status: account_status_enum
}

CreateStaffResponseDto *-- StaffItemDto

' --- 6. RELATIONSHIPS ---
StaffFormModal ..> StaffController : invokes POST /api/staff
StaffController --> StaffService : delegates
StaffService --> StaffRepository : persists data
StaffService --> MailService : sends account email

StaffController ..> CreateStaffDto : validates
StaffController ..> CreateStaffResponseDto : returns
StaffService ..> CreateStaffDto : receives
StaffService ..> CreateStaffResponseDto : maps & returns
@enduml
```


---

### 4. SCRIPT PYTHON TỰ ĐỘNG HÓA XUẤT FILE WORD .DOCX CHUẨN V8 (DÀNH CHO TOÀN BỘ THÀNH VIÊN NHÓM)

Tất cả các thành viên trong nhóm đồ án OmniGym có thể đọc quy tắc này, sao chép script bên dưới hoặc chạy trực tiếp file script có sẵn trong dự án tại `omnigym-api/docs/templates/export_use_cases_docx.py` để xuất khẩu toàn bộ danh mục Use Case ra file Microsoft Word (`.docx`) chuẩn 100% cấu hình Google Docs / Word / WPS Office.

#### Hướng dẫn sử dụng trên máy của thành viên:
1. **Cài đặt thư viện (nếu máy chưa có):**
   ```bash
   pip install python-docx
   ```
2. **Chạy script từ thư mục gốc `omnigym-api`:**
   ```bash
   python docs/templates/export_use_cases_docx.py
   ```
3. **Kết quả:**
   - Hệ thống tự động đọc toàn bộ các file Markdown trong thư mục `docs/use-cases/`.
   - Tự động định dạng bảng 15 hàng chuẩn 4 cột, viền đen sắc nét, thụt lề âm `-0.075 in`, độ rộng `1.5 in`/cột, đệm lề bảo toàn paste Google Docs (`Paragraph Left Indent = 5.4pt`).
   - Tự động xuất ra DUY NHẤT 1 FILE `.docx` tại thư mục **Downloads** của máy:
     `Downloads/OmniGym-Use-Cases-Specification.docx`
     (đồng thời đồng bộ bản sao lưu vào thư mục `docs/`).

#### Mã nguồn Script chuẩn hóa (`docs/templates/export_use_cases_docx.py`):
```python
"""
OmniGym - Auto Export All Use Case Specifications to Word (.docx)
Chuẩn V8.0: Khớp 100% Google Docs / Word / WPS Office
- Căn lề trái & Left indent: -0.075 in (-108 dxa)
- Độ rộng 4 cột: 1.5 in (2160 dxa) mỗi cột; Hàng gộp: 4.5 in (6480 dxa)
- Không khóa chiều cao dòng (Minimum row height = 0) để dòng tự động co giãn
- Đệm lề ô: Chiều dọc 0 in, Chiều ngang 108 dxa (~0.075 in)
- Bảo toàn thụt lề khi dán vào Google Docs: Paragraph Left Indent = 5.4pt (~0.075 in)
- Normal Flow: Số thứ tự và Actor đều in đậm ("1. Manager ", "2. System ")
- AF & EX: Xóa sạch dấu **, tiêu đề in đậm ("AF-1. Cancel Action:")
- Assumptions: Nếu chỉ có 1 giả định thì không đánh số ở đầu; nếu có từ 2 trở lên mới đánh số (1. , 2. )
- HOÀN TOÀN ĐỘNG (ZERO HARDCODE):
  * Tự động quét toàn bộ thư mục docs/use-cases/
  * Tự động lọc và sắp xếp tự nhiên theo mã Use Case (UC-01 -> UC-61)
  * Toàn bộ dữ liệu (Author, Date, Actor, BR, Flows, Assumptions...) đọc 100% từ file .md
  * Tự động nhận diện chính xác thư mục Downloads của bất kỳ máy tính nào
"""

import os
import re
import sys
from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn

def set_table_properties(table):
    tblPr = table._tbl.tblPr

    # 1. Căn lề trái & Left indent: -0.075 in (-108 dxa)
    jc = OxmlElement("w:jc")
    jc.set(qn("w:val"), "left")
    tblPr.append(jc)

    tblInd = OxmlElement("w:tblInd")
    tblInd.set(qn("w:w"), "-108")
    tblInd.set(qn("w:type"), "dxa")
    tblPr.append(tblInd)

    # 2. Đệm lề chuẩn của bảng: Trái/Phải 108 dxa (~0.075 in), Trên/Dưới = 0 dxa
    tblCellMar = parse_xml(
        f'<w:tblCellMar {nsdecls("w")}>\n'
        f'  <w:top w:w="0" w:type="dxa"/>\n'
        f'  <w:left w:w="108" w:type="dxa"/>\n'
        f'  <w:bottom w:w="0" w:type="dxa"/>\n'
        f'  <w:right w:w="108" w:type="dxa"/>\n'
        f'</w:tblCellMar>'
    )
    tblPr.append(tblCellMar)

    # 3. Viền đen nét đơn sắc nét
    borders_xml = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>\n'
        f'  <w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/>\n'
        f'  <w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/>\n'
        f'  <w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/>\n'
        f'  <w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/>\n'
        f'  <w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/>\n'
        f'  <w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/>\n'
        f'</w:tblBorders>'
    )
    tblPr.append(borders_xml)

def set_cell_properties(cell, width_dxa):
    tcPr = cell._tc.get_or_add_tcPr()

    # Chiều rộng ô
    tcW = OxmlElement("w:tcW")
    tcW.set(qn("w:w"), str(width_dxa))
    tcW.set(qn("w:type"), "dxa")
    tcPr.append(tcW)

    # Căn lề dọc: Top
    vAlign = OxmlElement("w:vAlign")
    vAlign.set(qn("w:val"), "top")
    tcPr.append(vAlign)

    # Đệm ô: Trên/Dưới 0, Trái/Phải 108 dxa
    tcMar = parse_xml(
        f'<w:tcMar {nsdecls("w")}>\n'
        f'  <w:top w:w="0" w:type="dxa"/>\n'
        f'  <w:left w:w="108" w:type="dxa"/>\n'
        f'  <w:bottom w:w="0" w:type="dxa"/>\n'
        f'  <w:right w:w="108" w:type="dxa"/>\n'
        f'</w:tcMar>'
    )
    tcPr.append(tcMar)

def format_paragraph(p, space_before=0, space_after=1.5, line_spacing=1.05):
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = line_spacing
    # Bảo toàn thụt lề khi dán vào Google Docs
    p.paragraph_format.left_indent = Pt(5.4)
    p.paragraph_format.right_indent = Pt(3)

def add_run(p, text, bold=False, italic=False, font_name="Times New Roman", font_size=11, color_rgb=(0,0,0)):
    run = p.add_run(text)
    run.font.name = font_name
    run.font.size = Pt(font_size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = RGBColor(*color_rgb)
    rPr = run._r.get_or_add_rPr()
    rFonts = OxmlElement("w:rFonts")
    rFonts.set(qn("w:ascii"), font_name)
    rFonts.set(qn("w:hAnsi"), font_name)
    rFonts.set(qn("w:cs"), font_name)
    rPr.append(rFonts)
    return run

def clean_markdown_text(text):
    if not text:
        return ""
    t = text.replace("**", "").replace("`", "")
    return t.strip()

def parse_markdown_use_case(md_path):
    """Đọc động 100% tất cả các trường dữ liệu từ file Markdown đặc tả Use Case"""
    with open(md_path, "r", encoding="utf-8") as f:
        lines = f.readlines()

    data = {}
    for line in lines:
        if line.startswith("# USE CASE SPECIFICATION:"):
            data["section_title"] = line.replace("# USE CASE SPECIFICATION:", "").strip()
            break

    for line in lines:
        if "|" in line:
            parts = [p.strip() for p in line.split("|")[1:-1]]
            if len(parts) >= 2:
                field = parts[0].replace("**", "").replace(":", "").strip()
                content = parts[1].strip()
                if field:
                    data[field.lower()] = content

    return data

def append_use_case_to_doc(doc, data, is_first=False):
    if not is_first:
        doc.add_page_break()

    heading_p = doc.add_paragraph()
    format_paragraph(heading_p, space_before=4, space_after=4)
    heading_p.paragraph_format.left_indent = Pt(0)
    raw_title = data.get("section_title") or data.get("id and name", "")
    clean_title = clean_markdown_text(raw_title)
    add_run(heading_p, clean_title, bold=True, font_size=11)

    table = doc.add_table(rows=15, cols=4)
    set_table_properties(table)

    for row in table.rows:
        trPr = row._tr.get_or_add_trPr()
        trHeight = trPr.find(qn("w:trHeight"))
        if trHeight is not None:
            trPr.remove(trHeight)

    W_COL = 2160           # 1.5 in = 2160 dxa
    W_MERGED = W_COL * 3   # 4.5 in = 6480 dxa

    # Row 0: ID and Name
    table.cell(0, 1).merge(table.cell(0, 3))
    set_cell_properties(table.cell(0, 0), W_COL)
    set_cell_properties(table.cell(0, 1), W_MERGED)
    p0_lbl = table.cell(0, 0).paragraphs[0]
    format_paragraph(p0_lbl)
    add_run(p0_lbl, "ID and Name:", bold=True)
    p0_val = table.cell(0, 1).paragraphs[0]
    format_paragraph(p0_val)
    add_run(p0_val, clean_markdown_text(data.get("id and name", "")))

    # Row 1: Created By | Date Created (ĐỌC ĐỘNG TỪ FILE MARKDOWN)
    set_cell_properties(table.cell(1, 0), W_COL)
    set_cell_properties(table.cell(1, 1), W_COL)
    set_cell_properties(table.cell(1, 2), W_COL)
    set_cell_properties(table.cell(1, 3), W_COL)
    p1_lbl1 = table.cell(1, 0).paragraphs[0]
    format_paragraph(p1_lbl1)
    add_run(p1_lbl1, "Created By:", bold=True)
    p1_val1 = table.cell(1, 1).paragraphs[0]
    format_paragraph(p1_val1)
    add_run(p1_val1, clean_markdown_text(data.get("created by", "")))
    p1_lbl2 = table.cell(1, 2).paragraphs[0]
    format_paragraph(p1_lbl2)
    add_run(p1_lbl2, "Date Created:", bold=True)
    p1_val2 = table.cell(1, 3).paragraphs[0]
    format_paragraph(p1_val2)
    add_run(p1_val2, clean_markdown_text(data.get("date created", "")))

    # Row 2: Primary Actor | Secondary Actors (ĐỌC ĐỘNG TỪ FILE MARKDOWN)
    set_cell_properties(table.cell(2, 0), W_COL)
    set_cell_properties(table.cell(2, 1), W_COL)
    set_cell_properties(table.cell(2, 2), W_COL)
    set_cell_properties(table.cell(2, 3), W_COL)
    p2_lbl1 = table.cell(2, 0).paragraphs[0]
    format_paragraph(p2_lbl1)
    add_run(p2_lbl1, "Primary Actor:", bold=True)
    p2_val1 = table.cell(2, 1).paragraphs[0]
    format_paragraph(p2_val1)
    add_run(p2_val1, clean_markdown_text(data.get("primary actor", "")))
    p2_lbl2 = table.cell(2, 2).paragraphs[0]
    format_paragraph(p2_lbl2)
    add_run(p2_lbl2, "Secondary Actors:", bold=True)
    p2_val2 = table.cell(2, 3).paragraphs[0]
    format_paragraph(p2_val2)
    add_run(p2_val2, clean_markdown_text(data.get("secondary actors", "None")))

    # Rows 3 to 14 (TẤT CẢ CÁC TRƯỜNG ĐỀU ĐỌC ĐỘNG TỪ DỮ LIỆU ĐẶC TẢ)
    merged_rows = [
        (3, "Description:", data.get("description", "")),
        (4, "Trigger:", data.get("trigger", "")),
        (5, "Preconditions:", data.get("preconditions", "")),
        (6, "Postconditions:", data.get("postconditions", "")),
        (7, "Normal Flow:", data.get("normal flow", "")),
        (8, "Alternative Flows:", data.get("alternative flows", "N/A")),
        (9, "Exceptions:", data.get("exceptions", "N/A")),
        (10, "Priority:", data.get("priority", "Medium")),
        (11, "Frequency of Use:", data.get("frequency of use", "Daily")),
        (12, "Business Rules:", data.get("business rules", "N/A")),
        (13, "Other Information:", data.get("other information", "")),
        (14, "Assumptions:", data.get("assumptions", "N/A")),
    ]

    for row_idx, label, raw_content in merged_rows:
        table.cell(row_idx, 1).merge(table.cell(row_idx, 3))
        set_cell_properties(table.cell(row_idx, 0), W_COL)
        set_cell_properties(table.cell(row_idx, 1), W_MERGED)

        p_lbl = table.cell(row_idx, 0).paragraphs[0]
        format_paragraph(p_lbl)
        add_run(p_lbl, label, bold=True)

        cell_val = table.cell(row_idx, 1)
        raw_lines = [l.strip() for l in re.split(r'<br\s*/?>|\n', raw_content) if l.strip()]
        if not raw_lines:
            raw_lines = ["N/A"] if row_idx in (8, 9, 12, 14) else [""]

        lines = []
        for l in raw_lines:
            cleaned = l.replace("**", "").strip()
            if cleaned:
                lines.append(l)

        if not lines:
            lines = ["N/A"]

        p_count = 0
        for item in lines:
            clean_item = clean_markdown_text(item)
            if not clean_item:
                continue

            if row_idx == 7: # Normal Flow
                p_item = cell_val.paragraphs[0] if p_count == 0 else cell_val.add_paragraph()
                format_paragraph(p_item)
                p_count += 1

                # In đậm cả số và Actor, có khoảng trắng chuẩn
                m = re.match(r'^(\d+\.\s*)(?:\*\*)?([A-Za-z]+)(?:\*\*)?\s*(.*)$', item)
                if m:
                    num_prefix, actor, rest = m.groups()
                    num_clean = num_prefix.strip()
                    actor_clean = actor.strip()
                    add_run(p_item, f"{num_clean} {actor_clean} ", bold=True)
                    rest_clean = clean_markdown_text(rest)
                    add_run(p_item, rest_clean, bold=False)
                else:
                    add_run(p_item, clean_item)

            elif row_idx in (8, 9): # Alternative Flows & Exceptions
                if ":" in clean_item:
                    title_part, rest_part = clean_item.split(":", 1)
                    title_clean = title_part.lstrip("-").strip() + ":"
                    p_title = cell_val.paragraphs[0] if p_count == 0 else cell_val.add_paragraph()
                    format_paragraph(p_title, space_before=2 if p_count > 0 else 0, space_after=1)
                    p_count += 1

                    add_run(p_title, title_clean, bold=True)

                    if rest_part.strip():
                        p_desc = cell_val.add_paragraph()
                        format_paragraph(p_desc, space_before=0, space_after=2)
                        p_count += 1
                        add_run(p_desc, rest_part.strip(), bold=False)
                else:
                    p_item = cell_val.paragraphs[0] if p_count == 0 else cell_val.add_paragraph()
                    format_paragraph(p_item)
                    p_count += 1
                    add_run(p_item, clean_item.lstrip("-").strip(), bold=False)
            elif row_idx == 14: # Assumptions
                p_item = cell_val.paragraphs[0] if p_count == 0 else cell_val.add_paragraph()
                format_paragraph(p_item)
                p_count += 1

                if len(lines) == 1:
                    # Nếu chỉ có 1 giả định: Xóa số ở đầu (1. hoặc -), ghi trực tiếp
                    clean_single = re.sub(r'^\s*(?:1\.|1\)|-|\*)\s*', '', clean_item)
                    add_run(p_item, clean_single, bold=False)
                else:
                    # Nếu có từ 2 giả định trở lên: Đánh số tự nhiên 1. , 2.
                    numbered_text = clean_item if re.match(r'^\d+\.', clean_item) else f"{p_count}. {clean_item}"
                    add_run(p_item, numbered_text, bold=False)
            else:
                p_item = cell_val.paragraphs[0] if p_count == 0 else cell_val.add_paragraph()
                format_paragraph(p_item)
                p_count += 1
                add_run(p_item, clean_item, bold=False)

def uc_natural_sort_key(filename):
    """Sắp xếp tự nhiên theo số hiệu Use Case: UC-01 -> UC-61"""
    m = re.search(r'uc-(\d+(?:\.\d+)?)', filename.lower())
    if m:
        parts = [int(p) for p in m.group(1).split('.')]
        return (parts[0], parts[1] if len(parts) > 1 else 0)
    return (999, 0)

def get_downloads_folder():
    """Tự động phát hiện chính xác thư mục Downloads của bất kỳ máy tính nào"""
    if os.name == 'nt':
        try:
            import winreg
            sub_key = r'SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders'
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, sub_key) as key:
                val, _ = winreg.QueryValueEx(key, '{374DE290-123F-4565-9164-39C4925E467B}')
                expanded = os.path.expandvars(val)
                if os.path.exists(expanded):
                    return expanded
        except Exception:
            pass
    std_dl = os.path.join(str(Path.home()), "Downloads")
    if os.path.exists(std_dl):
        return std_dl
    if os.path.exists("D:/Downloads"):
        return "D:/Downloads"
    return str(Path.home())

def export_all():
    doc = Document()
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11.0)
    section.top_margin = Inches(1.0)
    section.bottom_margin = Inches(1.0)
    section.left_margin = Inches(1.0)
    section.right_margin = Inches(1.0)

    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    uc_dir = os.path.join(base_dir, "use-cases")

    # QUÉT ĐỘNG 100%: Nếu có tham số dòng lệnh thì lấy theo tham số,
    # nếu không thì tự động quét toàn bộ file Use Case chuẩn V8 trong thư mục use-cases/
    if len(sys.argv) > 1:
        target_files = [arg for arg in sys.argv[1:] if arg.endswith(".md")]
    else:
        target_files = []
        all_mds = sorted([f for f in os.listdir(uc_dir) if f.startswith("uc-") and f.endswith(".md")], key=uc_natural_sort_key)
        for f in all_mds:
            f_path = os.path.join(uc_dir, f)
            with open(f_path, "r", encoding="utf-8") as fl:
                if "| **ID and Name:** |" in fl.read():
                    target_files.append(f)

    count = 0
    for idx, f_name in enumerate(target_files):
        in_path = os.path.join(uc_dir, f_name) if not os.path.isabs(f_name) else f_name
        if os.path.exists(in_path):
            data = parse_markdown_use_case(in_path)
            append_use_case_to_doc(doc, data, is_first=(count == 0))
            count += 1
            print(f"[{count}] Processed: {os.path.basename(f_name)} | Actor: {data.get('primary actor', '')} | BR: {data.get('business rules', 'N/A')}")
        else:
            print(f"Warning: File not found {in_path}")

    # Tự động xuất về thư mục Downloads của hệ điều hành
    download_dir = get_downloads_folder()
    os.makedirs(download_dir, exist_ok=True)
    out_download = os.path.join(download_dir, "OmniGym-Use-Cases-Specification.docx")
    out_docs = os.path.join(base_dir, "OmniGym-Use-Cases-Specification.docx")

    try:
        doc.save(out_download)
        print(f"\nSUCCESS: Exported {count} Use Cases to {out_download}")
    except Exception as e:
        alt_download = os.path.join(download_dir, "OmniGym-Use-Cases-Specification-Latest.docx")
        doc.save(alt_download)
        print(f"\nNote: Locked file, saved to {alt_download}")

    try:
        doc.save(out_docs)
        print(f"SUCCESS: Synced to {out_docs}")
    except Exception as e:
        pass

if __name__ == "__main__":
    export_all()

```
