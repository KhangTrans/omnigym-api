# Hiệu chỉnh Rule Sequence V6.5 — OmniGym

_(Bản Chuẩn hóa Toàn diện: Bỏ Router trong NestJS, Thêm dấu ":" cho Repository Object, Đồng bộ DTO Lifecycle & Chuẩn hóa Activation)_

Tài liệu này hiệu chỉnh và nâng cấp bộ quy tắc **V6.3**, giải quyết dứt điểm các lỗi logic luồng, mâu thuẫn giữa quy ước học thuật và source code, lỗi activation PlantUML và tích hợp trọn vẹn 5 nhóm nhận xét từ **Mentor**:
1. **DTO Lifecycle**: Khởi tạo object trước rồi mới thực hiện validate (`new XDto(data)` -> `validate()`).
2. **Database Return Result**: CSDL chỉ trả về kết quả query thô (`Return Result`), không tự suy diễn logic `Record / Null`.
3. **Loại bỏ truy vấn tồn tại thừa thãi (Pre-conditions)**: Trên màn hình Update/Delete, dữ liệu/ID đã có sẵn từ thao tác View, không gọi `findFirst` và không vẽ nhánh lỗi 404 Not Found.
4. **Ưu tiên luồng chính (Happy Path)**: Luồng nghiệp vụ chính chạy trực tiếp, ưu tiên cao nhất, không bị lồng hoặc đẩy xuống sau nhánh lỗi.
5. **Client Validation**: Bổ sung khối `opt Client Validation Failed` ngay sau bước kiểm tra input phía Boundary.

Các quy tắc nền tảng của OmniGym:

- Giữ cách đánh số phân cấp chuẩn của dự án.
- **Chuẩn hóa kiến trúc 3 tầng dữ liệu thực tế 1:1 với Backend OmniGym**: `Service → Repository → Database` (**TUYỆT ĐỐI KHÔNG DÙNG Model**). Do dự án dùng NestJS + Prisma ORM, không tồn tại runtime class Model. Repository trực tiếp thực thi truy vấn tới Database.
- Database và message query/execute không được bỏ.
- Database chỉ trả về kết quả truy vấn thô (`Return Result`), ứng dụng kiểm tra đánh giá dữ liệu.
- Không dùng stereotype `<<...>>`.
- Không tự thêm `JwtAuthGuard` nếu dự án xử lý Auth ở tầng Middleware/Router.


### 0. Nâng cấp chuẩn hóa kiến trúc V6.5 (NestJS Controller Direct Dispatch & Object Lifeline)
1. **BỎ HOÀN TOÀN LIFELINE ROUTER**: Trong NestJS, `@Controller()` chính là router tiếp nhận HTTP request trực tiếp từ Client (Boundary). Không tồn tại tầng/file Router riêng biệt trong mã nguồn. Client gửi request thẳng tới Controller: `Boundary -> Controller : POST/GET/PUT/DELETE /api/...`.
2. **KÝ HIỆU OBJECT CHO REPOSITORY (`:RepositoryName`)**: Vì Repository đóng vai trò là một thể hiện (Instance/Object) cụ thể trong UML Sequence, tên của Repository lifeline bắt buộc có dấu hai chấm ở trước, ví dụ: `participant ":PackageRepository" as Repo`, `participant ":AccountRepository" as Repo`.
3. **DTO LIFECYCLE & ACTIVATION CHUẨN**:
   - Controller khởi tạo DTO: `Controller -> DTO : new XDto(data)` (`activate DTO`).
   - DTO tự validate: `DTO -> DTO : validate()` (`activate DTO` rồi `deactivate DTO`).
   - Nhánh lỗi `opt Invalid DTO`: DTO trả lỗi, Controller trả `400 Bad Request`, Boundary hiển thị lỗi.
   - Nhánh hợp lệ: `DTO --> Controller : Return Validated DTO` (`deactivate DTO`), sau đó Controller gọi thẳng sang Service.

---

## 1. Kết luận đối với góp ý của Giảng viên & Mentor

| Góp ý | Kết luận cũ | Hiệu chỉnh & Chuẩn hóa V6.4 (Mentor Review) |
| :--- | :--- | :--- |
| **Model khi dùng Prisma** | Cố thêm Model giữa Repo và DB | **LOẠI BỎ HOÀN TOÀN MODEL**: Mentor xác nhận trong source code backend OmniGym không hề có class runtime Model độc lập. Toàn bộ sequence diagram chuẩn hóa chỉ dùng chuỗi `Service → Repository → Database` để đảm bảo tính Traceability 1:1 với kiến trúc thật. |
| **Activation trong `alt/opt`** | Hợp lý nhưng câu “return hoặc deactivate” chưa đủ chính xác | **Sửa lỗi logic luồng**: Nhánh hợp lệ không được ngắt cụt mà phải tiếp tục chuyển quyền điều khiển vào Controller/Service để hoàn tất nghiệp vụ. Nhánh lỗi/kết thúc sớm (_early return_) phải có response phù hợp **và** `deactivate` lần lượt từ tầng trong ra ngoài. Không thêm `activate` hàng loạt ở đầu `else`. |
| **Boundary phía Next.js** | Hợp lý có điều kiện | Participant phải là component thực sự nhận thao tác và gửi request qua mạng. Tránh chia nhỏ vụn vặt: ưu tiên component gửi request (ví dụ `ProfileForm`), nhưng cho phép dùng tên `Page` đại diện nếu màn hình là một thể thống nhất. |
| **Khởi tạo và kiểm tra DTO (Validation Gatekeeper)** | Dùng `alt/else` chẻ đôi cả sơ đồ, sinh bước thừa `Return Validated DTO` | **Dùng khối `opt [Invalid DTO]`**: Router gọi DTO validate (`2.1. validate(data)`). Nếu sai, DTO trả lỗi, Router trả `400 Bad Request` và dừng sớm (`early return`). Khi hợp lệ, Router gọi thẳng Controller, tuyệt đối **không sinh bước phản hồi thừa `Return Validated DTO`** và không bọc `alt/else` bao trùm cả sơ đồ. |
| **Phản hồi từ CSDL** | CSDL trả `Record / Null` là sai vai trò | **Database chỉ trả `Result`**: DBMS chỉ thực thi câu lệnh SQL và trả về kết quả truy vấn thô (`Execute Query` $\rightarrow$ `Return Result`). Việc kiểm tra rỗng/tồn tại (`null / not null`) thuộc về tầng Service/Repository của ứng dụng. |
| **Quy tắc ngoại lệ Try-Catch từ CSDL** | Nhầm lẫn giữa DTO và Exception Database | **Mở khối `alt` sau khi nhận kết quả từ CSDL**: DTO chỉ bắt lỗi cú pháp (400). Còn lỗi nghiệp vụ (không tìm thấy bản ghi, trùng lặp Unique) bắt buộc phải qua câu lệnh CSDL mới phát hiện được. Sau khi Repo/DB trả kết quả về Service, đó mới là nơi mở khối `alt [Try: Success]` và `[Catch: Error]` (ném Exception 404/409/500). |
| **Ưu tiên luồng chính (Happy Path)** | Bị đẩy xuống sau các nhánh lỗi | **Luồng chính chạy trực tiếp**: Thao tác cập nhật/xử lý chính là luồng nghiệp vụ cốt lõi (ưu tiên cao nhất), chạy trực tiếp thông suốt từ Service $\rightarrow$ Repo $\rightarrow$ DB và trả về `200 OK`. |
| **Client Validation** | Thiếu khối phản hồi lỗi giao diện | **Bổ sung khối `opt Client Validation Failed`**: Ngay sau bước `1.1. Validate input fields`, nếu dữ liệu không hợp lệ ở Client, Boundary phản hồi ngay `1.2. Show validation error message` trước khi gửi request mạng. |

---

## 2. Quy tắc Tầng Dữ liệu: Repository và Database (Không sử dụng Model)

### 2.1. Quyết định chuẩn hóa của dự án theo nhận xét Mentor

**BỎ HOÀN TOÀN LIFELINE MODEL**: Trong kiến trúc NestJS + Prisma ORM của dự án OmniGym, không tồn tại runtime class/entity `Model` riêng biệt. Prisma Client được inject trực tiếp vào Repository thông qua `PrismaService`. Repository chính là thành phần trực tiếp thực thi câu lệnh SQL/Prisma xuống Database.

Do đó, chuỗi tương tác dữ liệu chuẩn hóa toàn diện là:

```text
[Chiều gọi đi] : Service → Repository → Database
[Chiều trả về] : Database → Repository → Service
```

Ví dụ mẫu chuẩn:

```plantuml
@startuml
participant "PackagesService" as Service
participant ":PackageRepository" as Repo
database "PostgreSQL Database" as DB

Service -> Repo : 8. findByName(trimmedName)
activate Repo
Repo -> DB : 9. Execute SELECT Query
activate DB
DB --> Repo : 10. Return Result
deactivate DB
Repo --> Service : 11. Return Matching Package / Null
deactivate Repo
@enduml
```

### 2.2. Lý do loại bỏ `Model`
1. **Khớp 1:1 với Source Code (Traceability)**: Trong toàn bộ code backend OmniGym, không có class nào tên là `Package`, `User`, `GymInformation` đóng vai trò runtime data-access object ở giữa Repository và PrismaService.
2. **Loại bỏ trung gian vô nghĩa**: Trước đây một số sơ đồ thêm lifeline `Model` chỉ để đối phó lý thuyết học thuật, nhưng trên thực tế `Repo -> Model -> DB` khiến sơ đồ cồng kềnh, sinh thêm message ảo (`Query Package By Name`) không hề tồn tại trong code.
3. **Tuân thủ nghiêm ngặt nhận xét của Mentor**: Mentor đã chỉ rõ kiến trúc thực tế không có Model. Sơ đồ cần phản ánh chân thực kiến trúc 3 tầng chuẩn của NestJS (`Controller → Service → Repository → Database`).

### 2.3. Quy tắc đặt tên và message ở tầng dữ liệu
- Repository dùng tên: `:GymInfoRepository`, `:AccountRepository`, `:FacilityRepository`,...
- Database đặt tên rõ ràng: `PostgreSQL Database` (hoặc `Database`).
- Message giữa Repo và DB:
  - Gọi đi: `Execute SELECT Query`, `Execute INSERT Query`, `Execute UPDATE Query`, `Execute DELETE Query` (hoặc mô tả ngắn gọn thao tác SQL).
  - Trả về: `Return Result` (Database chỉ trả query result thô).
- Message giữa Repo và Service:
  - Trả về đối tượng/bản ghi sau khi Repo xử lý: `Return Matching Record / Null`, `Return Created Record`, `Return Updated Record`, `Return Result`.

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

### 3.3. Quy tắc Lifeline DTO và Khung Rẽ Nhánh (Chuẩn hóa toàn diện theo Giảng viên & Mentor)

#### 1. Nguyên tắc với DTO (Validation Gatekeeper):
- DTO đóng vai trò là cổng soát vé đầu vào (Gatekeeper).
- Router nhận request -> gọi DTO: `validate(formData)`.
- **Luôn dùng khối `opt [Invalid DTO]`**:
  - Nếu dữ liệu sai định dạng: DTO trả `Return Validation Errors` -> Router trả `400 Bad Request` -> Boundary hiển thị lỗi và kết thúc sớm (`early return`).
  - Khi dữ liệu hợp lệ: Router truyền trực tiếp `dto` vào Controller ở bước tiếp theo (`3. methodName(dto, ...)`).
  - **Tuyệt đối KHÔNG dùng `alt/else` bao trùm từ DTO đến hết sơ đồ**, và **KHÔNG tạo bước thừa `Return Validated DTO`** quay ngược về Router.

#### 2. Nguyên tắc phân loại Try-Catch (Khối `alt`) theo 3 nhóm nghiệp vụ:
- **Nhóm 1: Thao tác Cập nhật / Xóa / Duyệt (`UPDATE / DELETE / APPROVE`):**
  - Luôn có câu lệnh truy vấn/thực thi tới Database.
  - Sau khi Database trả kết quả về Service, **mở khối `alt`**:
    - `[Thành công / Success]`: Trả về DTO kết quả -> Controller/Router trả `200 OK` -> UI Toast thành công.
    - `[Xảy ra lỗi / Catch (Not Found / DB Error)]`: Service ném Exception -> Router trả mã lỗi 404/500 -> UI Alert lỗi.
- **Nhóm 2: Thao tác Tạo mới (`CREATE` có kiểm tra Unique - Nguyên tắc Happy Path First):**
  - Service gọi Repo/DB kiểm tra trùng lặp (Email, Mã, SĐT...).
  - **Nguyên tắc Ưu tiên Luồng Chính (Happy Path First)**: Trong thực tế, đa phần người dùng/HLV đăng ký mới đều hợp lệ và rất hiếm khi trùng lặp. Việc đưa nhánh lỗi `[Conflict]` lên đầu là phi logic về mặt trải nghiệm và đọc hiểu sơ đồ. Do đó:
    - **Nửa trên của `alt` (Ưu tiên số 1 - Happy Path)**: Phải là `[Hợp lệ / Chưa tồn tại (Eligible)]` -> Đi thẳng vào luồng chính: Hash password -> Upload ảnh -> Transaction INSERT Database -> Gửi mail -> Trả về `201 Created` và hiển thị Success Modal.
    - **Nửa dưới `else` (Ngoại lệ ít xảy ra - Alternative Flow)**: Mới là `[Đã tồn tại (Email or Phone Conflict)]` -> Ném `ConflictException (409)` -> Hiển thị cảnh báo lỗi.
- **Nhóm 3: Thao tác Xem danh sách (`GET List`):**
  - Service gọi Repo/DB `SELECT Query` -> Database trả về danh sách (dù rỗng `[]` vẫn hợp lệ).
  - Luồng đi thẳng tắp từ trên xuống dưới, **không mở khối `alt` lỗi** để tránh làm rác sơ đồ.

---

### 3.2. Mẫu chuẩn theo UC-53.3 / UC-53.4 (Khắc phục hoàn toàn lỗi lifeline và đứt cụt flow)

Dưới đây là mẫu chuẩn thực tế được trích xuất từ `UC-53.4: Update Membership Package` và `UC-53.3: Create Membership Package`, minh họa đầy đủ:
- Bỏ qua các bước xác thực JWT/Role vì đó là **Pre-conditions** của Use Case.
- Giữ vững lifeline của `Boundary` và `User` không bị đóng sớm trong suốt quá trình.
- Áp dụng cấu trúc 3 tầng chuẩn: `Service → Repository → Database` (không sử dụng `Model`).
- **ValidationPipe**: Thực thi dưới dạng Self-call trên `Router` (`4. Execute ValidationPipe (...)`), xử lý lỗi bằng `opt [Invalid DTO]` (`4.1. Return 400 Bad Request`, `4.1.1. Highlight Errors & Display Alert`). Không tạo participant riêng cho ValidationPipe để giữ sơ đồ gọn gàng, thoáng mắt.
- **Đánh số phân cấp chuẩn xác**:
  - Các bước luồng chính: `1.`, `2.`, `3.`, `4.`, `5.`, `6.`, `7.`, `8.`, `9.`, `10.`, `11.`...
  - Nhánh `alt` / `opt` tại bước `X`:
    - Nhánh lỗi: `X.1`, `X.1.1`, `X.1.2`, `X.1.3`...
    - Nhánh thành công: `X.2`, `X.2.1`, `X.2.2`, `X.2.3`... và `X.3`, `X.3.1`, `X.3.2`...

```plantuml
@startuml
title UC-53.3: Create Membership Package

actor "Admin" as User
participant "CreateMembershipPackageModal" as Boundary
participant "PackagesController" as Controller
participant "PackagesService" as Service
participant "PackageRepository" as Repo
database "PostgreSQL Database" as DB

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
Repo -> DB : 8. Execute SELECT Query
activate DB
DB --> Repo : 9. Return Result
deactivate DB
Repo --> Service : 10. Return Existing Package / Null
deactivate Repo

Service -> Service : 11. Check Package Name Uniqueness
activate Service
deactivate Service

alt [Duplicate Package Name]
    Service --> Controller : 11.1. Throw BadRequestException ("Package name already exists")
    Controller --> Router : 11.1.1. Return 400 Bad Request
    Router --> Boundary : 11.1.2. Forward 400 Error Response
    Boundary --> User : 11.1.3. Display Duplicate Name Error Toast

else [Package Name Unique]
    Service -> Repo : 11.2. create(newPackageData)
    activate Repo
    Repo -> DB : 11.2.1. Execute INSERT Query
    activate DB
    DB --> Repo : 11.2.2. Return Result
    deactivate DB
    Repo --> Service : 11.2.3. Return New Package Entity
    deactivate Repo

    Service -> Service : 11.2.4. Logger.log
    activate Service
    deactivate Service

    Service --> Controller : 11.2.5. Return Package Response
    deactivate Service
    Controller --> Router : 11.2.6. Return 201 Created
    deactivate Controller
    Router --> Boundary : 11.2.7. Forward 201 Created Response
    deactivate Router
    Boundary --> User : 11.2.8. Display Success Toast & Render New Package In Table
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

Router -> DTO : 3. new UpdateGymInfoDto(data)
activate DTO
DTO -> DTO : 4. validate()
activate DTO
deactivate DTO

opt Invalid DTO
    DTO --> Router : 4.1. Return Validation Errors
    Router --> Boundary : 4.2. Return 400 Bad Request
    Boundary --> Admin : 4.3. Display Input Validation Errors
end

DTO --> Router : 5. Return Validated DTO
deactivate DTO

Router -> Controller : 6. updateGymInfo(UpdateGymInfoDto, userId, ip)
activate Controller

Controller -> Service : 7. updateGymInfo(UpdateGymInfoDto, userId, ip)
activate Service

Service -> Repo : 8. updateGymInfo(id, data)
activate Repo
Repo -> DB : 9. Execute UPDATE Query
activate DB
DB --> Repo : 10. Return Result
deactivate DB
Repo --> Service : 11. Return Updated Record
deactivate Repo

Service --> Controller : 12. Return GymInfoActionResponseDto
deactivate Service
Controller --> Router : 13. Return 200 OK
deactivate Controller
Router --> Boundary : 14. Forward JSON Payload
deactivate Router

Boundary --> Admin : 15. Display Success Toast
deactivate Boundary
deactivate Admin
@enduml
```

---

### 3.5. Checklist theo từng nhánh

Trước khi kết thúc mỗi `alt/else`:

- [ ] Nếu là nhánh kết thúc sớm (_Early Return_): Service, Controller, Router, Boundary và Actor phải được deactivate lần lượt từ trong ra ngoài.
- [ ] Nếu là nhánh hợp lệ (_Happy Path_): Luồng xử lý phải được chuyển tiếp qua Controller/Service/Repo và chỉ deactivate khi tương tác hoàn tất.
- [ ] Không có Repository, Database hoặc external service còn activation mở lơ lửng.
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

Để đảm bảo tài liệu chuyên nghiệp, chuẩn xác, dễ đọc và nhất quán tuyệt đối giữa các sơ đồ:

1. **Các bước luồng chính tuần tự**:
   - Các tương tác ngoài frame hoặc chuyển tiếp tuần tự được đánh số nguyên tăng dần liên tục:
     - `1. Submit Form...`
     - `2. Validate Form Data (Client)`
     - `3. HTTP Request (POST/PUT/GET...)`
     - `4. Execute ValidationPipe (Self-call trên Router)`
     - `5. Dispatch Controller Method`
     - `6. Dispatch Service Method`
     - `7. Repo Method` $\rightarrow$ `8. DB Execute Query` $\rightarrow$ `9. DB Return Result` $\rightarrow$ `10. Repo Return Entity / Record`
     - `11. Service Evaluation / Business Check`

2. **Quy tắc phân cấp khi rẽ nhánh (`alt / opt / else`)**:
   - Khi tại bước thứ `X` bắt đầu có rẽ nhánh (ví dụ sau bước `4. Execute ValidationPipe` hoặc bước `11. Check Existence / Uniqueness`):
     - **Nhánh kiểm tra lỗi (Early Return / Exception Branch)**:
       - Bước phản hồi / ném lỗi đầu tiên mang số phân nhánh: **`X.1.`** (ví dụ: `4.1. Return 400 Bad Request` hoặc `11.1. Throw NotFoundException`).
       - Các bước lan truyền lỗi ngược ra ngoài tiếp theo: **`X.1.1.`**, **`X.1.2.`**, **`X.1.3.`**... (ví dụ: `11.1.1. Return 404 Not Found` -> `11.1.2. Forward 404 Error Response` -> `11.1.3. Display Alert`).
     - **Nhánh luồng tiếp tục thành công (Happy Path)**:
       - Nhánh xử lý tiếp theo mang số: **`X.2.`** (ví dụ: `11.2. findFirst(...)` khi check trùng tên, hoặc `11.2. update(...)` khi lưu DB).
       - Mọi tương tác con bên trong nhánh thành công này đánh số phân cấp tuần tự:
         - `X.2.1. Execute Query` $\rightarrow$ `X.2.2. Return Result` $\rightarrow$ `X.2.3. Return Entity / Record` $\rightarrow$ `X.2.4. Check...`
         - Nếu có nhánh lỗi bên trong khối lồng: `X.2.4.1. Throw Exception` $\rightarrow$ `X.2.4.1.1. Return 400` $\rightarrow$ `X.2.4.1.2. Forward 400` $\rightarrow$ `X.2.4.1.3. Display Toast`.
       - Nhánh ghi dữ liệu DB tiếp theo mang số: **`X.3.`** (ví dụ: `11.3. update(...)` hoặc `11.2. create(...)`):
         - `X.3.1. Execute INSERT/UPDATE Query` $\rightarrow$ `X.3.2. Return Result` $\rightarrow$ `X.3.3. Return Entity` $\rightarrow$ `X.3.4. Logger.log` $\rightarrow$ `X.3.5. Return Response` $\rightarrow$ `X.3.6. Return 200 OK / 201 Created` $\rightarrow$ `X.3.7. Forward Response` $\rightarrow$ `X.3.8. Display Toast & Update UI`.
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

## 7. Quy tắc chuẩn hóa trong V6.4

Các câu sau được xem là phiên bản chuẩn để thay thế diễn đạt chưa rõ trong các phiên bản trước:

### Tầng Dữ liệu (Loại bỏ Model)

> Tuyệt đối không dùng participant `Model`. Do hệ thống dùng NestJS + Prisma ORM không có entity runtime class riêng, tương tác dữ liệu chạy trực tiếp giữa Repository và Database (`Repository → Database`).

### Activation

> Trong mọi nhánh `alt/else/opt` kết thúc interaction, phải vẽ response đúng hướng và đóng thủ công tất cả activation còn mở theo thứ tự từ tầng trong ra tầng ngoài. Nhánh hợp lệ phải tiếp tục luồng xử lý đến khi hoàn tất. Mũi tên return không tự thay thế `deactivate`. Không tái kích hoạt hàng loạt ở đầu `else`.

### Boundary

> Boundary là component frontend thực sự nhận thao tác người dùng và gửi request qua mạng. Dùng tên đúng source code (`ProfilePage`, `ProfileForm`...). Không mặc định `page.tsx` là Client Component; nếu Page là Server Component và form con là Client Component thì dùng form con làm Boundary.

---

## 8. Kết luận áp dụng

Các điểm hiệu chỉnh trong V6.4:

- **Bỏ hoàn toàn Model**: Phản ánh chính xác 100% kiến trúc NestJS + Prisma ORM (`Controller → Service → Repository → Database`), xóa bỏ mọi lifeline ảo và message ảo.
- **Sửa dứt điểm lỗi logic luồng**: Nhánh hợp lệ chạy thông suốt vào lõi hệ thống; nhánh lỗi đóng sạch activation.
- **Chuẩn hóa đánh số**: Áp dụng quy chuẩn số phân cấp thống nhất, xóa bỏ tình trạng đánh số nhảy cóc.
- **Dung hòa Boundary Next.js**: Vừa chính xác về Network Boundary, vừa tránh phân mảnh vụn vặt gây khó khăn cho việc bảo trì tài liệu.

---

## XI. Quy tắc bắt buộc đồng bộ Message trả về với Source Code thực tế (Traceability)

### 1. Nguyên tắc bắt buộc

Mọi message gọi đi và message trả về trong Sequence Diagram BẮT BUỘC phải đối chiếu trực tiếp với source code thực tế của dự án OmniGym. Tuyệt đối không được tự đặt tên message, tự suy diễn dữ liệu trả về, tự thêm status code, hay tự hoàn thiện response chỉ để làm sơ đồ đẹp hoặc đủ luồng.

### 2. Chuẩn hóa Tầng Data Access (Repository → Database)

> Toàn bộ tương tác dữ liệu chạy trực tiếp giữa Repository và Database (`PostgreSQL Database`). Không vẽ Model trung gian.
> Repository trực tiếp gọi truy vấn SQL (`Execute SELECT / INSERT / UPDATE / DELETE Query`), Database trả về `Return Result`, và Repository trả về Entity/Record cho Service.
> TẤT CẢ các message và phân tầng (Boundary, Router, Middleware, Controller, Service, Repository, DTO, Entity, Exception, Status Code) BẮT BUỘC phải đối chiếu 1:1 với source code thực tế.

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
