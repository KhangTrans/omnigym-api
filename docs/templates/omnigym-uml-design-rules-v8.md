# BỘ QUY CHUẨN THIẾT KẾ UML HỆ THỐNG OMNIGYM (CHUẨN V8.0)
## *(Tài liệu hợp nhất: Sequence Diagram & Class Diagram)*

---

## PHẦN 1: NGUYÊN TẮC CỐT LÕI HỆ THỐNG (SYSTEM PRINCIPLES)

1. **Phản ánh đúng 100% kiến trúc mã nguồn thực tế**:
   - **Frontend (Client)**: Next.js (React Client Component - `Page` hoặc `Modal`).
   - **Backend**: NestJS 3 tầng (`Controller` $\rightarrow$ `Service` $\rightarrow$ `Repository`).
   - **ORM / Database**: PostgreSQL thông qua Prisma Client.
2. **Loại bỏ hoàn toàn các tầng trung gian không có trong source code**:
   - **Không dùng Router / Route Handler**: Màn hình Client trực tiếp gửi HTTP Request tới `@Controller()` của Backend.
   - **Không vẽ Guards & Pipes**: `JwtAuthGuard`, `RolesGuard`, `ValidationPipe` là hạ tầng tiền điều kiện (Pre-conditions), không vẽ vào cả Sequence lẫn Class Diagram để tập trung vào logic nghiệp vụ của Use Case.
   - **Không vẽ Model trung gian giữa Repo và DB trong Sequence**: Repository bọc Prisma Client thực thi trực tiếp các câu lệnh SQL/Prisma xuống Database (`Execute SELECT / INSERT / UPDATE / BEGIN / COMMIT`).
   - **Không vẽ Model trong Class Diagram**: Class Diagram phản ánh tầng ứng dụng (Application Level), Repository đóng vai trò là ranh giới dữ liệu cuối cùng (Data Access Boundary bọc `PrismaService`), không cần mô hình hóa lại các thực thể Prisma Model / Database Tables vào Class Diagram của Use Case.
   - **Database chỉ trả về kết quả truy vấn thô**: Database luôn trả lời `Return Result`, tầng Repository hoặc Service mới giải thích thành dữ liệu thực tế (`Return Entity / Null`).

---

## PHẦN 2: QUY TẮC THIẾT KẾ SEQUENCE DIAGRAM (SƠ ĐỒ TUẦN TỰ)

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
Controller luôn khởi tạo DTO và chạy validate độc lập trước khi chuyển tiếp cho Service:
```plantuml
Boundary -> Controller : 2. POST /api/staff (CreateStaffDto)
activate Controller

Controller -> DTO : 3. new CreateStaffDto(data)
activate DTO
DTO -> DTO : 4. validate()
activate DTO
deactivate DTO

opt Invalid DTO
    DTO --> Controller : 4.1. Return Validation Errors
    Controller --> Boundary : 4.2. Return 400 Bad Request
    Boundary --> User : 4.3. Display Validation Errors
end

DTO --> Controller : 5. Return Validated DTO
deactivate DTO

Controller -> Service : 6. createStaff(CreateStaffDto)
activate Service
```

### 4. Quy tắc viết điều kiện khối `opt`, `alt`, `else`
- **CẤM gõ ngoặc vuông `[...]` trong mã nguồn PlantUML** (nếu gõ `[text]`, parser của PlantUML nhận diện là link URL $\rightarrow$ tự động xóa ngoặc, đổi chữ thành màu xanh dương và gạch chân).
- **BẮT BUỘC viết trực tiếp text trần**:
  ```plantuml
  opt Invalid DTO
  ...
  alt Age < 18 or Age >= 65
  ...
  else Age Valid
  ...
  alt Duplicate Email or Phone
  ...
  else Contacts Unique
  ```
  $\rightarrow$ PlantUML / Draw.io sẽ **tự động bọc ngoặc vuông `[...]`**, hiển thị **chữ in đậm màu đen `#000000`**, không gạch chân.

### 5. Quy tắc Cột tiến trình (Process Life / Activation Bar)
- **Kích hoạt 1 lần ở đầu luồng**: `User`, `Boundary`, `Controller`, `Service` kích hoạt một lần duy nhất khi bắt đầu tiếp nhận yêu cầu.
- **KHÔNG deactivate trong các nhánh lỗi**: Trong các nhánh lỗi (`opt Invalid DTO`, `alt [Error branch]`), **tuyệt đối không gọi `deactivate`** đối với 4 đối tượng chính để cột tiến trình không bị ngắt cụt giữa chừng.
- **Đóng cột 1 lần ở cuối luồng**: 4 đối tượng chính chỉ gọi `deactivate` tại bước trả kết quả thành công cuối cùng ở cuối sơ đồ:
  ```plantuml
      Service --> Controller : Return ResponseDto
      deactivate Service
      Controller --> Boundary : Return 200/201
      deactivate Controller
      Boundary --> User : Display Success
      deactivate Boundary
      deactivate User
  ```
- **Đối tượng phụ (DTO, Repo, DB, Mail, Redis)**: Kích hoạt và đóng ngay tại chỗ (`activate` $\rightarrow$ `deactivate`).

### 6. Quy tắc Message (Thông điệp mũi tên)
- **Thông điệp ngắn gọn, súc tích**: Không liệt kê danh sách dài các tham số (ví dụ: viết `1. Submit Create Staff Form` thay vì liệt kê từng trường).
- **Thông điệp phản hồi rõ ràng**: `Display Validation Errors`, `Display Age Error`, `Display Duplicate Error`, `Display Success & Close Modal`.
- **Nằm trên 1 dòng vật lý duy nhất**: Tuyệt đối không bấm phím Enter xuống dòng (nếu cần ngắt dòng hiển thị thì dùng `\n`).

### 7. Quy tắc tương tác Database
- Repository gửi trực tiếp lệnh SQL/Prisma xuống Database (`Execute SELECT / INSERT / UPDATE / BEGIN / COMMIT`), Database chỉ trả về `Return Result`.

---

## PHẦN 3: QUY TẮC THIẾT KẾ CLASS DIAGRAM (SƠ ĐỒ LỚP)

### 1. Cấu hình giao diện bắt buộc (Skinparam chuẩn)
```plantuml
hide circle
skinparam classAttributeIconSize 0
skinparam linetype ortho
skinparam packageStyle rectangle
skinparam shadowing false
skinparam nodesep 60
skinparam ranksep 60
```
- `hide circle`: Ẩn icon tròn `(C)`, `(I)`.
- `skinparam classAttributeIconSize 0`: Hiển thị ký hiệu chuẩn UML (`+` cho public, `-` cho private, `#` cho protected).
- `skinparam linetype ortho`: Vẽ đường nối vuông góc (orthogonal), không vẽ đường chéo.

### 2. Phân tầng kiến trúc 5 tầng chuẩn (TUYỆT ĐỐI KHÔNG VẼ MODEL)
1. **Client View Layer**: `<<React Page>>` hoặc `<<React Modal>>` chứa state và hàm gọi API.
2. **Controller Layer**: `<<Controller>>` chứa thuộc tính private `_xxxService: XxxService` và các phương thức endpoint HTTP.
3. **Service Layer**: `<<Service>>` chứa thuộc tính private `_xxxRepository: XxxRepository`, `_logger`, `_mailService` (nếu có) và các phương thức xử lý nghiệp vụ.
4. **Repository Layer**: `<<Repository>>` chứa thuộc tính private `_prisma: PrismaService` và các phương thức truy vấn DB (đóng vai trò trừu tượng hóa thao tác DB).
5. **DTO Layer**: `<<DTO>>` cho Request Body, Query Params và Response Payload.

### 3. Quy tắc vẽ mối quan hệ (Relationships)
```plantuml
' 1. Luồng thực thi chính (Direct Invocation & Delegation)
Boundary ..> Controller : invokes [HTTP_METHOD] [PATH]
Controller --> Service : delegates
Service --> Repository : queries / persists data

' 2. Mối quan hệ với DTO
Controller ..> RequestDto : validates
Controller ..> ResponseDto : returns
Service ..> RequestDto : receives
Service ..> ResponseDto : maps & returns

' 3. Composition trong DTO
ListResponseDto *-- ListItemDto
ListResponseDto *-- PaginationMetaDto

' 4. Không vẽ Model (Repository đóng vai trò ranh giới dữ liệu cuối cùng của ứng dụng)
```

### 4. Quy tắc khắc phục lỗi Draw.io tự động đổi dấu + / - thành hình tròn xanh / vuông đỏ
- **Nguyên nhân:** Draw.io tự động phân tích ký tự bàn phím ASCII 43 (+) và 45 (-) ở đầu dòng thành UML Visibility Icons (tròn xanh lá / vuông đỏ).
- **Giải pháp chuẩn:** Trong định nghĩa thuộc tính và phương thức của Class, sử dụng ký tự toán học Unicode thay thế:
  - Dấu trừ: Ký tự Unicode Minus − (U+2212).
  - Dấu cộng: Ký tự Unicode Small Plus ﹢ (U+FE62).
  $\rightarrow$ Draw.io sẽ nhận diện đây là văn bản thuần túy và hiển thị **chữ in đen bình thường**, không bị đổi màu.

---

## PHẦN 4: BẢNG CHECKLIST ĐỐI CHIẾU CHUẨN ĐẦU RA

| Hạng mục | Quy chuẩn Sequence Diagram | Quy chuẩn Class Diagram |
|---|---|---|
| **Tầng Router** | Không có lifeline Router | Không có class Router / Route Handler |
| **Guards / Pipes** | Không vẽ Guards / Pipes | Không vẽ Guards / Pipes |
| **PrismaService** | Không vẽ lifeline độc lập | Nằm trong thuộc tính private của Repository (`-_prisma: PrismaService`) |
| **Tầng Database / Model** | `database "Database" as DB` | **Không vẽ Model** (Dừng ở Repository) |
| **Tên Repository** | `participant ":XxxRepository" as Repo` | `class XxxRepository <<Repository>>` |
| **Điều kiện nhánh** | Viết trần `alt Error` (không gõ `[...]`) | N/A |
| **Màu sắc điều kiện** | Chữ in đậm màu đen `#000000` | N/A |
| **Cột Activation Bar** | Kéo dài liên tục đến cuối sơ đồ | N/A |
| **Đường nối liên kết** | Mũi tên tuần tự kèm số thứ tự phân cấp | Vuông góc (`ortho`), đúng ký hiệu (`..>`, `-->`, `*--`, `<|--`) |
| **Ký hiệu Visibility (Draw.io)** | N/A | Dùng Unicode Minus `−` (U+2212) và Small Plus `﹢` (U+FE62) |

---

## PHẦN 5: CẶP MẪU CHUẨN HOÀN CHỈNH (TEMPLATES)

### 1. Template Sequence Diagram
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
DTO -> DTO : 4. validate()
activate DTO
deactivate DTO

opt Invalid DTO
    DTO --> Controller : 4.1. Return Validation Errors
    Controller --> Boundary : 4.2. Return 400 Bad Request
    Boundary --> User : 4.3. Display Validation Errors
end

DTO --> Controller : 5. Return Validated DTO
deactivate DTO

Controller -> Service : 6. createStaff(CreateStaffDto)
activate Service

Service -> Service : 7. Validate Staff Age
activate Service
deactivate Service

alt Age < 18 or Age >= 65
    Service --> Controller : 7.1. Throw BadRequestException ("Tuổi 18-64")
    Controller --> Boundary : 7.2. Return 400 Bad Request
    Boundary --> User : 7.3. Display Age Error

else Age Valid
    Service -> Repo : 8. findByEmailOrPhone(email, phone)
    activate Repo
    Repo -> DB : 9. Execute SELECT FROM accounts
    activate DB
    DB --> Repo : 10. Return Result
    deactivate DB
    Repo --> Service : 11. Return Account Record / Null
    deactivate Repo

    alt Duplicate Email or Phone
        Service --> Controller : 11.1. Throw ConflictException ("Email/SĐT đã tồn tại")
        Controller --> Boundary : 11.2. Return 409 Conflict
        Boundary --> User : 11.3. Display Duplicate Error

    else Contacts Unique
        Service -> Service : 12. Hash Password
        activate Service
        deactivate Service

        Service -> Repo : 13. createStaffTransaction(...)
        activate Repo
        Repo -> DB : 14. Execute BEGIN TRANSACTION
        activate DB
        Repo -> DB : 15. Execute INSERT accounts & staff
        Repo -> DB : 16. Execute COMMIT TRANSACTION
        DB --> Repo : 17. Return Result
        deactivate DB
        Repo --> Service : 18. Return Created Staff Entity
        deactivate Repo

        Service -> Mail : 19. sendStaffAccountCreatedMail(...)
        activate Mail
        Mail --> Service : 20. Email Dispatched
        deactivate Mail

        Service -> Service : 21. Logger.log
        activate Service
        deactivate Service

        Service --> Controller : 22. Return CreateStaffResponseDto
        deactivate Service
        Controller --> Boundary : 23. Return 201 Created
        deactivate Controller
        Boundary --> User : 24. Display Success & Close Modal
        deactivate Boundary
        deactivate User
    end
end
@enduml
```

---

### 2. Template Class Diagram
```plantuml
@startuml uc_template_class
title UC-XX: Tên Chức Năng - Class Diagram
hide circle

skinparam classAttributeIconSize 0
skinparam linetype ortho
skinparam packageStyle rectangle
skinparam shadowing false
skinparam nodesep 60
skinparam ranksep 60

' --- 1. CLIENT VIEW LAYER (NEXT.JS) ---
class StaffFormModal <<React Modal>> {
    − formData: CreateStaffDto
    − isLoading: boolean
    − errorMessage: string
    ﹢ handleSubmit(): Promise<void>
    ﹢ handleClose(): void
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
