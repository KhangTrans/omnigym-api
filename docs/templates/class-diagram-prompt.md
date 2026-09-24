# QUY CHUẨN CLASS DIAGRAM PLANTUML — OMNIGYM

**Công nghệ:** Next.js + NestJS  
**Phạm vi:** Một phòng gym duy nhất  
**Vai trò:** `ADMIN`, `MANAGER`, `STAFF`, `TRAINER`, `CUSTOMER`, `GUEST`

## I. Quy ước

- Giữ `AuthRouter` nếu class này có trong code.
- Model dùng tên domain như `User`, `Booking`, `Membership`; không nối hậu tố `Model`.
- Không tạo thêm Entity trùng nghĩa nếu Model đã là ORM Entity/Schema.
- Page Next.js dùng tên thuần, không thêm stereotype.
- Không thêm class không tồn tại trong code.
- Không còn `Branch`, `BranchManager`, `Partner`, `branchId` hoặc quan hệ đa chi nhánh.

## II. Cấu trúc

```plantuml
@startuml
skinparam classAttributeIconSize 0
skinparam linetype ortho
skinparam packageStyle rectangle
skinparam shadowing false

' --- NEXT.JS PAGES ---
' --- ROUTERS ---
' --- MODULES ---
' --- MIDDLEWARES ---
' --- GUARDS ---
' --- PIPES ---
' --- CONTROLLERS ---
' --- SERVICES ---
' --- REPOSITORIES ---
' --- MODELS ---
' --- DTOs ---
' --- INTERFACES ---
' --- ENUMS ---
' --- RELATIONSHIPS ---

@enduml
```

Không tạo khu vực `ENTITIES` riêng nếu các class trong `MODELS` đã là ORM Entity/Schema.

## III. Quy trình code-first

Phải xác định từ code:

1. Next.js Page liên quan.
2. Router và route methods.
3. Module NestJS.
4. Middleware, RoleGuard và Pipe.
5. Controller và Service methods.
6. Repository methods.
7. Model ORM/Schema thật.
8. Toàn bộ field database của Model.
9. DTO, interface, enum và relationship.

## IV. Page

```plantuml
class LoginPage {
    +submitLogin(dto: LoginDto): Promise<AuthResponseDto>
    +showValidationError(): void
    +redirectToDashboard(): void
}
```

Không thêm stereotype vào Page.

## V. AuthRouter

```plantuml
class AuthRouter <<Router>> {
    -authController: AuthController
    +postRegister(dto: RegisterDto): Promise<UserResponseDto>
    +postLogin(dto: LoginDto): Promise<AuthResponseDto>
    +postRefresh(dto: RefreshTokenDto): Promise<AuthResponseDto>
    +postLogout(user: AuthenticatedUser): Promise<void>
    +getProfile(user: AuthenticatedUser): Promise<UserResponseDto>
}
```

- Chỉ giữ methods có thật.
- Router gọi Middleware/Guard/Pipe/Controller theo route.
- Router không gọi Service, Repository hoặc Model trực tiếp.

## VI. Middleware, Guard và Pipe

```plantuml
class AuthMiddleware <<Middleware>> {
    +use(req: Request, res: Response, next: NextFunction): void
}

class RoleGuard <<Guard>> {
    -reflector: Reflector
    +canActivate(context: ExecutionContext): boolean | Promise<boolean>
}

class ValidationPipe <<Pipe>> {
    +transform(value: object, metadata: ArgumentMetadata): object
}
```

- Không gộp ba thành phần thành một class.
- Không tự thêm `JwtAuthGuard`.
- Chỉ vẽ Pipe nếu code có hoặc cần thể hiện kiến trúc.

## VII. Controller và Service

```plantuml
class AuthController <<Controller>> {
    -authService: AuthService
    +register(dto: RegisterDto): Promise<UserResponseDto>
    +login(dto: LoginDto): Promise<AuthResponseDto>
    +refresh(dto: RefreshTokenDto): Promise<AuthResponseDto>
    +logout(user: AuthenticatedUser): Promise<void>
}

class AuthService <<Service>> {
    -userRepository: UserRepository
    +register(dto: RegisterDto): Promise<UserResponseDto>
    +login(dto: LoginDto): Promise<AuthResponseDto>
    +validateUser(email: string, password: string): Promise<User | null>
}
```

Controller gọi Service; Service chứa business logic và gọi Repository.

## VIII. Repository

```plantuml
class UserRepository <<Repository>> {
    -user: User
    +findById(id: string): Promise<User | null>
    +findByEmail(email: string): Promise<User | null>
    +findAll(query: GetUsersQuery): Promise<User[]>
    +create(data: Partial<User>): Promise<User>
    +save(user: User): Promise<User>
    +update(id: string, data: Partial<User>): Promise<User>
}
```

Repository xử lý data access, không nhận HTTP request/response và không chứa business rule của Service.

## IX. Model

Model dùng trực tiếp tên domain:

```plantuml
class User {
    +id: string
    +email: string
    +passwordHash: string
    +fullName: string
    +role: UserRole
    +status: UserStatus
    +createdAt: Date
    +updatedAt: Date
}
```

Quy tắc:

- Section `MODELS` xác định vai trò, nên không cần hậu tố trong tên class.
- Nếu `User` vừa là ORM mapping vừa là data entity, chỉ vẽ một class `User`.
- Chỉ tách Model/Entity khi code thật sự có hai class khác nhau.
- Liệt kê đầy đủ field database theo code.
- Không bịa ORM methods nếu class không định nghĩa chúng.
- Model không nhận Request/Response DTO và không chứa business logic.

## X. DTO, interface và enum

```plantuml
class LoginDto <<DTO>> {
    +email: string
    +password: string
}

class UpdateUserDto <<DTO>> {
    +fullName?: string
    +role?: UserRole
    +status?: UserStatus
}

class UserResponseDto <<DTO>> {
    +id: string
    +email: string
    +fullName: string
    +role: UserRole
    +status: UserStatus
}

interface AuthenticatedUser {
    +id: string
    +email: string
    +role: UserRole
}

enum UserRole <<enumeration>> {
    ADMIN
    MANAGER
    STAFF
    TRAINER
    CUSTOMER
    GUEST
}
```

- Optional field dùng `?` nếu code optional.
- Response DTO không chứa password/password hash.
- Chỉ giữ `GUEST` nếu đây là account role thật trong code/database.

## XI. Quan hệ

```plantuml
LoginPage --> AuthRouter
AuthRouter --> AuthMiddleware
AuthRouter --> RoleGuard
AuthRouter --> ValidationPipe
AuthRouter --> AuthController
AuthController --> AuthService
AuthService --> UserRepository
UserRepository --> User

AuthRouter ..> LoginDto
AuthController ..> LoginDto
AuthService ..> UserResponseDto
RoleGuard ..> UserRole
User ..> UserRole
```

- `-->`: dependency/lời gọi ổn định.
- `..>`: sử dụng tạm thời qua tham số, kiểu trả về hoặc metadata.
- Không mặc định aggregation giữa Model và Enum.
- Composition chỉ dùng khi lifecycle ownership được code/domain xác nhận.
- Multiplicity phải lấy từ ORM/schema thật.

## XII. Mẫu hoàn chỉnh

```plantuml
@startuml
skinparam classAttributeIconSize 0
skinparam linetype ortho
skinparam packageStyle rectangle
skinparam shadowing false

' --- NEXT.JS PAGES ---
class LoginPage {
    +submitLogin(dto: LoginDto): Promise<AuthResponseDto>
    +redirectToDashboard(): void
}

' --- ROUTERS ---
class AuthRouter <<Router>> {
    -authController: AuthController
    +postLogin(dto: LoginDto): Promise<AuthResponseDto>
    +postLogout(user: AuthenticatedUser): Promise<void>
}

' --- MIDDLEWARES ---
class AuthMiddleware <<Middleware>> {
    +use(req: Request, res: Response, next: NextFunction): void
}

' --- GUARDS ---
class RoleGuard <<Guard>> {
    -reflector: Reflector
    +canActivate(context: ExecutionContext): boolean | Promise<boolean>
}

' --- PIPES ---
class ValidationPipe <<Pipe>> {
    +transform(value: object, metadata: ArgumentMetadata): object
}

' --- CONTROLLERS ---
class AuthController <<Controller>> {
    -authService: AuthService
    +login(dto: LoginDto): Promise<AuthResponseDto>
    +logout(user: AuthenticatedUser): Promise<void>
}

' --- SERVICES ---
class AuthService <<Service>> {
    -userRepository: UserRepository
    +login(dto: LoginDto): Promise<AuthResponseDto>
    +validateUser(email: string, password: string): Promise<User | null>
}

' --- REPOSITORIES ---
class UserRepository <<Repository>> {
    -user: User
    +findById(id: string): Promise<User | null>
    +findByEmail(email: string): Promise<User | null>
    +save(user: User): Promise<User>
}

' --- MODELS ---
class User {
    +id: string
    +email: string
    +passwordHash: string
    +fullName: string
    +role: UserRole
    +status: UserStatus
    +createdAt: Date
    +updatedAt: Date
}

' --- DTOs ---
class LoginDto <<DTO>> {
    +email: string
    +password: string
}

class AuthResponseDto <<DTO>> {
    +accessToken: string
    +refreshToken: string
    +user: UserResponseDto
}

class UserResponseDto <<DTO>> {
    +id: string
    +email: string
    +fullName: string
    +role: UserRole
    +status: UserStatus
}

' --- INTERFACES ---
interface AuthenticatedUser {
    +id: string
    +email: string
    +role: UserRole
}

' --- ENUMS ---
enum UserRole <<enumeration>> {
    ADMIN
    MANAGER
    STAFF
    TRAINER
    CUSTOMER
    GUEST
}

enum UserStatus <<enumeration>> {
    ACTIVE
    INACTIVE
    BLOCKED
}

' --- RELATIONSHIPS ---
LoginPage --> AuthRouter
AuthRouter --> AuthMiddleware
AuthRouter --> RoleGuard
AuthRouter --> ValidationPipe
AuthRouter --> AuthController
AuthController --> AuthService
AuthService --> UserRepository
UserRepository --> User

AuthRouter ..> LoginDto
AuthRouter ..> AuthResponseDto
AuthController ..> LoginDto
AuthController ..> AuthenticatedUser
AuthService ..> LoginDto
AuthService ..> AuthResponseDto
AuthService ..> UserResponseDto
RoleGuard ..> AuthenticatedUser
RoleGuard ..> UserRole
User ..> UserRole
User ..> UserStatus
@enduml
```

## XIII. Checklist

- [ ] Page dùng tên thuần.
- [ ] Router và methods đúng code.
- [ ] Middleware, RoleGuard và Pipe tách riêng.
- [ ] Không có guard không tồn tại trong code.
- [ ] Controller gọi Service.
- [ ] Service gọi Repository.
- [ ] Repository gọi Model.
- [ ] Model có tên domain như `User`.
- [ ] Không có hậu tố trong tên Model.
- [ ] Không có Entity trùng nghĩa nếu code chỉ có một ORM class.
- [ ] Model đủ field database thật.
- [ ] DTO optionality đúng code.
- [ ] Không còn dữ liệu đa chi nhánh.
