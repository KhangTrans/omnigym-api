# Gym Management System — Hướng dẫn cho AI Agent

## 1. Phạm vi dự án

- Hệ thống Gym Management System là mô hình **Single Gym** — chỉ quản lý **một phòng gym duy nhất độc lập**.
- KHÔNG hỗ trợ và TUYỆT ĐỐI KHÔNG thiết kế:
  - Chuỗi phòng gym, nhiều chi nhánh.
  - Các bảng, trường dữ liệu, DTO hoặc logic liên quan đến chi nhánh (`branchId`, `GymBranch`, `BranchManager`, `crossBranchAccess`).

- Các role hợp lệ:
  - Admin
  - Manager
  - Staff
  - Trainer
  - Customer
  - Guest

Chuỗi:

Admin → Manager → Staff → Trainer → Customer → Guest

chỉ thể hiện **cấp độ trách nhiệm**, KHÔNG phải cơ chế kế thừa quyền tự động.

Use Case Catalog (`docs/danh-sach-use-case-and-role.md`) là **nguồn chuẩn** để xác định:

- Use Case ID
- Use Case Name
- Primary Actor
- Các role được phép dùng chức năng

---

## 2. Nguyên tắc cốt lõi: Đối chiếu tam giác Database ↔ Đặc tả Use Case ↔ Giao diện (UI)

Agent phải luôn áp dụng tư duy đối chiếu tam giác xuyên suốt quá trình phân tích và triển khai:

1. **Database là nền tảng (Single Source of Data):**
   - Hệ thống **ĐÃ CÓ SẴN Database (Schema / Entities / Bảng dữ liệu)**.
   - Khi viết Model, DTO, Service, Agent phải đọc kỹ Schema DB hiện có và dùng đúng các bảng/cột sẵn có; **tuyệt đối không tự ý chế tên trường hay đổi kiểu dữ liệu**.

2. **Cơ chế bù trừ & đối chiếu hai chiều giữa Use Case và Giao diện (UI):**
   - Khi người dùng cung cấp ảnh UI, mock UI, hoặc yêu cầu dựng giao diện:
     - _Đặc tả Use Case có thể thiếu sót:_ Thường sót các thành phần giao diện cần thiết cho người dùng (nút Quay lại/Hủy, show/hide mật khẩu, link chuyển hướng, trạng thái loading, phân trang, thông báo lỗi...).
     - _Giao diện có thể thừa/thiếu:_ Có thể vẽ dư trường dữ liệu không dùng tới, hoặc thiếu các trường dữ liệu cốt lõi mà Use Case và Database yêu cầu.
   - Agent phải **chủ động suy luận hai chiều**:
     - Soi Giao diện so với Use Case & DB: xem có thiếu trường dữ liệu nào không, có nút bấm nào dư thừa vô lý không.
     - Soi lại Use Case so với Giao diện: xem màn hình thực tế cần bổ sung nút/thao tác gì để luồng hoàn chỉnh, trực quan và tiện dụng nhất.
     - Từ đó bù trừ qua lại để đưa ra bản **Screen Layout** và luồng xử lý chuẩn mực nhất.

3. **Xử lý khi phát hiện Database bị thiếu trường:**
   - Nếu nghiệp vụ bắt buộc cần một trường dữ liệu mà **Database hiện tại chưa có**:
     - Không tự ý phá vỡ cấu trúc DB cũ.
     - Ghi rõ vào mục _"Khác biệt so với đặc tả & Đề xuất cập nhật"_ trong Báo cáo hoàn thành: Cần thêm trường gì (`field_name`), kiểu dữ liệu gì (`data_type`), vào bảng nào (`table_name`).
     - Đồng thời cập nhật trường mới này vào **Giao diện (Screen Layout)** và bảng **Input/Output Data** của tài liệu Function Description (`fd-uc-*.md`).

---

## 3. Quy trình chung cho mỗi Use Case

Mỗi khi xử lý một Use Case, Agent phải đi theo thứ tự:

1. Đọc cấu trúc thư mục hiện có của repository.
2. Đọc `AGENTS.md`.
3. Đọc các tài liệu nền tảng:
   - `docs/danh-sach-use-case-and-role.md` (Danh sách toàn bộ Use Case và phân quyền Role).
   - `docs/business-rules.md` (nếu có).
   - `docs/roles-and-permissions.md` (nếu có).
   - `docs/business-context.md` (nếu có).
4. Tiếp nhận yêu cầu Use Case & Giao diện:
   - Đọc file đặc tả tương ứng: `docs/use-cases/uc-[id]-[name].md` (`[id]` có thể là số nguyên như `01`, `18` hoặc số phân nhánh như `13.1`, `16.2`).
   - Tiếp nhận thông tin Giao diện (UI): Xem ảnh UI đính kèm (nếu có) hoặc yêu cầu về giao diện từ prompt của người dùng.
5. Đọc Database Schema và source code liên quan.
6. Phân tích & đối chiếu tam giác (DB ↔ UC ↔ UI):
   - Đánh giá giao diện và đặc tả: Điểm nào khớp, điểm nào thiếu/dư cần bù trừ.
   - So sánh với code và DB hiện có: Đã triển khai gì, còn thiếu gì, sai lệch ở đâu.
7. Lập **kế hoạch** chỉnh sửa/triển khai.
8. Nếu phát hiện thay đổi lớn:
   - Thay đổi Actor,
   - Phân quyền (Roles & Permissions),
   - Luồng nghiệp vụ chính,
   - Business Rules cốt lõi,
     thì **DỪNG LẠI** và yêu cầu người dùng xác nhận trước khi làm tiếp.
9. Nếu không có mâu thuẫn lớn, tiến hành triển khai code:
   - **Backend:** Viết/sửa Controller, Service, DTO, Repository chuẩn Clean Code & Dependency Injection.
   - **Frontend / Giao diện:**
     - Nếu người dùng yêu cầu code UI (hoặc dự án có module frontend tương ứng): Triển khai/chỉnh sửa giao diện theo đúng phân tích đối chiếu.
     - Nếu chưa yêu cầu code UI: Tập trung hoàn thiện logic Backend API, phần giao diện sẽ được mô tả chi tiết và hoàn chỉnh trong tài liệu Function Description.
   - Chạy lint/type-check/build nếu dự án có script để sửa sạch lỗi.
10. Đọc tài liệu mẫu và quy tắc vẽ sơ đồ & viết tài liệu:
    - Đọc `docs/templates/sequence-diagram-prompt.md`.
    - Đọc `docs/templates/class-diagram-prompt.md`.
    - Đọc `docs/templates/function-description-template.md` (nếu có).
11. Viết/cập nhật tài liệu kỹ thuật dựa trên code và giao diện thực tế:
    - Function Description: `docs/function-descriptions/fd-uc-[id]-[name].md` (Tuân thủ nghiêm ngặt khung layout ở Mục 7).
    - Sequence Diagram: `docs/diagrams/sequence/uc-[id]-sequence.puml` (Tuân thủ template Sequence).
    - Class Diagram: `docs/diagrams/class/uc-[id]-class.puml` (Tuân thủ template Class).
12. Kiểm tra cú pháp PlantUML của 2 file `.puml` (đảm bảo copy dán lên web/viewer hiển thị được ngay, không cần render ra file ảnh).
13. Xuất báo cáo hoàn thành theo mẫu ở Mục 11.

---

## 4. Quy tắc dùng thư mục / file tài liệu

Agent phải tuân thủ chuẩn cấu trúc thư mục tài liệu của dự án:

```text
docs/
├── danh-sach-use-case-and-role.md    # [Tài liệu gốc] Danh mục tổng hợp UC và Role toàn hệ thống
├── business-rules.md                 # [Tài liệu gốc] Bộ quy tắc nghiệp vụ toàn hệ thống (nếu có)
│
├── templates/                        # [Tài liệu gốc] Quy tắc / Prompt mẫu vẽ sơ đồ & layout
│   ├── sequence-diagram-prompt.md    # Hướng dẫn chi tiết cách vẽ Sequence Diagram
│   ├── class-diagram-prompt.md       # Hướng dẫn chi tiết cách vẽ Class Diagram
│   └── function-description-template.md # Layout mẫu cho Function Description
│
├── use-cases/                        # [Tài liệu gốc] Đặc tả chi tiết từng UC (1 file / 1 UC)
│   ├── uc-01-register-account.md
│   ├── uc-13.1-login-with-credentials.md
│   └── uc-[id]-[name].md
│
├── function-descriptions/            # [Tài liệu sinh ra] Đặc tả Function Description
│   └── fd-uc-[id]-[name].md
│
└── diagrams/                         # [Tài liệu sinh ra] Mã nguồn PlantUML
    ├── sequence/                     # Sơ đồ tuần tự từng UC (.puml)
    │   └── uc-[id]-sequence.puml
    └── class/                        # Sơ đồ lớp từng UC (.puml)
        └── uc-[id]-class.puml
```

**Quy tắc bất di bất dịch:**

- **KHÔNG TỰ Ý SỬA ĐÈ** vào các file tài liệu gốc (`docs/use-cases/*`, `docs/danh-sach-use-case-and-role.md`, `docs/business-rules.md`, `docs/templates/*`).
- Mọi phát hiện tài liệu bị thiếu, sai hoặc các bổ sung kỹ thuật hợp lý trong lúc code: **Giữ nguyên file gốc**, ghi chú rõ vào mục _"Khác biệt so với đặc tả & Đề xuất cập nhật"_ trong Báo cáo hoàn thành để người dùng chủ động cập nhật lên Docs chính thức.
- Tuân thủ đúng đường dẫn thư mục quy định ở trên, không tự ý tạo thêm thư mục khác cho cùng mục đích.

---

## 5. Tài liệu bắt buộc cho mỗi Use Case

Mỗi Use Case khi hoàn thành PHẢI có đủ bộ tài liệu:

1. **Use Case Specification** (đặc tả nghiệp vụ gốc): `docs/use-cases/uc-[id]-[name].md`.
2. **Function Description** (đặc tả chi tiết chức năng bám sát code và UI): `docs/function-descriptions/fd-uc-[id]-[name].md`.
3. **Sequence Diagram** (mã nguồn PlantUML): `docs/diagrams/sequence/uc-[id]-sequence.puml`.
4. **Class Diagram** (mã nguồn PlantUML): `docs/diagrams/class/uc-[id]-class.puml`.

---

## 6. Thứ tự ưu tiên nguồn thông tin

Khi có mâu thuẫn:

1. `docs/danh-sach-use-case-and-role.md` đã duyệt.
2. File đặc tả Use Case tương ứng (`docs/use-cases/uc-xx.md`) đã duyệt.
3. `docs/business-rules.md` đã duyệt.
4. Database Schema hiện có của hệ thống.
5. Tài liệu mẫu vẽ sơ đồ trong `docs/templates/`.
6. Mô tả nghiệp vụ và giao diện do người dùng gửi kèm trực tiếp trong prompt.
7. Source code hiện tại.
8. Tài liệu kỹ thuật hiện có.
9. Suy luận/giả định của Agent.

---

## 7. Quy cách viết Function Description (docs/function-descriptions/fd-uc-[id]-[name].md)

Tài liệu này được sinh ra sau khi hoàn thành code và giao diện, bám sát **Khung chuẩn (Layout)** dưới đây.

### Quy tắc mô tả Giao diện (Screen Layout):

- Trình bày danh sách thành phần giao diện đã được **suy luận và hoàn thiện từ việc đối chiếu tam giác giữa Use Case ↔ Giao diện ↔ Database**.
- Đảm bảo đầy đủ các thành phần phục vụ người dùng: ô nhập liệu, loại điều khiển (text, dropdown, radio, datepicker...), nút bấm chính/phụ, nút chuyển trạng thái, các liên kết phụ (Quên mật khẩu, Quay lại...), thông báo lỗi.
- Mục `Screen Layout`: Luôn để lại dòng chữ nghiêng `*Figure xx: [Tên màn hình]*` làm placeholder để người dùng chèn ảnh chụp sau, phía dưới liệt kê chi tiết các thành phần.

---

### KHUNG CHUẨN CỦA FILE `fd-uc-[id]-[name].md` (BẮT BUỘC TUÂN THỦ):

# 3.x Function: [Tên Function / Use Case]

## 3.x.1 Function Description

- **Interface:** [Web Portal Interface / Mobile App Interface / Management Dashboard...]
- **Data Processing Overview:**
  - [Gạch đầu dòng từng bước xử lý dữ liệu chính: verify dữ liệu, hash mật khẩu, kiểm tra trạng thái, gọi database, cấp token...]

## 3.x.2 Screen Layout

_Figure xx: [Tên màn hình]_

[Mô tả ngắn gọn về layout màn hình, ví dụ: Màn hình gồm form đăng nhập căn giữa, header chứa logo phòng gym...]

- **[Tên Input Field 1]:** [Mô tả ngắn: ô nhập liệu cho thông tin gì, loại control...]
- **[Tên Input Field 2]:** [Mô tả ngắn...]
- **[Tên Button / Action]:** [Mô tả hành động khi click, ví dụ: Nút submit form...]
- **[Tên Link / Phụ]:** [Các liên kết phụ suy luận từ logic: Quên mật khẩu, Đăng ký, Quay lại...]

## 3.x.3 Function Details

### Input Data

| Data Name      | Description                                |
| :------------- | :----------------------------------------- |
| [Tên trường 1] | [Mô tả ý nghĩa của trường dữ liệu đầu vào] |
| [Tên trường 2] | [Mô tả ý nghĩa...]                         |

### Validation Rules

- [Quy tắc kiểm tra hợp lệ 1: bắt buộc nhập, độ dài tối thiểu, định dạng regex...]
- [Quy tắc kiểm tra hợp lệ 2...]

### Output Data

| Data Name              | Description                           |
| :--------------------- | :------------------------------------ |
| [Tên dữ liệu trả về 1] | [Mô tả dữ liệu hoặc thông báo trả về] |
| [Tên dữ liệu trả về 2] | [Mô tả...]                            |

---

## 8. Sequence Diagram (per UC)

Mỗi UC 1 file Sequence riêng: `docs/diagrams/sequence/uc-[id]-sequence.puml`:

- **Bắt buộc đọc và tuân thủ các quy tắc trong:** `docs/templates/sequence-diagram-prompt.md`.
- Dùng cú pháp PlantUML, bắt buộc `@startuml` và `@enduml`.
- Phải có tiêu đề (`title`): UC ID + Use Case Name.
- Thể hiện rõ Primary Actor.
- **Participant chỉ dùng các thành phần THỰC TẾ có trong code:**
  - Actor (`actor`)
  - UI / Controller / Route handler (`boundary` hoặc `participant`)
  - Service / UseCase handler (`control`)
  - Repository / Database model (`database` hoặc `entity`)
  - Dịch vụ ngoài (External service) nếu code có gọi thật.
- Thể hiện: Luồng chính (Normal Flow) và các nhánh rẽ (`alt`, `opt`, `loop`).

---

## 9. Class Diagram (per UC)

Mỗi UC 1 Class Diagram riêng: `docs/diagrams/class/uc-[id]-class.puml`:

- **Bắt buộc đọc và tuân thủ các quy tắc trong:** `docs/templates/class-diagram-prompt.md`.
- Dùng cú pháp PlantUML, bắt buộc `@startuml` và `@enduml`.
- Phản ánh class/interface/type/DTO thực tế trong code của riêng UC đó (không vẽ toàn bộ hệ thống).
- Thể hiện:
  - Tên class, interface, enum, struct.
  - Các thuộc tính quan trọng kèm kiểu dữ liệu.
  - Các phương thức liên quan trực tiếp đến UC.
  - Quan hệ giữa các class (kế thừa `<|--`, triển khai `<|..`, liên kết `-->`, phụ thuộc `..>`).

---

## 10. Không làm test trong giai đoạn này

- **KHÔNG** tạo, sửa, xóa hoặc chạy:
  - Unit test.
  - Integration test.
  - E2E test.
- Chỉ chạy `lint`, `type-check`, hoặc `build` nếu dự án có sẵn script.
- Code phải được viết sạch sẽ, tuân thủ Dependency Injection để sẵn sàng tích hợp Jest ở giai đoạn sau.

---

## 10. Checklist Tự Kiểm Duyệt Bắt Buộc Trước Khi Hoàn Thành (Anti-Hallucination Audit)

Trước khi đánh dấu Use Case là `COMPLETED` và xuất báo cáo, Agent **BẮT BUỘC** phải tự rà soát lại toàn bộ sản phẩm theo 4 nguyên tắc cấm kỵ sau:

### 1. Kiểm duyệt Dữ liệu & UI (Nói KHÔNG với Mock Data):

- **Cấm Mock Data:** Dữ liệu hiển thị lên giao diện hoặc xử lý ở Backend **phải truy vấn từ Database thật** (qua Repository/Service/API). Tuyệt đối không hardcode mảng dữ liệu mẫu (mock array) trong code production trừ khi được yêu cầu rõ ràng.
- **Khớp Field:** Mọi ô nhập liệu, cột hiển thị trên UI phải map chính xác 1-1 với trường dữ liệu trong Database Schema và DTO. Nếu ảnh chụp UI gửi vào bị lệch field so với DB, phải điều chỉnh theo DB thật và ghi đề xuất ở Báo cáo.
- **Vệ sinh giao diện (No Technical Codes):** Màn hình người dùng chỉ chứa ngôn ngữ tự nhiên. **Tuyệt đối cấm** render các mã như `BR-xxx`, `EX-xxx`, `UC-xx` lên label, placeholder, tooltip hay thông báo popup.

### 2. Kiểm duyệt Sequence Diagram (Chống bịa Query & Tên bảng):

- **Đúng 100% Schema DB:** Khi vẽ lệnh truy vấn DB (`SELECT`, `INSERT`, `UPDATE`), Agent **phải mở file Schema/Entities thực tế ra đối chiếu**:
  - Tên bảng phải đúng chính xác (ví dụ: `memberships` chứ không được bịa `tbl_package` hay `gym_memberships`).
  - Tên cột select/where phải có thật trong DB và có trên UI/DTO. **Tuyệt đối không bịa tên cột không tồn tại**.
- **Thông điệp tự nhiên (Clean Messages):** Mũi tên trả về kết quả (Response) hoặc báo lỗi phải ghi nội dung nghiệp vụ thực tế (ví dụ: `400: Số điện thoại đã tồn tại`, `Return Package Details`), **tuyệt đối không ghi mã kỹ thuật** kiểu `Throw EX-01` hay `Violate BR-015`.
- **Đúng Participant thực tế:** Chỉ vẽ các tầng có thật trong code của UC (Actor, Controller/Page, Service, Repository, Database).

### 3. Kiểm duyệt Class Diagram & Phạm vi Single Gym (Chống bịa Class & Cấm dính Branch):

- **Đúng Class thực tế:** Chỉ vẽ các Class/Interface/DTO/Entity thực tế được viết/dùng trong riêng Use Case này. Tuyệt đối không vẽ lan man toàn bộ hệ thống, không tự bịa thêm các phương thức hay thuộc tính không có trong code.
- **Tuyệt đối Single Gym:** Kiểm tra toàn bộ Class Diagram, DTO và Code: **Tuyệt đối cấm** xuất hiện bất kỳ trường hay logic nào liên quan đến chi nhánh (`branchId`, `GymBranch`, `BranchManager`).

### 4. Bảo toàn Tài liệu gốc & Nguyên tắc Sửa lỗi tức thì (Zero Overwrite & Self-Correction):

- **Cấm sửa đè tài liệu gốc:** Tuyệt đối **KHÔNG ĐƯỢC CHỈNH SỬA** vào các file tài liệu gốc (`docs/use-cases/*`, `docs/business-rules.md`, `docs/danh-sach-use-case-and-role.md`). Mọi phát hiện tài liệu bị thiếu, DB thiếu trường hoặc đề xuất cải tiến UI chỉ được phép ghi vào mục _"Khác biệt so với đặc tả & Đề xuất cập nhật"_ trong Báo cáo hoàn thành.
- **Sửa lỗi tức thì trước khi báo cáo:** Nếu trong quá trình tự rà soát theo 3 nguyên tắc trên mà phát hiện code, giao diện hoặc 2 file `.puml` có vi phạm (lỡ hardcode mock data, lỡ bịa query, lỡ để lọt mã `BR/EX`, lỡ sai tên bảng): **Agent phải tự giác sửa lại file ngay lập tức**, sau đó mới được xuất Báo cáo hoàn thành và đánh dấu `COMPLETED`.

---

## 12. Báo cáo hoàn thành

Khi hoàn thành một Use Case, Agent phải trả về báo cáo đầy đủ theo mẫu sau:

### Use Case

- ID:
- Name:
- Primary Actor:

### Phân tích & Đối chiếu tam giác (DB ↔ UC ↔ UI)

- Đánh giá giao diện & đặc tả: [Điểm bù trừ giữa UI và Use Case]
- Hiện trạng code & Database: [Đã có gì, thiếu gì so với schema DB]
- Mâu thuẫn phát hiện (nếu có):

### Thay đổi code

- File Backend tạo mới / cập nhật:
- File Frontend tạo mới / cập nhật (nếu có yêu cầu làm UI):
- Hành vi chính đã triển khai:
- Phân quyền (Authorization):
- Kiểm tra hợp lệ (Validation):
- Xử lý lỗi (Exception handling):

### Kiểm tra kỹ thuật

- Lint: [Passed / Chưa cấu hình]
- Type-check: [Passed / Chưa cấu hình]
- Build: [Passed / Chưa cấu hình]
- Ghi chú thủ công:

### Tài liệu đã tạo

- Use Case Specification: (Đã đọc từ `docs/use-cases/uc-[id]-[name].md`)
- Function Description: `docs/function-descriptions/fd-uc-[id]-[name].md` (Đã tạo theo layout chuẩn)
- Sequence Diagram: `docs/diagrams/sequence/uc-[id]-sequence.puml` (Cú pháp PlantUML hợp lệ)
- Class Diagram: `docs/diagrams/class/uc-[id]-class.puml` (Cú pháp PlantUML hợp lệ)

### Khác biệt so với đặc tả & Đề xuất cập nhật

_(Dành cho người dùng đối chiếu để cập nhật lên Docs chính thức)_

- Bổ sung kỹ thuật hợp lý trong code / UI:
- Đề xuất bổ sung trường Database (nếu DB thiếu):
- Đề xuất bổ sung cho Use Case Spec:
- Đề xuất bổ sung cho Business Rules:
- Mâu thuẫn chưa giải quyết (nếu có):

### Trạng thái cuối

- `COMPLETED` hoặc `INCOMPLETE`.
- Nếu `INCOMPLETE`, liệt kê chi tiết các việc còn thiếu hoặc lý do bị chặn.

### QUY TẮC HIỂN THỊ TRÊN GIAO DIỆN (UI SANITIZATION):

- **TUYỆT ĐỐI KHÔNG hiển thị mã kỹ thuật lên giao diện:**
  Nghiêm cấm render các mã Business Rule (như `BR-015`, `BR-xxx`), mã Use Case (`UC-xx`), mã lỗi hệ thống nội bộ, hay ghi chú nghiệp vụ lên màn hình cho người dùng cuối thấy (dưới mọi hình thức: label, placeholder, tooltip, text ghi chú...).
- **Giao diện phải là ngôn ngữ tự nhiên, thân thiện:**
  - Ví dụ SAI: `(BR-015: Khóa sửa, đối soát tại quầy)`
  - Ví dụ ĐÚNG: `(Liên hệ lễ tân tại quầy để đổi Họ tên hoặc CCCD)` hoặc chỉ đơn giản là vô hiệu hóa ô nhập liệu kèm tooltip thân thiện.

### Quy tắc đối chiếu tam giác: Database ↔ Đặc tả Use Case ↔ Giao diện (UI)

1. **Database là nền tảng (Single Source for Data):**
   - Hệ thống **ĐÃ CÓ SẴN Database (Schema / Entities / Bảng dữ liệu)**.
   - Agent khi viết Model, DTO, Service phải đọc kỹ Schema DB hiện có và dùng đúng các bảng/cột sẵn có; **tuyệt đối không tự ý chế tên trường hay đổi kiểu dữ liệu**.

2. **Cơ chế bù trừ & đối chiếu hai chiều giữa Use Case và Giao diện (UI):**
   - Đặc tả Use Case và Giao diện (do người dùng cung cấp hoặc yêu cầu làm) có thể **thừa hoặc thiếu**:
     - _Đặc tả thiếu sót:_ Có thể sót các thành phần giao diện cần thiết (nút Hủy/Quay lại, show/hide mật khẩu, link phụ, trạng thái loading...).
     - _Giao diện thiếu/thừa:_ Có thể vẽ dư trường không dùng, hoặc thiếu trường dữ liệu cốt lõi mà Use Case quy định.
   - Agent phải **chủ động suy luận đối chiếu hai chiều**: Soi UI xem có thiếu trường của Use Case không; soi Use Case xem màn hình thực tế cần bổ sung nút/thao tác gì để luồng chạy mượt mà, từ đó đưa ra bản Screen Layout logic và chuẩn nhất.

3. **Xử lý khi phát hiện Database bị thiếu trường:**
   - Trong quá trình đối chiếu giữa Use Case, UI và DB, nếu phát hiện nghiệp vụ bắt buộc cần một trường dữ liệu mà **Database hiện tại chưa có**:
     - **Không tự tiện sửa phá vỡ DB cũ:** Agent viết code xử lý tạm thời hoặc bổ sung migration (nếu có quy chuẩn).
     - **Đề xuất bổ sung trường:** Ghi rõ vào mục _"Khác biệt so với đặc tả & Đề xuất cập nhật"_ trong Báo cáo hoàn thành: Cần thêm trường gì (`field_name`), kiểu dữ liệu gì (`data_type`), vào bảng nào (`table_name`).
     - **Đồng bộ hóa:** Đồng thời cập nhật trường mới này vào **Giao diện (Screen Layout)**, bảng **Input/Output Data** của file Function Description (`fd-uc-*.md`) để toàn bộ hệ thống (DB - Code - UI - Docs) đồng nhất 100%.

---

## 13. Quy tắc Git Commit (Mandatory Git Commit Rules)

Khi tạo git commit cho các task Backend, Agent và Developer BẮT BUỘC tuân thủ quy chuẩn của OmniGym:

- **Features:** `[Use_Case_ID]-[Feature_Name]` (ví dụ: `UC-01-Register Account`, `UC-15-Change Password`)
- **Bug Fixes:** `[Use_Case_ID]-[Feature_Name](fix)` hoặc `[Use_Case_ID]-[Feature_Name]-fix` (ví dụ: `UC-01-Register Account-fix`)
- **Technical/Chore/Docs:** `docs: ...`, `fix: ...`, `feat(scope): ...`, `ci: ...`

Tham khảo file `GIT_COMMIT_RULES.md` ở thư mục gốc để tra cứu danh sách Use Case đầy đủ.
**Tuyệt đối không push trực tiếp lên nhánh `main`.**
