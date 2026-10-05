# Hiệu chỉnh Rule Sequence V6.4 — OmniGym

_(Bản Chuẩn hóa Toàn diện: Tiếp thu Đóng góp Mentor, Đồng bộ Lifecycle DTO, Chuẩn hóa CSDL & Tối ưu Luồng Nghiệp vụ)_

Tài liệu này hiệu chỉnh và nâng cấp bộ quy tắc **V6.3**, giải quyết dứt điểm các lỗi logic luồng, mâu thuẫn giữa quy ước học thuật và source code, lỗi activation PlantUML và tích hợp trọn vẹn 5 nhóm nhận xét từ **Mentor**:
1. **DTO Lifecycle**: Khởi tạo object trước rồi mới thực hiện validate (`new XDto(data)` -> `validate()`).
2. **Database Return Result**: CSDL chỉ trả về kết quả query thô (`Return Result`), không tự suy diễn logic `Record / Null`.
3. **Loại bỏ truy vấn tồn tại thừa thãi (Pre-conditions)**: Trên màn hình Update/Delete, dữ liệu/ID đã có sẵn từ thao tác View, không gọi `findFirst` và không vẽ nhánh lỗi 404 Not Found.
4. **Ưu tiên luồng chính (Happy Path)**: Luồng nghiệp vụ chính chạy trực tiếp, ưu tiên cao nhất, không bị lồng hoặc đẩy xuống sau nhánh lỗi.
5. **Client Validation**: Bổ sung khối `opt Client Validation Failed` ngay sau bước kiểm tra input phía Boundary.

Các quy tắc nền tảng của OmniGym vẫn giữ nguyên:

- Giữ cách đánh số phân cấp chuẩn của dự án.
- Giữ đầy đủ chuỗi 4 tầng dữ liệu theo yêu cầu học thuật: `Service → Repository → Model → Database`.
- Model dùng tên domain ngắn gọn (ví dụ `User`, không dùng `UserModel`).
- Database và message query/execute không được bỏ.
- Không dùng stereotype `<<...>>`.
- Không tự thêm `JwtAuthGuard` nếu dự án xử lý Auth ở tầng Middleware/Router.

---

## 1. Kết luận đối với góp ý của Giảng viên & Mentor

| Góp ý | Kết luận cũ | Hiệu chỉnh & Chuẩn hóa V6.4 (Mentor Review) |
| :--- | :--- | :--- |
| **Model khi dùng Prisma** | Hợp lý một phần | Vẫn giữ `User` giữa Repository và Database theo yêu cầu giảng viên, nhưng ghi rõ đây là **lifeline khái niệm đại diện cho Prisma schema model delegate & data-mapping layer**. Bổ sung điều khoản dung hòa tại Mục XI để không xung đột với nguyên tắc trace code 100%. |
| **Activation trong `alt/opt`** | Hợp lý nhưng câu “return hoặc deactivate” chưa đủ chính xác | **Sửa lỗi logic luồng**: Nhánh hợp lệ không được ngắt cụt mà phải tiếp tục chuyển quyền điều khiển vào Controller/Service để hoàn tất nghiệp vụ. Nhánh lỗi/kết thúc sớm (_early return_) phải có response phù hợp **và** `deactivate` lần lượt từ tầng trong ra ngoài. Không thêm `activate` hàng loạt ở đầu `else`. |
| **Boundary phía Next.js** | Hợp lý có điều kiện | Participant phải là component thực sự nhận thao tác và gửi request qua mạng. Tránh chia nhỏ vụn vặt: ưu tiên component gửi request (ví dụ `ProfileForm`), nhưng cho phép dùng tên `Page` đại diện nếu màn hình là một thể thống nhất. |
| **Khởi tạo và kiểm tra DTO** | Chưa phân tách rõ lifecycle | **Tách bạch 2 bước**: Router khởi tạo object DTO trước (`2.1. new XDto(data)`), sau đó DTO mới tự thực thi kiểm tra dữ liệu (`2.2. validate()`). Khối `alt Invalid DTO` trả `400 Bad Request`, `else Valid DTO` tiếp tục luồng xử lý. |
| **Phản hồi từ CSDL** | CSDL trả `Record / Null` là sai vai trò | **Database chỉ trả `Result`**: DBMS chỉ thực thi câu lệnh SQL và trả về kết quả truy vấn thô (`Execute Query` $\rightarrow$ `Return Result`). Việc kiểm tra rỗng/tồn tại (`null / not null`) thuộc về tầng Service/Repository của ứng dụng. |
| **Bỏ query tìm kiếm thừa khi Update/Delete** | Query lại ID gây dư thừa | **Pre-conditions đã thỏa mãn**: Khi người dùng thao tác trên màn hình chỉnh sửa hoặc danh sách hiển thị (đã View từ trước), ID đối tượng đã có sẵn và hợp lệ. **Tuyệt đối không gọi query tìm kiếm kiểm tra tồn tại và không vẽ nhánh lỗi 404 Not Found** cho các trường hợp này. |
| **Ưu tiên luồng chính (Happy Path)** | Bị đẩy xuống sau các nhánh lỗi | **Luồng chính chạy trực tiếp**: Thao tác cập nhật/xử lý chính là luồng nghiệp vụ cốt lõi (ưu tiên cao nhất), chạy trực tiếp thông suốt từ Service $\rightarrow$ Repo $\rightarrow$ DB và trả về `200 OK`. |
| **Client Validation** | Thiếu khối phản hồi lỗi giao diện | **Bổ sung khối `opt Client Validation Failed`**: Ngay sau bước `1.1. Validate input fields`, nếu dữ liệu không hợp lệ ở Client, Boundary phản hồi ngay `1.2. Show validation error message` trước khi gửi request mạng. |

---

## 2. Quy tắc Model với Prisma

### 2.1. Quyết định của dự án

Vì giảng viên yêu cầu sơ đồ phải có **Repository, Model, Database và query**, OmniGym tiếp tục dùng luồng:

```text
[Chiều gọi đi] : Service → Repository → Model → Database
[Chiều trả về] : Database → Model → Repository → Service
```

Ví dụ mẫu chuẩn:

```plantuml
@startuml
participant "PackagesService" as Service
participant "PackageRepository" as Repo
participant "Package" as Model
database "Database" as DB

Service -> Repo : 8. findByName(trimmedName)
activate Repo
Repo -> Model : 9. Query Package By Name
activate Model
Model -> DB : 10. Execute SELECT id, name FROM packages WHERE LOWER(name) = LOWER(:name) LIMIT 1
activate DB
DB --> Model : 11. Return Matching Record / Null
deactivate DB
Model --> Repo : 12. Return Package Record / Null
deactivate Model
Repo --> Service : 13. Return Existing Package / Null
deactivate Repo
@enduml
```

_(Lưu ý: Khi chưa rẽ nhánh điều kiện `alt/else`, toàn bộ chuỗi gọi `Service → Repository → Model → Database` và các message return ngược về được đánh số nguyên tăng dần liên tục từ `8.` đến `13.`, đúng theo chuẩn thực tế của `UC-53.3`)._

### 2.2. Ý nghĩa chính xác của `User`

Trong dự án dùng Prisma, participant:

```plantuml
participant "User" as Model
```

được hiểu là **Prisma schema model delegate / data-mapping abstraction của domain User**. Nó giúp thể hiện rõ model nào được Repository sử dụng để truy cập dữ liệu theo yêu cầu tài liệu môn học.

Không mô tả `User` là:

- Một Repository thứ hai.
- Một Service chứa business logic.
- Một Active Record instance nếu code không dùng Active Record.
- Một yêu cầu bắt buộc của Clean Architecture thực tế.
- Một class runtime riêng nếu source code không khai báo class đó.

### 2.3. Ánh xạ với code Prisma

Nếu code thật là:

```text
UserRepository → PrismaService.user.findUnique(...) → Database
```

thì sequence ở mức tài liệu được chuẩn hóa thành:

```text
UserRepository → User → Database
```

Trong đó:

- `UserRepository` đại diện cho Repository do dự án định nghĩa.
- `User` đại diện cho Prisma model delegate và lớp ánh xạ dữ liệu của domain User.
- `Database` đại diện cho DBMS thực thi query SQL thật sự.

Message phải phản ánh operation thật:

```plantuml
@startuml
participant "PackageRepository" as Repo
participant "Package" as Model
database "Database" as DB

Repo -> Model : 9. Query Package By Name
activate Model
Model -> DB : 10. Execute SELECT id, name FROM packages WHERE LOWER(name) = LOWER(:name) LIMIT 1
activate DB
DB --> Model : 11. Return Matching Record / Null
deactivate DB
Model --> Repo : 12. Return Package Record / Null
deactivate Model
@enduml
```

Không cần thêm participant `PrismaService` nếu giảng viên chỉ yêu cầu Repository, Model và Database. Chỉ thêm `PrismaService` khi cần mô tả đúng chi tiết triển khai hạ tầng và được giảng viên yêu cầu; nếu thêm thì không được dùng nó để thay thế hoặc loại bỏ Model.

### 2.4. Tên Model

Dùng tên domain số ít:

```text
User
Booking
Membership
Payment
```

Không dùng:

```text
UserModel
BookingModel
MembershipModel
PaymentModel
```

Với nhiều Repository, mỗi Repository có Model tương ứng:

```plantuml
@startuml
participant "UserRepository" as UserRepo
participant "User" as UserData
participant "MembershipRepository" as MembershipRepo
participant "Membership" as MembershipData
database "Database" as DB
@enduml
```

---

## 3. Quy tắc activation trong alt/opt

### 3.1. Nguyên tắc bắt buộc

Khi dùng `activate`/`deactivate` thủ công:

1. Participant được `activate` khi nhận một lời gọi bắt đầu execution.
2. Participant được `deactivate` ngay sau message cuối mà participant đó gửi trong đường chạy hiện tại.
3. Self-call tạo một activation lồng và phải đóng activation lồng ngay sau khi self-call kết thúc.
4. Mỗi nhánh kết thúc sớm (_early-return branch_) phải trả response đầy đủ từ tầng trong ra ngoài và đóng toàn bộ activation của các tầng trên nhánh đó.
5. **Nhánh hợp lệ (_happy path_) phải tiếp tục luồng thực thi**: Không được đóng sớm các tầng điều khiển (Router, Boundary, User) khi nghiệp vụ chính chưa hoàn tất.
6. Mũi tên `-->` chỉ biểu diễn return; nó **không thay cho** `deactivate` khi rule đang dùng activation thủ công.
7. Không thêm hàng loạt `activate` tại đầu `else` (PlantUML tự duy trì trạng thái của các participant chưa bị đóng trước `alt`).
8. Không `activate` lại participant đang active cùng cấp.
9. Không dùng `activate/deactivate` độc lập ngay sau `else` trước khi có message nhận/gửi phù hợp.
10. Mọi sơ đồ phải được render-test trước khi bàn giao.

---

### 3.2. Mẫu chuẩn theo UC-53.3 / UC-53.4 (Khắc phục hoàn toàn lỗi lifeline và đứt cụt flow)

Dưới đây là mẫu chuẩn thực tế được trích xuất từ `UC-53.4: Update Membership Package` và `UC-53.3: Create Membership Package`, minh họa đầy đủ:
- Bỏ qua các bước xác thực JWT/Role vì đó là **Pre-conditions** của Use Case.
- Giữ vững lifeline của `Boundary` và `User` không bị đóng sớm trong suốt quá trình.
- Áp dụng cấu trúc 4 tầng chuẩn: `Service → Repository → Model → Database`.
- **ValidationPipe**: Thực thi dưới dạng Self-call trên `Router` (`4. Execute ValidationPipe (...)`), xử lý lỗi bằng `opt [Invalid DTO]` (`4.1. Return 400 Bad Request`, `4.1.1. Highlight Errors & Display Alert`). Không tạo participant riêng cho ValidationPipe để giữ sơ đồ gọn gàng, thoáng mắt.
- **Đánh số phân cấp chuẩn xác**:
  - Các bước luồng chính: `1.`, `2.`, `3.`, `4.`, `5.`, `6.`, `7.`, `8.`, `9.`, `10.`, `11.`, `12.`, `13.`...
  - Nhánh `alt` / `opt` tại bước `X`:
    - Nhánh lỗi: `X.1`, `X.1.1`, `X.1.2`, `X.1.3`...
    - Nhánh thành công: `X.2`, `X.2.1`, `X.2.2`, `X.2.3`... và `X.3`, `X.3.1`, `X.3.2`...

```plantuml
@startuml
title UC-53.3: Create Membership Package

actor "Admin" as User
participant "CreateMembershipPackageModal" as Boundary
participant "PackagesRouter" as Router
participant "PackagesController" as Controller
participant "PackagesService" as Service
participant "PackageRepository" as Repo
participant "Package" as Model
database "Database" as DB

User -> Boundary : 1. Submit Create Membership Package Form
activate User
activate Boundary

Boundary -> Boundary : 2. Validate Form Data (Client)
activate Boundary
deactivate Boundary

Boundary -> Router : 3. POST /api/packages/membership (CreateMembershipPackageDto)
activate Router

Router -> Router : 4. Execute ValidationPipe (CreateMembershipPackageDto)
activate Router
deactivate Router

opt [Invalid DTO]
    Router --> Boundary : 4.1. Return 400 Bad Request
    Boundary --> User : 4.1.1. Highlight Errors & Display Alert
end

Router -> Controller : 5. createMembershipPackage(dto, adminId)
activate Controller
Controller -> Service : 6. createMembershipPackage(dto, adminId)
activate Service

Service -> Repo : 7. findByName(trimmedName)
activate Repo
Repo -> Model : 8. Query Package By Name
activate Model
Model -> DB : 9. Execute Select Query
activate DB
DB --> Model : 10. Return Matching Record / Null
deactivate DB
Model --> Repo : 11. Return Package Record / Null
deactivate Model
Repo --> Service : 12. Return Existing Package / Null
deactivate Repo

Service -> Service : 13. Check Package Name Uniqueness
activate Service
deactivate Service

alt [Duplicate Package Name]
    Service --> Controller : 13.1. Throw BadRequestException ("Package name already exists")
    Controller --> Router : 13.1.1. Return 400 Bad Request
    Router --> Boundary : 13.1.2. Forward 400 Error Response
    Boundary --> User : 13.1.3. Display Duplicate Name Error Toast

else [Package Name Unique]
    Service -> Repo : 13.2. create(newPackageData)
    activate Repo
    Repo -> Model : 13.2.1. Insert New Package Record
    activate Model
    Model -> DB : 13.2.2. Execute Insert Query
    activate DB
    DB --> Model : 13.2.3. Return Created Package Record
    deactivate DB
    Model --> Repo : 13.2.4. Return New Package Entity
    deactivate Model
    Repo --> Service : 13.2.5. Return New Package Entity
    deactivate Repo

    Service -> Service : 13.2.6. Logger.log
    activate Service
    deactivate Service

    Service --> Controller : 13.2.7. Return Package Response
    deactivate Service
    Controller --> Router : 13.2.8. Return 201 Created
    deactivate Controller
    Router --> Boundary : 13.2.9. Forward 201 Created Response
    deactivate Router
    Boundary --> User : 13.2.10. Display Success Toast & Render New Package In Table
    deactivate Boundary
    deactivate User
end
@enduml
```

---

### 3.3. Thứ tự đóng activation & Xử lý Self-call

Mẫu chuẩn thể hiện đầy đủ ngữ cảnh gọi từ Router -> Controller -> Service. Tránh lỗi gọi `deactivate` trên các participant chưa được `activate`, và minh họa rõ cơ chế đóng self-call cũng như quy tắc đánh số phân cấp theo UC-53.3:

```plantuml
@startuml
participant "AuthRouter" as Router
participant "ProfileController" as Controller
participant "ProfileService" as Service
participant "ProfilePage" as Boundary
actor "Customer" as User

User -> Boundary : 1. Submit Profile Form
activate User
activate Boundary
Boundary -> Router : 2. PUT Request
activate Router
Router -> Controller : 3. Dispatch to Controller
activate Controller
Controller -> Service : 4. Update Profile (UserId, Dto)
activate Service

Service -> Service : 5. Evaluate User Status
activate Service
deactivate Service

alt EX-01: User Not Found [Early Return]
    Service --> Controller : 5.1. Throw NotFoundException (Uncaught)
    deactivate Service
    Controller --> Router : 5.1.1. Propagate to NestJS Filter -> Return 404 Not Found
    deactivate Controller
    Router --> Boundary : 5.1.2. Forward 404 Error Response
    deactivate Router
    Boundary --> User : 5.1.3. Display Account Error Toast
    deactivate Boundary
    deactivate User

else User Active & Success [Success Branch]
    Service --> Controller : 5.2. Return Active User DTO
    deactivate Service
    Controller --> Router : 5.2.1. Return 200 OK (UserResponseDto)
    deactivate Controller
    Router --> Boundary : 5.2.2. Forward Success Response
    deactivate Router
    Boundary --> User : 5.2.3. Render Updated Profile
    deactivate Boundary
    deactivate User
end
@enduml
```

---

### 3.4. Mẫu chuẩn cập nhật dữ liệu (Update Flow) — Chuẩn hóa theo Mentor Review (UC-42.2 / UC-56.4)

Mẫu chuẩn áp dụng trọn vẹn nhận xét của Mentor:
1. **Client Validation**: Boundary kiểm tra form trước khi gửi request (`1.1. Validate input fields`), có khối `opt Client Validation Failed` (`1.2. Show validation error message`).
2. **Khởi tạo & Kiểm tra DTO**: Tách bạch rõ 2 bước: `Router -> DTO : 2.1. new UpdateGymInfoDto(data)` rồi `DTO -> DTO : 2.2. validate()`.
3. **Loại bỏ tìm kiếm tồn tại thừa**: Vì form cập nhật mở ra sau thao tác xem (View), ID phòng tập/thiết bị đã có sẵn và hợp lệ theo Pre-conditions. **Không gọi `findFirst` và không vẽ nhánh 404**.
4. **Database chỉ trả Result**: `DB --> Repo : 5.2. Return Result`, Repo trả `5.3. Return Updated Record`.
5. **Luồng chính ưu tiên chạy thẳng**: Thực thi trực tiếp và phản hồi `200 OK` ra Boundary hiển thị Toast thành công.

```plantuml
@startuml
title UC-42.2: Update Gym Information

actor "System Admin" as Admin
participant "AdminGymSettingsPage" as Boundary
participant "GymInfoRouter" as Router
participant "UpdateGymInfoDto" as DTO
participant "GymInfoController" as Controller
participant "GymInfoService" as Service
participant ":GymInfoRepository" as Repo
database "PostgreSQL Database" as DB

Admin -> Boundary : 1. Modify Gym Info & Click "Save"
activate Admin
activate Boundary

Boundary -> Boundary : 1.1. Validate input fields
activate Boundary
deactivate Boundary

opt Client Validation Failed
    Boundary --> Admin : 1.2. Show validation error message
end

Boundary -> Router : 2. PUT /api/gym-info
activate Router

Router -> DTO : 2.1. new UpdateGymInfoDto(data)
activate DTO
DTO -> DTO : 2.2. validate()
activate DTO
deactivate DTO

alt Invalid DTO
    DTO --> Router : 2.3. Return Validation Errors
    deactivate DTO
    Router --> Boundary : 2.4. Return 400 Bad Request
    Boundary --> Admin : 2.5. Display Input Validation Errors
else Valid DTO
    DTO --> Router : 2.6. Return Validated DTO
    deactivate DTO

    Router -> Controller : 3. updateGymInfo(UpdateGymInfoDto, userId, ip)
    activate Controller

    Controller -> Service : 4. updateGymInfo(UpdateGymInfoDto, userId, ip)
    activate Service

    Service -> Repo : 5. updateGymInfo(id, data)
    activate Repo
    Repo -> DB : 5.1. Execute UPDATE Query
    activate DB
    DB --> Repo : 5.2. Return Result
    deactivate DB
    Repo --> Service : 5.3. Return Updated Record
    deactivate Repo

    Service --> Controller : 6. Return GymInfoActionResponseDto
    deactivate Service
    Controller --> Router : 7. Return 200 OK
    deactivate Controller
    Router --> Boundary : 8. Forward JSON Payload
    deactivate Router

    Boundary --> Admin : 9. Display Success Toast
    deactivate Boundary
    deactivate Admin
end
@enduml
```

---

### 3.5. Checklist theo từng nhánh

Trước khi kết thúc mỗi `alt/else`:

- [ ] Nếu là nhánh kết thúc sớm (_Early Return_): Service, Controller, Router, Boundary và Actor phải được deactivate lần lượt từ trong ra ngoài.
- [ ] Nếu là nhánh hợp lệ (_Happy Path_): Luồng xử lý phải được chuyển tiếp qua Controller/Service/Repo và chỉ deactivate khi tương tác hoàn tất.
- [ ] Không có Repository, Model, Database hoặc external service còn activation mở lơ lửng.
- [ ] Không có participant bị `deactivate` hai lần trên cùng một nhánh.
- [ ] Không có lệnh `activate` hàng loạt ở đầu nhánh `else`.
- [ ] Mọi self-call (`A -> A`) đều đã được đóng ngay tại chỗ (`activate A` rồi `deactivate A`).

---

## 4. Quy tắc Boundary phía Next.js

### 4.1. Không mặc định Page là Client Component

Trong Next.js App Router, `page.tsx` thường là Server Component. UI có `useState`, `useEffect`, `onClick`, `onSubmit` hoặc browser API bắt buộc nằm trong Client Component có chỉ thị `"use client"`.

Vì vậy, participant phía frontend phải là **thành phần thực sự nhận hành động của Actor và gửi API request qua mạng**, không phải lúc nào cũng là file Page.

### 4.2. Cách chọn participant (Tránh Accidental Complexity)

| Code thực tế                                                          | Participant nên dùng                   | Giải thích                                                                                    |
| :-------------------------------------------------------------------- | :------------------------------------- | :-------------------------------------------------------------------------------------------- |
| `ProfilePage` là Client Component và trực tiếp submit API             | `ProfilePage`                          | Khớp 1:1 với code                                                                             |
| `ProfilePage` là Server Component, `ProfileForm` submit API           | `ProfileForm`                          | Form con là network boundary thật                                                             |
| Hai route dùng chung `ProfileForm`                                    | `ProfileForm`                          | Thể hiện đúng component tái sử dụng                                                           |
| Form bị chia nhỏ thành nhiều file UI (`ProfileInput`, `SubmitBtn`...) | Dùng Form cha gần nhất (`ProfileForm`) | **Tránh over-engineering**: Không bóc tách vụn vặt các component UI con thuần trình bày       |
| Một sequence chủ ý khái quát luồng nghiệp vụ tổng thể                 | Cho phép dùng `ProfilePage`            | Chấp nhận abstraction ở mức màn hình nếu việc chia component con chỉ là kỹ thuật tổ chức code |

### 4.3. Ưu tiên tên thật trong source code

Ví dụ Page trực tiếp xử lý form:

```plantuml
participant "ProfilePage" as Boundary
````

Ví dụ form con mới thực sự xử lý sự kiện và gọi API:

```plantuml
participant "ProfileForm" as Boundary
```

Không nên tự thêm chữ `(Client Layer)` vào tên nếu source code không dùng tên đó. Không dùng stereotype:

```text
<<boundary>>
<<client>>
```

### 4.4. Use case dùng chung nhiều role

Có thể dùng một Sequence Diagram chung khi:

- Các role thực hiện cùng use case.
- Cùng endpoint hoặc cùng business flow.
- Khác biệt UI không làm thay đổi backend interaction đáng kể.

Nên tách sequence khi:

- Gọi endpoint khác nhau.
- Đi qua Router/Controller/Service khác nhau.
- Guard/role rule khác nhau đáng kể.
- Payload hoặc response khác nhau.
- Một UI có bước nghiệp vụ mà UI còn lại không có.

---

## 5. Quy tắc Đánh số Message (Hierarchical Numbering)

Để đảm bảo tài liệu chuyên nghiệp, chuẩn xác, dễ đọc và nhất quán tuyệt đối giữa các sơ đồ:

1. **Các bước luồng chính tuần tự**:
   - Các tương tác ngoài frame hoặc chuyển tiếp tuần tự được đánh số nguyên tăng dần liên tục:
     - `1. Submit Form...`
     - `2. Validate Form Data (Client)`
     - `3. HTTP Request (POST/PUT/GET...)`
     - `4. Execute ValidationPipe (Self-call trên Router)`
     - `5. Dispatch Controller Method`
     - `6. Dispatch Service Method`
     - `7. Repo Method` $\rightarrow$ `8. Model Query` $\rightarrow$ `9. DB Execute` $\rightarrow$ `10. DB Return` $\rightarrow$ `11. Model Return` $\rightarrow$ `12. Repo Return`
     - `13. Service Evaluation / Business Check`

2. **Quy tắc phân cấp khi rẽ nhánh (`alt / opt / else`)**:
   - Khi tại bước thứ `X` bắt đầu có rẽ nhánh (ví dụ sau bước `4. Execute ValidationPipe` hoặc bước `13. Check Existence / Uniqueness`):
     - **Nhánh kiểm tra lỗi (Early Return / Exception Branch)**:
       - Bước phản hồi / ném lỗi đầu tiên mang số phân nhánh: **`X.1.`** (ví dụ: `4.1. Return 400 Bad Request` hoặc `13.1. Throw NotFoundException`).
       - Các bước lan truyền lỗi ngược ra ngoài tiếp theo: **`X.1.1.`**, **`X.1.2.`**, **`X.1.3.`**... (ví dụ: `13.1.1. Return 404 Not Found` -> `13.1.2. Forward 404 Error Response` -> `13.1.3. Display Alert`).
     - **Nhánh luồng tiếp tục thành công (Happy Path)**:
       - Nhánh xử lý tiếp theo mang số: **`X.2.`** (ví dụ: `13.2. findFirst(...)` khi check trùng tên, hoặc `13.3. update(...)` khi lưu DB).
       - Mọi tương tác con bên trong nhánh thành công này đánh số phân cấp tuần tự:
         - `X.2.1. Query...` $\rightarrow$ `X.2.2. Execute Query` $\rightarrow$ `X.2.3. Return Record` $\rightarrow$ `X.2.4. Return Result` $\rightarrow$ `X.2.5. Return Data` $\rightarrow$ `X.2.6. Check...`
         - Nếu có nhánh lỗi bên trong khối lồng: `X.2.6.1. Throw Exception` $\rightarrow$ `X.2.6.1.1. Return 400` $\rightarrow$ `X.2.6.1.2. Forward 400` $\rightarrow$ `X.2.6.1.3. Display Toast`.
       - Nhánh ghi dữ liệu DB tiếp theo mang số: **`X.3.`** (ví dụ: `13.3. update(...)` hoặc `13.2. create(...)`):
         - `X.3.1. Update Record` $\rightarrow$ `X.3.2. Execute Query` $\rightarrow$ `X.3.3. Return Record` $\rightarrow$ `X.3.4. Return Package` $\rightarrow$ `X.3.5. Return Package` $\rightarrow$ `X.3.6. Logger.log` $\rightarrow$ `X.3.7. Return Response` $\rightarrow$ `X.3.8. Return 200 OK` $\rightarrow$ `X.3.9. Forward 200 OK` $\rightarrow$ `X.3.10. Display Toast & Update UI`.
     - **Khi thoát hoàn toàn khỏi frame `alt/else` sang luồng tương tác mới**: Mới sử dụng số nguyên kế tiếp (`X + 1.`).

3. **Quy tắc về Pre-conditions (Tiền điều kiện của Use Case)**:
   - Các điều kiện tiền đề đã được thỏa mãn trước khi bắt đầu Use Case (như: Đã đăng nhập, Đã có quyền Admin / Staff...) là **Pre-conditions**, không vẽ các bước xác thực Token hay Role Guard trừ khi chính Use Case đó có Actor chưa đăng nhập hoặc yêu cầu đặc thù.
   - Không tạo participant `ValidationPipe` riêng lẻ mà tích hợp gọn vào self-call của `Router` (`Execute ValidationPipe`) kèm khối `opt [Invalid DTO]` ngắt lỗi sớm, giúp sơ đồ tập trung 100% vào nghiệp vụ cốt lõi, giữ lifeline xuyên suốt và loại bỏ hoàn toàn các khung lồng nhau cồng kềnh.

---

## 6. Quy tắc Xử lý Exception & Đồng bộ HTTP Status Code

1. **Khớp chính xác Exception trong code**:
   - Ghi rõ tên Exception được throw trong Service: `Throw NotFoundException`, `Throw BadRequestException`, `Throw ConflictException`.
   - Tuyệt đối không đổi tên exception chung chung thành `Throw Error`.
2. **Khớp cơ chế NestJS Exception Filter (Không tự bịa try/catch ở Controller)**:
   - Trong NestJS, các method Controller thông thường **không dùng `try/catch`**. Khi Service ném `HttpException`, exception sẽ lan truyền (_bubble up / propagate_) qua Controller và được **NestJS Exception Filter** tự động bắt lấy để chuyển đổi thành HTTP Response (status code + response body).
   - Message trên sơ đồ phải phản ánh đúng cơ chế lan truyền này nhưng **vẫn phải đóng call-stack của cả hai tầng**:
     - `Service --> Controller : X.1. Throw NotFoundException (Uncaught)`
     - `deactivate Service`
     - `Controller --> Router : X.1.1. Propagate to NestJS Filter -> Return 404 Not Found`
     - `deactivate Controller`
   - Chỉ vẽ Controller trực tiếp xử lý/format lỗi nếu trong source code của Controller thực sự có khối `try/catch` hoặc cơ chế xử lý lỗi cục bộ được xác nhận.
   - **Tuyệt đối không bỏ qua `deactivate Controller`**: Dù là Exception Filter xử lý, Controller vẫn phải được đóng activation trong PlantUML để phản ánh việc sập call-stack và tránh lỗi render treo thanh activation.
3. **Quy tắc bảo toàn Status Code**:
   - HTTP status code trong sequence bắt buộc khớp code thực tế hoặc cơ chế mapping mặc định thật sự của framework.
   - Tuyệt đối không tự ý hoán đổi:
     - `400 Bad Request` $\leftrightarrow$ `422 Unprocessable Entity`
     - `401 Unauthorized` $\leftrightarrow$ `403 Forbidden`
     - `404 Not Found` $\leftrightarrow$ `400 Bad Request`
     - `409 Conflict` $\leftrightarrow$ `400 Bad Request`

---

## 7. Quy tắc thay thế trong V6

Các câu sau được xem là phiên bản chuẩn để thay thế diễn đạt chưa rõ trong V6:

### Model

> `User` là lifeline khái niệm đại diện cho Prisma schema model delegate / data-mapping abstraction được Repository sử dụng theo quy ước học thuật bắt buộc của dự án. Không tuyên bố đây là object runtime riêng hoặc yêu cầu bắt buộc của Clean Architecture thực tế.

### Activation

> Trong mọi nhánh `alt/else/opt` kết thúc interaction, phải vẽ response đúng hướng và đóng thủ công tất cả activation còn mở theo thứ tự từ tầng trong ra tầng ngoài. Nhánh hợp lệ phải tiếp tục luồng xử lý đến khi hoàn tất. Mũi tên return không tự thay thế `deactivate`. Không tái kích hoạt hàng loạt ở đầu `else`.

### Boundary

> Boundary là component frontend thực sự nhận thao tác người dùng và gửi request qua mạng. Dùng tên đúng source code (`ProfilePage`, `ProfileForm`...). Không mặc định `page.tsx` là Client Component; nếu Page là Server Component và form con là Client Component thì dùng form con làm Boundary.

---

## 8. Kết luận áp dụng

Các điểm hiệu chỉnh trong V6.2:

- **Chuẩn hóa Model Prisma**: Xác định rõ vai trò là Data Access Abstraction để vừa đáp ứng yêu cầu của giảng viên, vừa giữ tính chính xác về mặt kiến trúc.
- **Sửa dứt điểm lỗi logic luồng**: Nhánh `Valid Token` chạy thông suốt vào lõi hệ thống; nhánh lỗi đóng sạch activation.
- **Chuẩn hóa đánh số**: Áp dụng quy chuẩn số phân cấp thống nhất, xóa bỏ tình trạng đánh số nhảy cóc.
- **Dung hòa Boundary Next.js**: Vừa chính xác về Network Boundary, vừa tránh phân mảnh vụn vặt gây khó khăn cho việc bảo trì tài liệu.

---

## XI. Quy tắc bắt buộc đồng bộ Message trả về với Source Code thực tế (Traceability)

### 1. Nguyên tắc bắt buộc

Mọi message gọi đi và message trả về trong Sequence Diagram BẮT BUỘC phải đối chiếu trực tiếp với source code thực tế của dự án OmniGym. Tuyệt đối không được tự đặt tên message, tự suy diễn dữ liệu trả về, tự thêm status code, hay tự hoàn thiện response chỉ để làm sơ đồ đẹp hoặc đủ luồng.

### 2. Điều khoản Điều chỉnh Riêng cho Tầng Data Access (Prisma Model Abstraction)

> **Quy định dung hòa học thuật:**
> Riêng đối với tầng `Model` và `Database` tại Mục 2: Do quy ước học thuật của môn học bắt buộc phải thể hiện đủ chuỗi 4 tầng `Service → Repository → Model → Database`, các message `Query...` giữa Repository → Model và `Execute SELECT/INSERT...` giữa Model → Database được coi là **Đặc tả logic truy vấn dữ liệu (Data Access Logic Specification)** đại diện cho Prisma Query Engine.
>
> **Ngoài trừ ngoại lệ mô hình hóa nêu trên**, TẤT CẢ các message và phân tầng còn lại (Boundary, Router, Middleware, Controller, Service, Repository, DTO, Entity, Exception, Status Code) BẮT BUỘC phải đối chiếu 1:1 với source code thực tế.

### 3. Phạm vi bắt buộc phải khớp code

Khi vẽ message giữa các tầng, bắt buộc phải đối chiếu đúng các thành phần sau trong code:

- Tên method thực tế hoặc ý nghĩa nghiệp vụ thực tế của method.
- Request DTO thực tế, Query DTO thực tế, Param DTO thực tế nếu có.
- Response DTO thực tế nếu endpoint có trả DTO.
- Entity / Model thực tế được trả về giữa Repository và Service.
- Exception thực tế được throw trong code.
- HTTP status code thực tế được trả về từ controller / exception filter.
- Nội dung frontend hiển thị thực tế nếu đã có trong code UI (toast, modal, inline error, redirect).

### 4. Quy tắc đặt message return

Message return ở sequence KHÔNG được viết chung chung nếu code đã thể hiện rõ kiểu trả về.

- **ĐÚNG:**
  - `Controller --> Router : Return 200 OK (UpdateProfileResponseDto)`
  - `Service --> Controller : Return UpdateProfileResponseDto`
  - `Repo --> Service : Return User Entity`
- **SAI:**
  - `Controller --> Router : Return Success`
  - `Service --> Controller : Return Data`
  - `Repo --> Service : Return Result`

Nếu code chỉ trả raw entity thì ghi đúng entity. Nếu code map sang DTO thì ghi đúng DTO. Không được tự bịa class name nếu code không có.

### 5. Quy tắc với status code và exception

HTTP status code trong sequence bắt buộc khớp code thực tế hoặc khớp cơ chế mặc định thật sự của framework đang dùng. Exception ghi trong sequence phải đúng loại exception được throw trong code.
Không được tự đổi:

- 400 thành 422
- 401 thành 403
- 404 thành 400
- Conflict thành Bad Request

### 6. Quy tắc với frontend display message

Message phía `Boundary --> User` như:

- `Show Success Toast`
- `Display Error Alert`
- `Highlight Validation Error`
- `Redirect to /login`

chỉ được ghi khi hành vi đó thực sự tồn tại trong frontend code, design flow, hoặc đặc tả nghiệp vụ đã được xác nhận.

Nếu chưa xác minh được UI xử lý cụ thể thế nào, phải dùng mô tả trung tính:

- `Display Error Response`
- `Display Validation Feedback`
- `Update UI With Returned Data`

### 7. Quy trình bắt buộc trước khi chốt sequence

Trước khi chốt một sequence diagram, bắt buộc kiểm tra:

1. Endpoint controller trả về kiểu gì.
2. Service trả về entity hay DTO.
3. Repository trả về entity nào.
4. Exception nào thực sự được throw.
5. HTTP status nào thực sự xuất hiện.
6. Frontend đang hiển thị lỗi/thành công bằng cách nào.
7. Đã render-test trên PlantUML để đảm bảo không lỗi cú pháp hoặc activation treo.

### 8. Nguyên tắc tối thượng

Sequence Diagram phải phản ánh đúng hệ thống đã code, không phải phiên bản "nên có". Ưu tiên tính đúng để phục vụ review, đặc tả và testing; không ưu tiên làm sơ đồ mượt hoặc đẹp bằng cách thêm message giả.
