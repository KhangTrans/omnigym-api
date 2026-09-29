# RULE — FUNCTIONAL SPECIFICATION

## 1. Mục tiêu

Sau khi một chức năng đã có Use Case Specification và thiết kế UI, AI Agent phải tạo Functional Specification cho chức năng đó.

Functional Specification phải:

- Dựa trên Use Case đã được phê duyệt.
- Dựa trên UI thực tế của dự án.
- Dựa trên source code, API, DTO và validation nếu chúng đã tồn tại.
- Mô tả cách chức năng được thể hiện và xử lý ở mức UI, dữ liệu và kỹ thuật.
- Không lặp lại những nội dung đã được mô tả đầy đủ trong Use Case Specification.
- Không tự suy đoán hoặc bổ sung hành vi không có trong tài liệu hoặc source code.
- Đảm bảo tính cô đọng, súc tích (Conciseness), mỗi chức năng có dung lượng lý tưởng từ 1 đến 1.5 trang A4.

Mỗi Functional Specification mặc định tương ứng với một chức năng và Use Case liên quan, trừ khi người dùng chỉ định khác.

---

## 2. Phạm vi dự án

Đây là hệ thống quản lý một phòng Gym duy nhất (OmniGym).

Hệ thống có các Role:

- Admin
- Manager
- Staff
- Trainer
- Customer
- Guest

Phải sử dụng đúng tên Role, Use Case và Function đã được cung cấp.

Không được:

- Tự đổi tên Role.
- Tự dịch tên Function nếu tài liệu đang sử dụng tên tiếng Anh.
- Tự thêm Role khác.
- Mô tả hệ thống dưới dạng nền tảng nhiều phòng Gym hoặc nhiều chi nhánh.
- Tự thêm chức năng chưa có trong Use Case hoặc UI.

---

## 3. Nguồn thông tin

Khi tạo Functional Specification, phải kiểm tra các nguồn sau:

### Nguồn bắt buộc

1. Use Case Catalog.
2. Use Case Specification của chức năng.
3. UI của chức năng, bao gồm một hoặc nhiều nguồn:
   - Screenshot.
   - Figma hoặc mockup.
   - Page frontend.
   - Component frontend.
   - Form schema.
4. Business Rules được Use Case tham chiếu, nếu có.

### Nguồn bổ sung

Nếu đã có source code, phải kiểm tra thêm:

1. Frontend page và component.
2. Form validation schema.
3. API endpoint được frontend gọi.
4. Backend controller.
5. Backend service.
6. Request DTO và Response DTO.
7. Authorization guard hoặc permission.
8. Entity hoặc database schema liên quan.
9. Các thông báo lỗi và thông báo thành công thực tế trong code.

Không bắt buộc phải có source code mới tạo được Functional Specification.

Nếu chưa có source code, có thể tạo bản nháp dựa trên Use Case và UI nhưng:

- Không được tự tạo endpoint.
- Không được tự tạo DTO.
- Không được tự tạo database field.
- Không được tự tạo validation chưa xuất hiện trong tài liệu hoặc UI.
- Không được tự tạo thông báo lỗi hoặc thông báo thành công.

---

## 4. Trách nhiệm từng nguồn

Sử dụng các nguồn theo trách nhiệm sau:

- **Use Case Specification:** xác định mục tiêu nghiệp vụ, điều kiện, hành vi mong đợi và kết quả của chức năng.
- **Business Rules:** xác định các giới hạn và quy tắc nghiệp vụ mà chức năng phải tuân theo.
- **UI:** xác định bố cục màn hình, field, button, table, modal, filter và nội dung hiển thị.
- **Frontend code:** xác định dữ liệu người dùng nhập, thao tác trên giao diện và validation phía client.
- **Backend code:** xác định quá trình xử lý, authorization, validation, dữ liệu trả về và thay đổi dữ liệu.
- **API/DTO:** xác định chính xác request data và response data.
- **Database schema:** chỉ dùng để xác minh dữ liệu được đọc hoặc cập nhật; không liệt kê toàn bộ database field.

Không được dùng một nguồn để tự suy đoán thông tin thuộc nguồn khác.

Ví dụ:

- Không được nhìn UI rồi tự suy đoán database field.
- Không được nhìn Use Case rồi tự tạo API endpoint.
- Không được nhìn backend rồi tự tạo thêm thành phần UI.
- Không được tự biến hành vi hiện có trong code thành yêu cầu nghiệp vụ mới.

---

## 5. Xử lý khác biệt

Nếu Use Case, UI và source code không đồng nhất, không được tự chọn một phiên bản rồi tạo tài liệu.

Phải dừng lại và trả về:

### CẦN XÁC NHẬN

- Nội dung trong Use Case:
- Nội dung trong UI:
- Nội dung trong source code:
- Điểm không đồng nhất:
- Đề xuất xử lý:

Chỉ tiếp tục tạo Functional Specification sau khi người dùng xác nhận.

Các trường hợp phải yêu cầu xác nhận bao gồm:

- UI có field không xuất hiện trong Use Case.
- Use Case yêu cầu một bước nhưng UI không hỗ trợ.
- Source code thiếu validation đã được yêu cầu.
- Source code trả về dữ liệu khác với UI cần.
- Role được phép sử dụng chức năng không đồng nhất.
- Nội dung thông báo trong tài liệu khác source code.
- Function Name hoặc Use Case Name không đồng nhất.

---

## 6. Nội dung không lặp lại

Không tạo lại các section sau trong Functional Specification vì đã được mô tả trong Use Case Specification:

- Function Trigger.
- Actor hoặc Actors/Roles.
- Purpose.
- Preconditions.
- Post-conditions.
- Normal Flow.
- Alternative Flow.
- Abnormal Flow.
- Exception Handling.
- Business Rules.
- Priority.
- Frequency.
- Assumptions.

Có thể sử dụng những nội dung trên làm nguồn để phân tích, nhưng không được sao chép chúng thành section riêng trong Functional Specification.

Functional Specification chỉ gồm đúng 3 mục chính:

1. Function Description.
2. Screen Layout.
3. Function Details.

---

## 7. Function Description

### Interface

Mục `Interface` mô tả nơi người dùng hoặc hệ thống tương tác với chức năng.

Giá trị có thể là:

- Web Page.
- Dashboard.
- Form.
- Modal.
- Drawer.
- Detail Page.
- Management Table.
- Background Process — No UI.
- Scheduled Job — No UI.
- API Integration — No Direct UI.
- Email Notification.
- In-app Notification.

Phải sử dụng tên giao diện thực tế kèm đường dẫn (route) nếu đã xác định được (Ví dụ: `Web Page (/trainer/profile) — Trainer Profile Screen`).

### Data Processing Overview

Mục này mô tả ngắn gọn cách dữ liệu được tiếp nhận, kiểm tra, xử lý và trả về.

Quy tắc:

- Viết từ 3 đến 7 bullet nếu chức năng có xử lý dữ liệu.
- Mỗi bullet mô tả một bước xử lý kỹ thuật hoặc dữ liệu, diễn đạt súc tích theo cấu trúc: `[Động từ kỹ thuật] + [Dữ liệu] + [Nơi xử lý/Điều kiện]`.
- Bắt đầu bằng động từ chuẩn hóa như: Retrieve, Validate, Filter, Calculate, Create, Update, Map, Return hoặc Render.
- Không kể lại thao tác bấm chuột của người dùng theo kiểu Normal Flow.
- Không viết đoạn văn xuôi dài dòng giải thích giải thuật.
- Nếu có source code, phải phản ánh đúng endpoint, guard, DTO và bảng dữ liệu thực tế.

---

## 8. Screen Layout

Screen Layout phải được tạo dựa trên UI thực tế của chức năng.

Cấu trúc gồm:

1. Hình ảnh màn hình.
2. Figure caption.
3. Danh sách các thành phần giao diện quan trọng.

Nếu có file hình, sử dụng:

![Figure xx: Function Name Screen](relative/path/to/image)

*Figure xx: Function Name Screen*

Nếu chưa có đường dẫn hình, sử dụng placeholder:

[Insert UI screenshot here]

*Figure xx: [Function Name] Screen*

Không tự tạo số Figure. Giữ nguyên `Figure xx` nếu chưa được cấp số.

Quy tắc trình bày thành phần giao diện:

- Mỗi UI component được trình bày theo format:
  `- **Component Name:** Mô tả ngắn gọn chức năng của component.`
- **Nguyên tắc gom nhóm (Card/Panel):** Đối với các màn hình có nhiều thông tin chi tiết, gom các trường liên quan thành các Khối/Thẻ thông tin chính (Card, Panel, Group) thay vì liệt kê rời rạc từng dòng nhãn gây phình tài liệu.
- **Đúng phạm vi Use Case:** Đối với chức năng dạng "Xem" (View / Detail / Preview), chỉ tập trung mô tả các thành phần hiển thị dữ liệu; không mô tả lan man sang các nút Thêm/Sửa/Xóa của các use case khác dù chúng xuất hiện chung trên cùng một trang frontend.

Nếu chức năng không có UI, trình bày:

### 3.x.2 Screen Layout

Not applicable — this function runs as a background process and has no direct user interface.

---

## 9. Input Data

Input Data là toàn bộ dữ liệu mà chức năng thực sự tiếp nhận để xử lý.

Input Data có thể đến từ:

- Người dùng nhập hoặc lựa chọn trên Form.
- Route parameter (`params`).
- Query parameter (`query`).
- Authenticated session / JWT Access Token (`Authorization` header).
- System event hoặc scheduled time.

Quy tắc:

- Mỗi dữ liệu là một dòng trong bảng.
- Dùng đúng tên field đang xuất hiện trong DTO, Controller hoặc route.
- Description phải cho biết ý nghĩa và nguồn tiếp nhận dữ liệu.
- Không liệt kê dữ liệu chỉ được hiển thị sẵn mà không được gửi đi xử lý.

Nếu hoàn toàn không có Input Data, sử dụng:

| Data Name | Description |
|---|---|
| N/A | No direct input data is required for this function. |

---

## 10. Validation Rules

Validation Rules mô tả điều kiện dữ liệu phải đáp ứng trước khi được xử lý.

Nguồn validation có thể đến từ:

- Form validation schema / DTO class-validator.
- Authorization guard / RolesGuard.
- Backend service logic.
- Ràng buộc CSDL (Database constraints).
- Business Rules liên quan.

Quy tắc:

- Mỗi rule là một bullet riêng.
- Viết rõ field hoặc trạng thái đang được kiểm tra.
- Nêu rõ mã lỗi HTTP (400, 401, 403, 404, 409...) tương ứng.
- **Khớp thông báo lỗi:** Nếu có thông báo lỗi trong source code, nội dung thông báo phải trùng khớp 100%, bao gồm cả chữ hoa, chữ thường và dấu câu.
- Không viết các câu mơ hồ như “Data must be valid” hay “Hiển thị thông báo thích hợp”.

Nếu thực sự không có validation, ghi:

- N/A — No specific input validation is required for this function.

---

## 11. Output Data

Output Data là dữ liệu hoặc kết quả trực tiếp do chức năng tạo ra hoặc trả về.

Quy tắc:

- Chỉ liệt kê output thực tế của chức năng (DTO trả về hoặc dữ liệu hiển thị lại).
- **Quy tắc gom nhóm Object/Array:** Đối với các mảng dữ liệu (Array) hoặc object con phức tạp (như danh sách items, certificates, packages, v.v.), gom thành **1 dòng duy nhất** đại diện cho mảng/object đó và liệt kê ngắn gọn các trường thuộc tính bên trong ngoặc đơn (Ví dụ: `certificates`: Danh sách chứng chỉ gồm `id`, `name`, `issuer`, `issueDate`...). Tuyệt đối không bẻ vụn ra thành hàng chục dòng con riêng lẻ làm phình bảng dữ liệu.
- Không sử dụng Output Data để viết lại Post-condition.
- Nếu có source code, tên trường phải khớp chính xác thuộc tính trong Response DTO.

Nếu chức năng không tạo output trực tiếp, sử dụng:

| Data Name | Description |
|---|---|
| N/A | This function does not return direct output data. |

---

## 12. Format bắt buộc

Functional Specification bắt buộc phải tuân theo cấu trúc sau:

### 3.x Function: [Exact Function Name]

#### 3.x.1 Function Description

- **Interface:** [Interface name or type]
- **Data Processing Overview:**
  - [Processing step 1]
  - [Processing step 2]
  - [Processing step 3]

#### 3.x.2 Screen Layout

[Insert UI screenshot here]

*Figure xx: [Function Name] Screen*

- **[Component Name]:** [Component description].
- **[Component Name]:** [Component description].
- **[Component Name]:** [Component description].

#### 3.x.3 Function Details

- **Input Data**

| Data Name | Description |
|---|---|
| [Input name] | [Description and source of the input]. |
| [Input name] | [Description and source of the input]. |

- **Validation Rules**

- [Validation rule 1].
- [Validation rule 2].
- [Validation rule 3].

- **Output Data**

| Data Name | Description |
|---|---|
| [Output name] | [Description of the returned or displayed data]. |
| [Output name] | [Description of the returned or displayed data]. |

---

## 13. Quy tắc trình bày

- **Độ dài tiêu chuẩn:** Mỗi Functional Specification phải đảm bảo tính cô đọng, dung lượng lý tưởng khi đưa vào tài liệu là từ 1 đến 1.5 trang A4.
- Giữ nguyên tên Function từ Use Case Catalog.
- Giữ nguyên số mục được người dùng cung cấp. Nếu chưa có, sử dụng `3.x`.
- Giữ nguyên số hình được cung cấp. Nếu chưa có, sử dụng `Figure xx`.
- Heading và Data Name phải sử dụng nhất quán một ngôn ngữ, không trộn lẫn tùy tiện.
- Mô tả bằng bullet point ngắn gọn, không viết đoạn văn dài.
- Tuyệt đối không thêm bất kỳ section nào ngoài format bắt buộc tại Mục 12.

---

## 14. Kiểm tra cuối

Trước khi trả kết quả, AI Agent phải tự rà soát:

- Chức năng có đúng dung lượng cô đọng (1–1.5 trang) không?
- Function Name có khớp Use Case Catalog không?
- Có bị lặp lại Actor, Flow, Trigger, Business Rule không?
- Screen Layout có gom nhóm thành Card/Panel gọn gàng và bám sát đúng UI thật không?
- Bảng Output Data có bị bẻ vụn quá nhiều dòng không hay đã gom nhóm mảng/object hợp lý?
- Thông báo lỗi và tên trường có khớp 100% với source code không?
- Có mâu thuẫn giữa Use Case, UI và Backend không?

Nếu bất kỳ tiêu chí nào chưa đạt, phải điều chỉnh lại trước khi trả về kết quả cho người dùng.
