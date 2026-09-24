# QUY CHUẨN SEQUENCE DIAGRAM PLANTUML — OMNIGYM

**Công nghệ:** Next.js + NestJS  
**Phạm vi:** Một phòng gym duy nhất  
**Vai trò:** `ADMIN`, `MANAGER`, `STAFF`, `TRAINER`, `CUSTOMER`, `GUEST`  
**Bản sửa:** Loại bỏ toàn bộ `activate` dư ở đầu nhánh `else`; chuẩn hóa activation để PlantUML render được.

---

## I. Quy ước kiến trúc

Sơ đồ phải phản ánh code thực tế. Luồng đầy đủ có thể gồm:

```text
Actor → Next.js Page → Router → Middleware → RoleGuard → ValidationPipe
→ Controller → Service → Repository → Model → Database
```

Thành phần không áp dụng cho endpoint phải được bỏ khỏi sơ đồ.

- Giữ `AuthRouter` cho các use case thật sự đi qua router này.
- Không tự thêm `JwtAuthGuard`; dự án hiện chỉ dùng Middleware và `RoleGuard`.
- Model dùng tên domain như `User`, `Booking`, `Membership`; không nối hậu tố `Model`.
- Page dùng tên thuần như `LoginPage`; không thêm `<<...>>` vào tên.
- Không còn `Branch`, `BranchManager`, `Partner`, `branchId` hoặc xử lý đa chi nhánh.

---

## II. Thành phần

| Thành phần   | Khai báo      | Ví dụ               | Alias        |
| ------------ | ------------- | ------------------- | ------------ |
| Actor        | `actor`       | `"Customer"`        | `User`       |
| Next.js Page | `participant` | `"LoginPage"`       | `Boundary`   |
| Router       | `participant` | `"AuthRouter"`      | `Router`     |
| Middleware   | `participant` | `"AuthMiddleware"`  | `Middleware` |
| Guard        | `participant` | `"RoleGuard"`       | `Guard`      |
| Pipe         | `participant` | `"ValidationPipe"`  | `Pipe`       |
| Controller   | `participant` | `"AuthController"`  | `Controller` |
| Service      | `participant` | `"AuthService"`     | `Service`    |
| Repository   | `participant` | `":UserRepository"` | `Repo`       |
| Model        | `participant` | `"User"`            | `Model`      |
| Database     | `database`    | `"Database"`        | `DB`         |

Khai báo mẫu:

```plantuml
@startuml
actor "Guest" as User
participant "LoginPage" as Boundary
participant "AuthRouter" as Router
participant "AuthMiddleware" as Middleware
participant "RoleGuard" as Guard
participant "ValidationPipe" as Pipe
participant "AuthController" as Controller
participant "AuthService" as Service
participant ":UserRepository" as Repo
participant "User" as Model
database "Database" as DB
@enduml
```

### Nhiều Model

Tên hiển thị vẫn là tên domain; alias chỉ dùng để phân biệt trong mã:

```plantuml
@startuml
participant ":UserRepository" as UserRepo
participant "User" as UserData
participant ":MembershipRepository" as MembershipRepo
participant "Membership" as MembershipData
database "Database" as DB
@enduml
```

Không dùng các tên như `UserModel`, `BookingModel`, `MembershipModel`.

---

## III. Actor và Page

Actor hợp lệ:

```text
Admin, Manager, Staff, Trainer, Customer, Guest
```

Nếu nhiều role cùng thực hiện use case:

```plantuml
@startuml
actor "Admin / Manager" as User
participant "UserManagementPage" as Boundary
@enduml
```

Sequence use case giao diện bắt đầu từ thao tác UI:

```plantuml
User -> Boundary : 1. Click "Login"
activate User
activate Boundary
```

Với form create/update/login/register, có thể validation phía client:

```plantuml
Boundary -> Boundary : 2. Validate Input Fields (Client)
activate Boundary
deactivate Boundary
opt Invalid UI Input
    Boundary --> User : 2.1. Show Validation Error
end
```

Không thêm stereotype vào tên Page. `Boundary` chỉ là alias PlantUML.

---

## IV. AuthRouter

`AuthRouter` dùng cho các route xác thực hoặc route thực sự được khai báo trong router này, ví dụ:

- Đăng ký, đăng nhập, đăng xuất.
- Làm mới token.
- Quên hoặc đặt lại mật khẩu.
- Lấy hồ sơ hiện tại nếu endpoint thuộc AuthRouter.
- Quản lý tài khoản nếu code đặt route tại AuthRouter.

Không ép mọi module đi qua `AuthRouter`. Module khác phải dùng Router thật trong code.

### Route public

```text
Guest → Page → AuthRouter → ValidationPipe → AuthController
→ AuthService → UserRepository → User → Database
```

### Route cần xác thực

```text
Actor → Page → AuthRouter → AuthMiddleware → AuthController
→ AuthService → UserRepository → User → Database
```

### Route cần role

```text
Actor → Page → AuthRouter → AuthMiddleware → RoleGuard
→ ValidationPipe → AuthController → AuthService
→ UserRepository → User → Database
```

Router không gọi trực tiếp Service, Repository, Model hoặc Database.

---

## V. Middleware và RoleGuard

- `AuthMiddleware` xác thực token/session và gắn user vào request context.
- `RoleGuard` kiểm tra role trong request context với metadata của endpoint.
- Middleware đứng trước RoleGuard.
- Không gộp Middleware và RoleGuard.

Phân biệt lỗi:

- Thiếu hoặc sai token/session: `401 Unauthorized`.
- Đã xác thực nhưng thiếu quyền: `403 Forbidden`.

Sau khi Middleware thành công, `userId`, `email`, `role` được xem là có sẵn nếu code đã gắn vào request. Không vẽ bước decode hoặc extract lặp lại.

---

## VI. ValidationPipe

- Chỉ vẽ `ValidationPipe` nếu code dùng và việc validation có ý nghĩa trong sơ đồ.
- Nếu Pipe global và không phải trọng tâm, có thể bỏ participant này.
- Validation phía client và DTO validation phía backend là hai bước khác nhau.

Có Pipe:

```plantuml
Router -> Pipe : Validate LoginDto
activate Pipe
Pipe --> Router : Return Validated LoginDto
deactivate Pipe
Router -> Controller : Login (LoginDto)
```

Không có/không cần vẽ Pipe:

```plantuml
Router -> Controller : Login (LoginDto)
```

---

## VII. Repository và Model

Luồng chuẩn:

```text
Service → Repository → Model → Database
```

Ví dụ:

```plantuml
Service -> Repo : Find User By Email
activate Repo
Repo -> Model : Query User By Email
activate Model
Model -> DB : Execute SELECT Query
activate DB
DB --> Model : Return User Record / Null
deactivate DB
Model --> Repo : Return User / Null
deactivate Model
Repo --> Service : Return User / Null
deactivate Repo
```

Quy tắc:

- Repository đứng ngay trước Model trong danh sách participant.
- Model hiển thị bằng tên domain, ví dụ `User`.
- Model không nhận Request DTO hoặc Response DTO.
- Model không chứa business logic.
- Service xử lý nghiệp vụ và mapping response.
- Chỉ vẽ Model nếu code thực sự có tầng Model tương ứng.

---

## VIII. DTO và message

Các nhóm DTO:

- Body: `RegisterDto`, `LoginDto`, `CreateUserDto`, `UpdateUserDto`.
- Query: `GetUsersQueryDto`.
- Response: `AuthResponseDto`, `UserResponseDto`.

Message request dùng HTTP method + business action + DTO:

```plantuml
Boundary -> Router : 3. POST Request Login (LoginDto)
```

Không chỉ ghi URL thô.

Phạm vi:

- Boundary và Router sử dụng Request DTO.
- Controller nhận DTO đã validation.
- Service nhận DTO hoặc domain data theo code.
- Repository nhận primitive, domain data hoặc query object nội bộ.
- Model chỉ làm việc với dữ liệu ORM/domain.
- Response DTO được trả ra ngoài qua Service, Controller và Router.

---

## IX. Quy tắc activation

### Nguyên tắc cơ bản

- `activate` dùng khi participant bắt đầu một execution mới.
- `deactivate` dùng khi execution đó kết thúc.
- Self-call có activation lồng riêng.
- Không `activate` một participant lần nữa khi execution hiện tại của nó vẫn đang mở.
- Mỗi nhánh kết thúc phải đóng những participant đang hoạt động trong chính đường chạy đó.

### Quy tắc đặc biệt với `alt/else`

PlantUML phân tích trạng thái activation của các nhánh `alt/else`. **Không tái kích hoạt hàng loạt các lifeline kế thừa ngay đầu nhánh `else`** chỉ vì nhánh trước đã chứa `deactivate`.

Sai — chỉ minh họa lỗi, không phải mã PlantUML hợp lệ:

```text
alt Invalid Credentials
    Service --> Controller : Return Error
    deactivate Service
    Controller --> Router : Return 401
    deactivate Controller
else Valid Credentials
    activate Service      // dư
    activate Controller   // dư
    activate Router       // dư
    activate Boundary     // dư
    activate User         // dư
    Service --> Controller : Return AuthResponseDto
end
```

Đúng:

```plantuml
alt Invalid Credentials
    Service --> Controller : Return Error
    deactivate Service
    Controller --> Router : Return 401
    deactivate Controller
else Valid Credentials
    Service --> Controller : Return AuthResponseDto
    deactivate Service
    Controller --> Router : Return 200 OK
    deactivate Controller
end
```

### Khi nào được activate trong else

Chỉ `activate` participant khi nhánh `else` tạo **một lời gọi execution mới** đến participant đó:

```plantuml
alt User Not Found
    Service --> Controller : Throw NotFoundException
else User Found
    Service -> Repo : Update User
    activate Repo
    Repo -> Model : Persist User
    activate Model
end
```

Ở đây `Repo` và `Model` được activate vì lời gọi của chúng bắt đầu trong nhánh `else`; không phải tái kích hoạt lifeline kế thừa từ trước `alt`.

### Không dùng quy tắc cross-branch reactivation cũ

Bỏ hoàn toàn quy tắc cũ yêu cầu thêm các dòng sau ở đầu mọi nhánh `else`:

```text
activate Service
activate Controller
activate Router
activate Boundary
activate User
```

Các dòng này có thể tạo lỗi `Activate/Deactivate already done on ...`.

---

## X. Đánh số và nhánh

- Dùng số nguyên cho bước chính.
- Dùng số thập phân cho bước con.
- Model/Database call là bước con của Repository call.

Ví dụ:

```plantuml
Service -> Repo : 8. Find User By Email
Repo -> Model : 8.1. Query User By Email
Model -> DB : 8.1.1. Execute SELECT Query
DB --> Model : 8.1.2. Return Record / Null
Model --> Repo : 8.1.3. Return User / Null
Repo --> Service : 9. Return User / Null
```

Trước `alt`, thành phần quyết định phải self-call:

```plantuml
Service -> Service : 10. Evaluate Credentials
activate Service
deactivate Service
alt Invalid Credentials
    ...
else Valid Credentials
    ...
end
```

Self-call chỉ đóng activation lồng do self-call tạo; activation ngoài của Service vẫn tiếp tục tới response của nhánh.

---

## XI. Mũi tên

- `->`: request/call xuôi chiều.
- `-->`: response/return ngược chiều.
- Không dùng `->` cho response.
- Không dùng `note`, `note left`, `note right`, `note over`.

Response cuối phải nằm trong từng nhánh kết thúc nếu status hoặc nội dung khác nhau.

---

## XII. Mẫu đăng nhập đã sửa

Mẫu này **không còn năm dòng `activate` dư ở đầu nhánh `else Valid Credentials`**.

```plantuml
@startuml
actor "Guest" as User
participant "LoginPage" as Boundary
participant "AuthRouter" as Router
participant "ValidationPipe" as Pipe
participant "AuthController" as Controller
participant "AuthService" as Service
participant ":UserRepository" as Repo
participant "User" as Model
database "Database" as DB

User -> Boundary : 1. Click "Login"
activate User
activate Boundary

Boundary -> Boundary : 2. Validate Input Fields (Client)
activate Boundary
deactivate Boundary

Boundary -> Router : 3. POST Request Login (LoginDto)
activate Router
Router -> Pipe : 4. Validate LoginDto
activate Pipe
Pipe --> Router : 5. Return Validated LoginDto
deactivate Pipe
Router -> Controller : 6. Login (LoginDto)
activate Controller
Controller -> Service : 7. Authenticate User (LoginDto)
activate Service

Service -> Repo : 8. Find User By Email
activate Repo
Repo -> Model : 8.1. Query User By Email
activate Model
Model -> DB : 8.1.1. Execute SELECT Query
activate DB
DB --> Model : 8.1.2. Return User Record / Null
deactivate DB
Model --> Repo : 8.1.3. Return User / Null
deactivate Model
Repo --> Service : 9. Return User / Null
deactivate Repo

Service -> Service : 10. Validate Credentials
activate Service
deactivate Service

alt Invalid Credentials
    Service --> Controller : 10.1. Throw UnauthorizedException
    deactivate Service
    Controller --> Router : 10.1.1. Return 401 Unauthorized
    deactivate Controller
    Router --> Boundary : 10.1.2. Forward Error Response
    deactivate Router
    Boundary --> User : 10.1.3. Display Login Error
    deactivate Boundary
    deactivate User
else Valid Credentials
    Service --> Controller : 10.2. Return AuthResponseDto
    deactivate Service
    Controller --> Router : 10.2.1. Return 200 OK
    deactivate Controller
    Router --> Boundary : 10.2.2. Forward AuthResponseDto
    deactivate Router
    Boundary --> User : 10.2.3. Redirect To Dashboard
    deactivate Boundary
    deactivate User
end
@enduml
```

---

## XIII. Mẫu route có RoleGuard đã sửa

Mẫu này cũng không tái kích hoạt Router, Boundary hoặc User ở đầu các nhánh `else`.

```plantuml
@startuml
actor "Admin" as User
participant "UserManagementPage" as Boundary
participant "AuthRouter" as Router
participant "AuthMiddleware" as Middleware
participant "RoleGuard" as Guard
participant "ValidationPipe" as Pipe
participant "AuthController" as Controller
participant "AuthService" as Service
participant ":UserRepository" as Repo
participant "User" as Model
database "Database" as DB

User -> Boundary : 1. Click "Create User"
activate User
activate Boundary
Boundary -> Boundary : 2. Validate Input Fields (Client)
activate Boundary
deactivate Boundary
Boundary -> Router : 3. POST Request Create User (CreateUserDto)
activate Router

Router -> Middleware : 4. Verify Access Token
activate Middleware
Middleware -> Middleware : 5. Evaluate Token
activate Middleware
deactivate Middleware

alt Invalid Token
    Middleware --> Router : 5.1. Return 401 Unauthorized
    deactivate Middleware
    Router --> Boundary : 5.1.1. Forward Authentication Error
    deactivate Router
    Boundary --> User : 5.1.2. Display Authentication Error
    deactivate Boundary
    deactivate User
else Valid Token
    Middleware --> Router : 5.2. Return Authenticated Request
    deactivate Middleware
    Router -> Guard : 6. Check ADMIN Role
    activate Guard
    Guard -> Guard : 7. Evaluate Required Roles
    activate Guard
    deactivate Guard

    alt Insufficient Role
        Guard --> Router : 7.1. Return 403 Forbidden
        deactivate Guard
        Router --> Boundary : 7.1.1. Forward Authorization Error
        deactivate Router
        Boundary --> User : 7.1.2. Display Authorization Error
        deactivate Boundary
        deactivate User
    else Authorized
        Guard --> Router : 7.2. Return Authorized Result
        deactivate Guard
        Router -> Pipe : 8. Validate CreateUserDto
        activate Pipe
        Pipe --> Router : 9. Return Validated CreateUserDto
        deactivate Pipe
        Router -> Controller : 10. Create User (CreateUserDto)
        activate Controller
        Controller -> Service : 11. Create User (CreateUserDto)
        activate Service
        Service -> Repo : 12. Save User
        activate Repo
        Repo -> Model : 12.1. Persist User
        activate Model
        Model -> DB : 12.1.1. Execute INSERT Query
        activate DB
        DB --> Model : 12.1.2. Return Saved Record
        deactivate DB
        Model --> Repo : 12.1.3. Return Saved User
        deactivate Model
        Repo --> Service : 12.2. Return Saved User
        deactivate Repo
        Service --> Controller : 13. Return UserResponseDto
        deactivate Service
        Controller --> Router : 14. Return 201 Created
        deactivate Controller
        Router --> Boundary : 15. Forward UserResponseDto
        deactivate Router
        Boundary --> User : 16. Display Create User Success
        deactivate Boundary
        deactivate User
    end
end
@enduml
```

---

## XIV. Những điều cấm

- Không thêm `activate` hàng loạt ở đầu nhánh `else` cho lifeline đã hoạt động từ trước `alt`.
- Không dùng quy tắc “cross-branch reactivation” cũ.
- Không nối hậu tố `Model` vào tên Model.
- Không thêm stereotype vào tên Page.
- Không tự thêm `JwtAuthGuard`.
- Không để Router gọi thẳng Service/Repository/Model.
- Không để Controller gọi Repository/Model/Database.
- Không để Model nhận DTO hoặc chứa business logic.
- Không thêm dữ liệu đa chi nhánh.
- Không dùng role ngoài sáu role hiện tại.
- Không bịa participant hoặc bước xử lý không có trong code.

---

## XV. Checklist

- [ ] Không có `activate` dư ngay sau `else`.
- [ ] Mỗi activation ứng với một execution mới thực sự.
- [ ] Mỗi nhánh đóng đúng các activation của đường chạy đó.
- [ ] Self-call chỉ đóng activation lồng của self-call.
- [ ] Mẫu PlantUML đã được kiểm tra render.
- [ ] Page dùng tên thuần.
- [ ] Router đúng code.
- [ ] Middleware đứng trước RoleGuard.
- [ ] `401` và `403` đúng trách nhiệm.
- [ ] Repository gọi Model tên domain như `User`.
- [ ] Không có tên nối hậu tố `Model`.
- [ ] Không còn dữ liệu đa chi nhánh.
