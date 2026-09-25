# Hiệu chỉnh Rule Sequence V6.3 — OmniGym

_(Bản Chuẩn hóa Toàn diện: Khắc phục lỗi luồng, đồng bộ chuẩn xác NestJS Exception Filter & Tối ưu PlantUML)_

Tài liệu này hiệu chỉnh và nâng cấp bộ quy tắc **V6.1**, giải quyết dứt điểm các lỗi logic luồng (nhánh Valid Token), mâu thuẫn giữa quy ước học thuật và source code, lỗi activation PlantUML và sự thiếu nhất quán trong cách đánh số.

Các quy tắc nền tảng của OmniGym vẫn giữ nguyên:

- Giữ cách đánh số phân cấp chuẩn của dự án.
- Giữ đầy đủ chuỗi 4 tầng dữ liệu theo yêu cầu học thuật: `Service → Repository → Model → Database`.
- Model dùng tên domain ngắn gọn (ví dụ `User`, không dùng `UserModel`).
- Database và message query/execute không được bỏ.
- Không dùng stereotype `<<...>>`.
- Không tự thêm `JwtAuthGuard` nếu dự án xử lý Auth ở tầng Middleware/Router.

---

## 1. Kết luận đối với góp ý

| Góp ý                          | Kết luận V6.1                                               | Hiệu chỉnh & Chuẩn hóa V6.2                                                                                                                                                                                                                                                                                                               |
| :----------------------------- | :---------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Model khi dùng Prisma**      | Hợp lý một phần                                             | Vẫn giữ `User` giữa Repository và Database theo yêu cầu giảng viên, nhưng ghi rõ đây là **lifeline khái niệm đại diện cho Prisma schema model delegate & data-mapping layer**. Bổ sung điều khoản dung hòa tại Mục XI để không xung đột với nguyên tắc trace code 100%.                                                                   |
| **Activation trong `alt/opt`** | Hợp lý nhưng câu “return hoặc deactivate” chưa đủ chính xác | **Sửa lỗi logic luồng V6.1**: Nhánh hợp lệ (`Valid Token`) không được ngắt cụt mà phải tiếp tục chuyển quyền điều khiển vào Controller/Service để hoàn tất nghiệp vụ. Nhánh lỗi/kết thúc sớm (_early return_) phải có response phù hợp **và** `deactivate` lần lượt từ tầng trong ra ngoài. Không thêm `activate` hàng loạt ở đầu `else`. |
| **Boundary phía Next.js**      | Hợp lý có điều kiện                                         | Participant phải là component thực sự nhận thao tác và gửi request qua mạng. Tránh chia nhỏ vụn vặt: ưu tiên component gửi request (ví dụ `ProfileForm`), nhưng cho phép dùng tên `Page` đại diện nếu màn hình là một thể thống nhất và việc chia component chỉ mang tính tổ chức file UI.                                                |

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
participant "AuthService" as Service
participant "UserRepository" as Repo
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
Repo --> Service : 8.2. Return User / Null
deactivate Repo
@enduml
```

_(Lưu ý: Message return từ Repo về Service mang số `8.2` để nhất quán phân cấp, không nhảy cóc thành số nguyên `9.` khi chưa kết thúc chu kỳ của request cha)._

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
participant "UserRepository" as Repo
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

### 3.2. Mẫu nhánh kiểm tra Middleware đúng (Đã khắc phục lỗi ngắt cụt flow V6.1)

Trong V6.1, nhánh `Valid Token` trả response về User rồi deactivate sạch sẽ, khiến request bị đứt cụt ngay tại middleware. Trong V6.2, khi Token hợp lệ, Middleware cho phép request đi tiếp vào Controller/Service:

```plantuml
@startuml
actor "Customer" as User
participant "ProfilePage" as Boundary
participant "AuthRouter" as Router
participant "AuthMiddleware" as Middleware
participant "ProfileController" as Controller
participant "ProfileService" as Service

User -> Boundary : 1. Click "Save Changes"
activate User
activate Boundary
Boundary -> Router : 2. PUT /api/v1/profile
activate Router
Router -> Middleware : 3. Intercept & Verify Access Token
activate Middleware
Middleware -> Middleware : 3.1. Validate Token Signature & Expiry
activate Middleware
deactivate Middleware

alt Invalid / Missing Token [Nhánh kết thúc sớm]
    Middleware --> Router : 3.2. Return 401 Unauthorized
    deactivate Middleware
    Router --> Boundary : 3.2.1. Forward 401 Authentication Error
    deactivate Router
    Boundary --> User : 3.2.2. Show Error & Redirect To Login
    deactivate Boundary
    deactivate User

else Valid Token [Nhánh hợp lệ: Luồng tiếp tục thực thi nghiệp vụ]
    Middleware --> Router : 3.3. Pass Guard (Inject Request User Context)
    deactivate Middleware

    Router -> Controller : 4. Update Profile (UpdateProfileDto)
    activate Controller
    Controller -> Service : 5. Process Update Profile
    activate Service

    Service --> Controller : 5.1. Return Updated User DTO
    deactivate Service
    Controller --> Router : 6. Return 200 OK (ProfileResponseDto)
    deactivate Controller
    Router --> Boundary : 7. Forward 200 OK Response
    deactivate Router
    Boundary --> User : 8. Display Success Toast & Update View
    deactivate Boundary
    deactivate User
end
@enduml
```

---

### 3.3. Thứ tự đóng activation & Xử lý Self-call

Mẫu chuẩn thể hiện đầy đủ ngữ cảnh gọi từ Router $
ightarrow$ Controller $
ightarrow$ Service. Tránh lỗi gọi `deactivate` trên các participant chưa được `activate`, và minh họa rõ cơ chế đóng self-call:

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

Service -> Service : 4.1. Evaluate User Status
activate Service
deactivate Service

alt User Not Found [Early Return]
    Service --> Controller : 4.2. Throw NotFoundException (Uncaught)
    deactivate Service
    Controller --> Router : 4.2.1. Propagate to NestJS Filter -> Return 404 Not Found
    deactivate Controller
    Router --> Boundary : 4.2.2. Forward 404 Error Response
    deactivate Router
    Boundary --> User : 4.2.3. Display Account Error Toast
    deactivate Boundary
    deactivate User

else User Active & Success [Success Branch]
    Service --> Controller : 4.3. Return Active User DTO
    deactivate Service
    Controller --> Router : 4.3.1. Return 200 OK (UserResponseDto)
    deactivate Controller
    Router --> Boundary : 4.3.2. Forward Success Response
    deactivate Router
    Boundary --> User : 4.3.3. Render Updated Profile
    deactivate Boundary
    deactivate User
end
@enduml
```

---

### 3.4. Checklist theo từng nhánh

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

---

## 5. Quy tắc Đánh số Message (Hierarchical Numbering)

Để đảm bảo tài liệu chuyên nghiệp và dễ đọc:

1. **Message chính cấp 1 (`1.`, `2.`, `3.`...)**: Dành riêng cho tương tác giữa các ranh giới lớn (User $
ightarrow$ Boundary, Boundary $
ightarrow$ Router, Router $
ightarrow$ Controller).
2. **Message con nội bộ (`x.1`, `x.2`, `x.3`...)**: Dành cho các lời gọi trong cùng một ngữ cảnh request (Controller $
ightarrow$ Service, Service $
ightarrow$ Repo, Repo $
ightarrow$ Model).
3. **Message truy vấn CSDL (`x.y.1`, `x.y.2`...)**: Dành cho lệnh SQL thực thi và dữ liệu trả về giữa Model và Database.
4. **Quy tắc Message Return**:
   - Message return phải mang số thứ tự phân cấp tiếp theo của nhánh xử lý hiện tại (ví dụ: gọi đi là `8.1.1`, DB trả về là `8.1.2`, Model trả về là `8.1.3`, Repo trả về Service là `8.2`).
   - **Tuyệt đối không nhảy cóc**: Một message return không được tự ý nhảy lên số nguyên cấp 1 (như đang `8.1.3` không được nhảy thành `9.` cho return của cùng một hàm).

---

## 6. Quy tắc Xử lý Exception & Đồng bộ HTTP Status Code

1. **Khớp chính xác Exception trong code**:
   - Ghi rõ tên Exception được throw trong Service: `Throw NotFoundException`, `Throw BadRequestException`, `Throw ConflictException`.
   - Tuyệt đối không đổi tên exception chung chung thành `Throw Error`.
2. **Khớp cơ chế NestJS Exception Filter (Không tự bịa try/catch ở Controller)**:
   - Trong NestJS, các method Controller thông thường **không dùng `try/catch`**. Khi Service ném `HttpException`, exception sẽ lan truyền (_bubble up / propagate_) qua Controller và được **NestJS Exception Filter** tự động bắt lấy để chuyển đổi thành HTTP Response (status code + response body).
   - Message trên sơ đồ phải phản ánh đúng cơ chế lan truyền này nhưng **vẫn phải đóng call-stack của cả hai tầng**:
     - `Service --> Controller : 4.2. Throw NotFoundException (Uncaught)`
     - `deactivate Service`
     - `Controller --> Router : 4.2.1. Propagate to NestJS Filter -> Return 404 Not Found`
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
> Riêng đối với tầng `Model` và `Database` tại Mục 2: Do quy ước học thuật của môn học bắt buộc phải thể hiện đủ chuỗi 4 tầng `Service → Repository → Model → Database`, các message `Query...` giữa Repository $
ightarrow$ Model và `Execute SELECT/INSERT...` giữa Model $
ightarrow$ Database được coi là **Đặc tả logic truy vấn dữ liệu (Data Access Logic Specification)** đại diện cho Prisma Query Engine.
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
