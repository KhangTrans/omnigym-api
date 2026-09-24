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

## 2. Quy trình chung cho mỗi Use Case

Mỗi khi xử lý một Use Case, Agent phải đi theo thứ tự:

1. Đọc cấu trúc thư mục hiện có của repository.
2. Đọc `AGENTS.md`.
3. Đọc các tài liệu nền tảng:
   - `docs/danh-sach-use-case-and-role.md` (Chứa danh sách toàn bộ Use Case và phân quyền Role)
   - `docs/business-rules.md` (nếu có)
   - `docs/roles-and-permissions.md` (nếu có)
   - `docs/business-context.md` (nếu có)
4. Đọc file đặc tả Use Case tương ứng: `docs/use-cases/uc-[id]-[name].md` (Lưu ý: `[id]` có thể là số nguyên như `01`, `18` hoặc số phân nhánh như `13.1`, `16.2`).
5. Đọc source code liên quan.
6. Phân tích:
   - Hành vi đã triển khai.
   - Hành vi còn thiếu.
   - Hành vi sai so với đặc tả.
   - Hành vi có trong code mà tài liệu chưa ghi.
7. Lập **kế hoạch** chỉnh sửa/triển khai.
8. Nếu phát hiện thay đổi ảnh hưởng:
   - Actor,
   - Phân quyền (Roles & Permissions),
   - Luồng nghiệp vụ chính,
   - Business Rules cốt lõi,

   thì **DỪNG LẠI** và yêu cầu người dùng xác nhận trước khi code.

9. Nếu không có mâu thuẫn nghiệp vụ, tiến hành:
   - Viết/sửa code (áp dụng Clean Code, Dependency Injection để sẵn sàng cho việc viết Unit Test sau này).
   - Chạy lint/type-check/build nếu dự án có script.
   - Đối chiếu code với Use Case để sửa triệt để lỗi cú pháp/logic.
10. Đọc tài liệu mẫu và quy tắc vẽ sơ đồ:
    - Đọc `docs/templates/sequence-diagram-prompt.md`
    - Đọc `docs/templates/class-diagram-prompt.md`
11. Viết/cập nhật tài liệu kỹ thuật dựa trên code thực tế:
    - Function Description: `docs/function-descriptions/fd-uc-[id]-[name].md` (Tuân thủ nghiêm ngặt khung layout ở Mục 6).
    - Sequence Diagram: `docs/diagrams/sequence/uc-[id]-sequence.puml` (Tuân thủ file template Sequence).
    - Class Diagram: `docs/diagrams/class/uc-[id]-class.puml` (Tuân thủ file template Class).
12. Kiểm tra cú pháp PlantUML của 2 file `.puml` (đảm bảo copy dán lên web/viewer hiển thị được ngay, không cần render ra file ảnh).
13. Xuất báo cáo hoàn thành theo mẫu ở Mục 10.

---

## 3. Quy tắc dùng thư mục / file tài liệu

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

## 4. Tài liệu bắt buộc cho mỗi Use Case

Mỗi Use Case khi hoàn thành PHẢI có đủ bộ tài liệu:

1. **Use Case Specification** (đặc tả nghiệp vụ gốc): `docs/use-cases/uc-[id]-[name].md`.
2. **Function Description** (đặc tả chi tiết chức năng bám sát code): `docs/function-descriptions/fd-uc-[id]-[name].md`.
3. **Sequence Diagram** (mã nguồn PlantUML): `docs/diagrams/sequence/uc-[id]-sequence.puml`.
4. **Class Diagram** (mã nguồn PlantUML): `docs/diagrams/class/uc-[id]-class.puml`.

---

## 5. Thứ tự ưu tiên nguồn thông tin

Khi có mâu thuẫn:

1. `docs/danh-sach-use-case-and-role.md` đã duyệt.
2. File đặc tả Use Case tương ứng (`docs/use-cases/uc-xx.md`) đã duyệt.
3. `docs/business-rules.md` đã duyệt.
4. Tài liệu mẫu vẽ sơ đồ trong `docs/templates/`.
5. Mô tả nghiệp vụ do người dùng gửi kèm trực tiếp trong prompt.
6. Source code hiện tại.
7. Tài liệu kỹ thuật hiện có.
8. Suy luận/giả định của Agent.

---

## 6. Quy cách viết Function Description (docs/function-descriptions/fd-uc-[id]-[name].md)

Tài liệu này được sinh ra sau khi code xong, bám sát **Khung chuẩn (Layout)** dưới đây.

### Quy tắc suy luận Giao diện (Screen Layout):

- Đặc tả Use Case ban đầu có thể mô tả giao diện bị thiếu hoặc dư (do chưa có thiết kế giao diện chính thức đi kèm).
- Agent phải **kết hợp logic giữa đặc tả UC và source code thực tế** (các trường trong DTO, Controller, logic validation, các nút bấm submit/cancel/link phụ) để tổng hợp ra danh sách thành phần UI một cách logic và thực tế nhất.
- Mục `Screen Layout`: Luôn để lại dòng chữ nghiêng `*Figure xx: [Tên màn hình]*` làm placeholder để người dùng chèn ảnh sau, phía dưới liệt kê chi tiết các thành phần giao diện.
- Lưu ý đối chiếu UI & UC: Đặc tả và Giao diện có thể thừa/thiếu lẫn nhau. Hãy dùng tư duy suy luận đối chiếu hai chiều giữa Use Case và UI thực tế để bù trừ, bổ sung các nút/trường còn thiếu (như nút Quay lại, Hủy, form validate...) sao cho logic màn hình hoàn chỉnh nhất và giải trình rõ trong báo cáo.

---

### KHUNG CHUẨN CỦA FILE `fd-uc-[id]-[name].md` (BẮT BUỘC TUÂN THỦ):

# 3.x Function: [Tên Function / Use Case]

## 3.x.1 Function Description

- **Interface:** [Web Portal Interface / Mobile App Interface / Management Dashboard...]
- **Data Processing Overview:**
  - [Gạch đầu dòng từng bước xử lý dữ liệu chính: verify dữ liệu, hash mật khẩu, kiểm tra trạng thái, gọi database, cấp token...]

## 3.x.2 Screen Layout

_Figure xx: [Tên màn hình]_

[Mô tả ngắn gọn về layout màn hình nếu có, ví dụ: Màn hình gồm form đăng nhập căn giữa...]

- **[Tên Input Field 1]:** [Mô tả ngắn: ô nhập liệu cho thông tin gì, loại control...]
- **[Tên Input Field 2]:** [Mô tả ngắn...]
- **[Tên Button / Action]:** [Mô tả hành động khi click, ví dụ: Nút submit form...]
- **[Tên Link / Phụ]:** [Các liên kết phụ suy luận từ logic: Quên mật khẩu, Đăng ký...]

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

## 7. Sequence Diagram (per UC)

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

## 8. Class Diagram (per UC)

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

## 9. Không làm test trong giai đoạn này

- **KHÔNG** tạo, sửa, xóa hoặc chạy:
  - Unit test.
  - Integration test.
  - E2E test.
- Chỉ chạy `lint`, `type-check`, hoặc `build` nếu dự án có sẵn script.
- Code phải được viết sạch sẽ, tuân thủ Dependency Injection để sẵn sàng tích hợp Jest ở giai đoạn sau.

---

## 10. Báo cáo hoàn thành

Khi hoàn thành một Use Case, Agent phải trả về báo cáo đầy đủ theo mẫu sau:

### Use Case

- ID:
- Name:
- Primary Actor:

### Phân tích

- Đã có sẵn:
- Thiếu trước khi triển khai:
- Điểm code sai so với đặc tả:
- Hành vi có trong code nhưng chưa có trong đặc tả:
- Mâu thuẫn phát hiện (nếu có):

### Thay đổi code

- File tạo mới:
- File cập nhật:
- Hành vi chính đã triển khai:
- Phân quyền (Authorization):
- Kiểm tra hợp lệ (Validation):
- Xử lý lỗi (Exception handling):

### Kiểm tra kỹ thuật

- Lint: [Passed / Chưa cấu hình]
- Type-check: [Passed / Chưa cấu hình]
- Build: [Passed / Chưa cấu hình]
- Ghi chú thủ công:

### Tài liệu

- Use Case Specification: (Đã đọc từ `docs/use-cases/uc-[id]-[name].md`)
- Function Description: `docs/function-descriptions/fd-uc-[id]-[name].md` (Đã tạo theo layout chuẩn)
- Sequence Diagram: `docs/diagrams/sequence/uc-[id]-sequence.puml` (Cú pháp PlantUML hợp lệ)
- Class Diagram: `docs/diagrams/class/uc-[id]-class.puml` (Cú pháp PlantUML hợp lệ)

### Khác biệt so với đặc tả & Đề xuất cập nhật

_(Dành cho người dùng đối chiếu để cập nhật lên Docs chính thức)_

- Bổ sung kỹ thuật hợp lý trong code:
- Đề xuất bổ sung cho Use Case Spec:
- Đề xuất bổ sung cho Business Rules:
- Mâu thuẫn chưa giải quyết (nếu có):

### Trạng thái cuối

- `COMPLETED` hoặc `INCOMPLETE`.
- Nếu `INCOMPLETE`, liệt kê chi tiết các việc còn thiếu hoặc lý do bị chặn.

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
