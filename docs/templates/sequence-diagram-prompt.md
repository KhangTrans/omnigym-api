# Hiệu chỉnh Rule Sequence V6.1 — OmniGym

Tài liệu này hiệu chỉnh **ba góp ý trong bản research**. Những quy tắc V6 không được đề cập ở đây vẫn giữ nguyên, đặc biệt:

- Giữ cách đánh số cũ của dự án.
- Giữ đầy đủ `Service → Repository → Model → Database`.
- Model dùng tên domain như `User`, không dùng `UserModel`.
- Database và message query không được bỏ.
- Không dùng stereotype `<<...>>`.
- Không tự thêm `JwtAuthGuard`.

## 1. Kết luận đối với góp ý

| Góp ý                      | Kết luận                                                        | Cách áp dụng                                                                                                                                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Model khi dùng Prisma      | **Hợp lý một phần**                                             | Vẫn giữ `User` giữa Repository và Database theo yêu cầu giảng viên, nhưng ghi rõ đây là **lifeline khái niệm đại diện cho Prisma schema model/data-mapping layer**, không khẳng định là một object runtime độc lập hay là yêu cầu bắt buộc của Clean Architecture. |
| Activation trong `alt/opt` | **Hợp lý nhưng câu “return hoặc deactivate” chưa đủ chính xác** | Khi dùng activation thủ công, mỗi nhánh phải có response phù hợp **và** `deactivate` đúng lifeline. Mũi tên return nét đứt không tự đóng activation. Không thêm hàng loạt `activate` ở đầu `else`.                                                                 |
| Boundary phía Next.js      | **Hợp lý có điều kiện**                                         | Participant phải là component thực sự nhận thao tác và gửi request. Không mặc định mọi `page.tsx` là Client Component. Nếu Page là Server Component còn form con là Client Component, dùng tên form/client component thật.                                         |

---

## 2. Quy tắc Model với Prisma

### 2.1. Quyết định của dự án

Vì giảng viên yêu cầu sơ đồ phải có **Repository, Model, Database và query**, OmniGym tiếp tục dùng luồng:

```text
Service → Repository → Model → Database
Database → Model → Repository → Service
```

Ví dụ:

```plantuml
@startuml
participant "AuthService" as Service
participant ":UserRepository" as Repo
participant "User" as Model
database "Database" as DB

Service -> Repo : 8. Find User By ID
activate Repo
Repo -> Model : 8.1. Query User By ID
activate Model
Model -> DB : 8.1.1. Execute SELECT User By ID
activate DB
DB --> Model : 8.1.2. Return User Record / Null
deactivate DB
Model --> Repo : 8.1.3. Return User / Null
deactivate Model
Repo --> Service : 9. Return User / Null
deactivate Repo
@enduml
```

### 2.2. Ý nghĩa chính xác của `User`

Trong dự án dùng Prisma, participant:

```plantuml
participant "User" as Model
```

được hiểu là **Prisma schema model/data-mapping abstraction của domain User**. Nó giúp thể hiện rõ model nào được Repository sử dụng để truy cập dữ liệu theo yêu cầu tài liệu môn học.

Không mô tả `User` là:

- Một Repository thứ hai.
- Một Service chứa business logic.
- Một Active Record instance nếu code không dùng Active Record.
- Một yêu cầu bắt buộc của Clean Architecture.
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

- `:UserRepository` đại diện cho Repository do dự án định nghĩa.
- `User` đại diện cho Prisma model/delegate và lớp ánh xạ dữ liệu của domain User.
- `Database` đại diện cho DBMS thực thi query.

Message phải phản ánh operation thật:

```plantuml
@startuml
participant ":UserRepository" as Repo
participant "User" as Model
database "Database" as DB

Repo -> Model : 10.1. Query User By Phone
activate Model
Model -> DB : 10.1.1. Execute SELECT User By Phone
activate DB
DB --> Model : 10.1.2. Return User Record / Null
deactivate DB
Model --> Repo : 10.1.3. Return User / Null
deactivate Model
@enduml
```

Không cần thêm participant `PrismaService` nếu giảng viên chỉ yêu cầu Repository, Model và Database. Chỉ thêm `PrismaService` khi cần mô tả đúng chi tiết triển khai và được giảng viên yêu cầu; nếu thêm thì không được dùng nó để thay thế hoặc loại bỏ Model.

### 2.4. Tên Model

Dùng tên domain:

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
participant ":UserRepository" as UserRepo
participant "User" as UserData
participant ":MembershipRepository" as MembershipRepo
participant "Membership" as MembershipData
database "Database" as DB
@enduml
```

---

## 3. Quy tắc activation trong alt/opt

### 3.1. Nguyên tắc bắt buộc

Khi dùng `activate`/`deactivate` thủ công:

1. Participant được `activate` khi nhận một lời gọi bắt đầu execution.
2. Participant được `deactivate` sau message cuối mà participant đó gửi trong đường chạy hiện tại.
3. Self-call tạo một activation lồng và phải đóng activation lồng ngay sau self-call.
4. Mỗi nhánh kết thúc sớm phải trả response đầy đủ từ tầng trong ra ngoài.
5. Mỗi nhánh phải đóng những activation còn mở trên chính đường chạy của nhánh đó.
6. Mũi tên `-->` chỉ biểu diễn return; nó **không thay cho** `deactivate` khi rule đang dùng activation thủ công.
7. Không thêm hàng loạt `activate` tại đầu `else`.
8. Không `activate` lại participant đang active.
9. Không dùng `activate/deactivate` độc lập ngay sau `else` trước khi có message nhận/gửi phù hợp.
10. Mọi sơ đồ phải được render-test.

### 3.2. Mẫu nhánh lỗi đúng

```plantuml
@startuml
actor "Customer" as User
participant "ProfilePage" as Boundary
participant "AuthRouter" as Router
participant "AuthMiddleware" as Middleware

User -> Boundary : 1. Click "Save Changes"
activate User
activate Boundary
Boundary -> Router : 2. PUT Request Update Profile
activate Router
Router -> Middleware : 3. Verify Access Token
activate Middleware
Middleware -> Middleware : 4. Evaluate Token
activate Middleware
deactivate Middleware

alt Invalid / Missing Token
    Middleware --> Router : 4.1. Return 401 Unauthorized
    deactivate Middleware
    Router --> Boundary : 4.1.1. Forward Authentication Error
    deactivate Router
    Boundary --> User : 4.1.2. Redirect To Login
    deactivate Boundary
    deactivate User
else Valid Token
    Middleware --> Router : 4.2. Return Authenticated Context
    deactivate Middleware
    Router --> Boundary : 4.2.1. Return Authentication Success
    deactivate Router
    Boundary --> User : 4.2.2. Continue Profile Update
    deactivate Boundary
    deactivate User
end
@enduml
```

Không thêm đoạn sau vào đầu nhánh `else`:

```text
activate Service
activate Controller
activate Router
activate Boundary
activate User
```

### 3.3. Thứ tự đóng activation

Trong một early-return branch, trả về và đóng lần lượt từ tầng trong ra ngoài:

```plantuml
@startuml
participant "AuthService" as Service
participant "AuthController" as Controller
participant "AuthRouter" as Router
participant "ProfilePage" as Boundary
actor "Customer" as User

Service -> Service : 9. Evaluate User Status
activate Service
deactivate Service
alt User Not Found
    Service --> Controller : 9.1. Throw NotFoundException
    deactivate Service
    Controller --> Router : 9.1.1. Return 404 Not Found
    deactivate Controller
    Router --> Boundary : 9.1.2. Forward Error Response
    deactivate Router
    Boundary --> User : 9.1.3. Display Account Error
    deactivate Boundary
    deactivate User
else User Active
    Service --> Controller : 9.2. Return Active User
    deactivate Service
    Controller --> Router : 9.2.1. Return 200 OK
    deactivate Controller
    Router --> Boundary : 9.2.2. Forward Success Response
    deactivate Router
    Boundary --> User : 9.2.3. Display Profile
    deactivate Boundary
    deactivate User
end
@enduml
```

### 3.4. Checklist theo từng nhánh

Trước khi kết thúc mỗi `alt/else`:

- [ ] Service đã gửi response/exception cuối và được deactivate.
- [ ] Controller đã forward response và được deactivate.
- [ ] Router đã forward response và được deactivate.
- [ ] Boundary đã phản hồi Actor và được deactivate.
- [ ] Actor được deactivate nếu interaction đã kết thúc.
- [ ] Không có Repository, Model, Database hoặc external service còn activation mở.
- [ ] Không có participant bị deactivate hai lần trên cùng một nhánh.
- [ ] Không có activation hàng loạt ở đầu nhánh kế tiếp.

---

## 4. Quy tắc Boundary phía Next.js

### 4.1. Không mặc định Page là Client Component

Trong Next.js App Router, `page.tsx` có thể là Server Component. UI có `useState`, `useEffect`, `onClick`, `onSubmit` hoặc browser API phải nằm trong Client Component có `"use client"` tại boundary phù hợp.

Vì vậy, participant phía frontend phải là **thành phần thực sự nhận hành động của Actor và gửi API request**, không phải lúc nào cũng là file Page.

### 4.2. Cách chọn participant

| Code thực tế                                                | Participant nên dùng                                                                           |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `ProfilePage` là Client Component và tự submit API          | `ProfilePage`                                                                                  |
| `ProfilePage` là Server Component, `ProfileForm` submit API | `ProfileForm`                                                                                  |
| Hai route dùng chung `ProfileForm`                          | `ProfileForm`                                                                                  |
| Hai Page riêng, không có component chung                    | Vẽ riêng từng sequence hoặc dùng tên Page đúng use case                                        |
| Một sequence chủ ý khái quát nhiều UI cùng behavior         | Có thể dùng `ProfilePage / StaffAdminProfilePage`, nhưng phải hiểu đây là abstraction tài liệu |

### 4.3. Ưu tiên tên thật trong source code

Ví dụ Page trực tiếp xử lý form:

```plantuml
participant "ProfilePage" as Boundary
```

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

Không gộp hai Page chỉ vì “90% giống nhau” nếu 10% còn lại làm thay đổi interaction quan trọng.

---

## 5. Quy tắc thay thế trong V6

Các câu sau được xem là phiên bản chuẩn để thay thế diễn đạt chưa rõ trong V6:

### Model

> `User` là lifeline khái niệm đại diện cho Prisma schema model/data-mapping abstraction được Repository sử dụng. Việc đặt Model giữa Repository và Database là quy ước bắt buộc của tài liệu môn học; không tuyên bố đây là object runtime riêng hoặc yêu cầu bắt buộc của Clean Architecture.

### Activation

> Trong mọi nhánh `alt/else/opt` kết thúc interaction, phải vẽ response đúng hướng và đóng thủ công tất cả activation còn mở theo thứ tự từ tầng trong ra tầng ngoài. Mũi tên return không tự thay thế `deactivate`. Không tái kích hoạt hàng loạt ở đầu `else`.

### Boundary

> Boundary là component frontend thực sự nhận thao tác người dùng và gửi request. Dùng tên đúng source code (`ProfilePage`, `ProfileForm`, `StaffAdminProfilePage`...). Không mặc định `page.tsx` là Client Component; nếu Page là Server Component và form con là Client Component thì dùng form con làm Boundary.

---

## 6. Kết luận áp dụng

Ba góp ý không nên được chép nguyên văn vào rule:

- **Giữ** ý tưởng làm rõ Model khi dùng Prisma, nhưng sửa cách diễn đạt kỹ thuật.
- **Giữ** cảnh báo activation, nhưng bắt buộc response **và** `deactivate` khi dùng activation thủ công; không dùng quan hệ “hoặc”.
- **Giữ có điều kiện** đề xuất `ProfilePage`; participant cuối cùng phải dựa trên component thật trong source code.

Không thay đổi cách đánh số cũ trong lần hiệu chỉnh này.

## XI. Quy tắc bắt buộc đồng bộ Message trả về với Source Code thực tế

### 1. Nguyên tắc bắt buộc

Mọi message gọi đi và message trả về trong Sequence Diagram BẮT BUỘC phải đối chiếu trực tiếp với source code thực tế. Tuyệt đối không được tự đặt tên message, tự suy diễn dữ liệu trả về, tự thêm status code, hay tự hoàn thiện response chỉ để làm sơ đồ đẹp hoặc đủ luồng.

### 2. Phạm vi bắt buộc phải khớp code

Khi vẽ message giữa các tầng Boundary, Router, Middleware, Controller, Service, Repository, Model và Database, bắt buộc phải đối chiếu đúng các thành phần sau trong code:

- Tên method thực tế hoặc ý nghĩa nghiệp vụ thực tế của method.
- Request DTO thực tế, Query DTO thực tế, Param DTO thực tế nếu có.
- Response DTO thực tế nếu endpoint có trả DTO.
- Entity / Model thực tế được trả về giữa Repository và Service.
- Exception thực tế được throw trong code.
- HTTP status code thực tế được trả về từ controller / framework.
- Nội dung frontend hiển thị thực tế nếu đã có trong code UI, ví dụ toast, modal, inline error, redirect.

### 3. Quy tắc đặt message return

Message return ở sequence KHÔNG được viết chung chung nếu code đã thể hiện rõ kiểu trả về.

- ĐÚNG:
  Controller --> Router : Return 200 OK UpdateProfileResponseDto
  Service --> Controller : Return UpdateProfileResponseDto
  Repo --> Service : Return User Entity
- SAI:
  Controller --> Router : Return Success
  Service --> Controller : Return Data
  Repo --> Service : Return Result

Nếu code chỉ trả raw entity thì ghi đúng entity.
Nếu code map sang DTO thì ghi đúng DTO.
Nếu code không thể hiện rõ tên DTO nhưng có object response rõ ràng, chỉ được mô tả ở mức business-safe, không được tự bịa class name.

### 4. Quy tắc với status code và exception

HTTP status code trong sequence bắt buộc khớp code thực tế hoặc khớp cơ chế mặc định thật sự của framework đang dùng.
Exception ghi trong sequence phải đúng loại exception được throw trong code hoặc đúng outcome thật sự của hệ thống.
Không được tự đổi:

- 400 thành 422
- 401 thành 403
- 404 thành 400
- Conflict thành Bad Request
  nếu source code chưa chứng minh điều đó.

### 5. Quy tắc với frontend display message

Message phía Boundary --> User như:

- Show Success Toast
- Display Error Alert
- Highlight Validation Error
- Redirect to /login
  chỉ được ghi khi hành vi đó thực sự tồn tại trong frontend code, design flow, hoặc đặc tả nghiệp vụ đã được xác nhận.

Nếu chưa xác minh được UI xử lý cụ thể thế nào, phải dùng mô tả trung tính:

- Display Error Response
- Display Validation Feedback
- Update UI With Returned Data

Không được tự bịa các câu như:

- Show "Profile updated successfully"
- Toast "Booking created successfully"
- Show duplicate phone popup
  nếu chưa có bằng chứng từ code hoặc đặc tả đã chốt.

### 6. Quy tắc cho testing và traceability

Sequence Diagram trong dự án OmniGym được xem là tài liệu truy vết trung gian giữa:
Code thực tế -> Functional specification -> Business rule verification -> Test case / Unit test / Integration test.

Vì vậy, mọi request message, response message, exception, status code, DTO và UI outcome trong sequence phải đảm bảo có thể trace ngược về source code. Bất kỳ chi tiết nào không truy vết được đều không được phép đưa vào sơ đồ.

### 7. Quy trình bắt buộc trước khi chốt sequence

Trước khi chốt một sequence diagram, bắt buộc kiểm tra:

1. Endpoint controller trả về kiểu gì.
2. Service trả về entity hay DTO.
3. Repository trả về entity nào.
4. Exception nào thực sự được throw.
5. HTTP status nào thực sự xuất hiện.
6. Frontend đang hiển thị lỗi/thành công bằng cách nào.
7. Có redirect, toast, modal, inline error, refresh state hay không.

Chỉ sau khi xác minh đủ các điểm trên mới được phép viết message return cuối cùng trong sơ đồ.

### 8. Nguyên tắc tối thượng

Sequence Diagram phải phản ánh đúng hệ thống đã code, không phải phiên bản "nên có".
Ưu tiên tính đúng để phục vụ review, đặc tả và testing; không ưu tiên làm sơ đồ mượt hoặc đẹp bằng cách thêm message giả.
