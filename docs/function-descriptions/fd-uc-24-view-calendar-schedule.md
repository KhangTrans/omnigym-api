# 3.24 Function: View Calendar Schedule (UC-24)

## 3.24.1 Function Description
- **Primary Actor:** Customer (Hội viên / Khách hàng).
- **Interface:**
  - Giao diện Không gian Khách hàng (`/luyen-tap`): Màn hình Luyện tập và Lịch trình cá nhân dành riêng cho Hội viên, tích hợp Bàn cờ lịch tuần trực quan và danh mục chi tiết bài tập theo giáo án rèn luyện.
- **Data Processing Overview:**
  - Tiếp nhận và xác thực JWT Bearer Token trong `Authorization` header của yêu cầu từ người dùng (`Role.CUSTOMER`), kiểm tra trạng thái hoạt động của tài khoản thông qua `JwtAuthGuard` và `RolesGuard`. Nếu chưa đăng nhập hoặc không có quyền truy cập, hệ thống từ chối yêu cầu và phản hồi mã lỗi 401 Unauthorized hoặc 403 Forbidden (Exception EX-01).
  - Trích xuất định danh khách hàng an toàn từ `sub` trong JWT Token. Kiểm tra sự tồn tại của bản ghi `Customer` trong cơ sở dữ liệu (`prisma.customer.findUnique`). Nếu không tìm thấy, hệ thống phản hồi 404 Not Found (Exception EX-02).
  - Tiếp nhận các tiêu chí truy vấn HTTP (`CustomerTrainingCalendarQueryDto`) gồm: ngày bắt đầu (`startDate`), ngày kết thúc (`endDate`), chế độ xem (`viewMode`: `1week`, `2weeks`, `4weeks`), và mã gói PT cần lọc (`cpkgId`). Nếu không truyền `startDate`, hệ thống tự động xác định Thứ 2 của tuần hiện tại.
  - Thực thi truy vấn cơ sở dữ liệu đồng thời qua Prisma ORM:
    - Lấy danh sách ca tập `workout_sessions` của học viên (`cus_id = customerId`) trong khoảng thời gian xác định, kèm thông tin giáo án (`workout_plans`), chi tiết bài tập theo thứ (`workout_plan_details` -> `exercises`), thông tin HLV phụ trách (`trainers` -> `accounts`), và gói tập PT (`customer_packages` -> `packages`).
    - Lấy danh sách khung giờ rảnh cố định hàng tuần của học viên từ bảng `customer_availabilities`.
    - Lấy danh sách các gói PT đang hoạt động (`status = ACTIVE`) còn số buổi tập (`remaining_sessions > 0`) và chưa quá hạn (`end_date >= now()`).
    - Lấy thông tin giáo án rèn luyện đang hoạt động (`status = ACTIVE`) của học viên.
  - Xử lý nghiệp vụ và đối soát Business Rules:
    - **BR-040 (Session Booking):** Tính toán khoảng cách thời gian giữa thời điểm hiện tại và thời điểm bắt đầu ca tập (`startTime`). Đánh giá cờ `isAdvanceBookingCompliant` (khoảng cách $\ge 12$ tiếng) và hiển thị cảnh báo cho học viên.
    - **BR-042 (Rescheduling Rules):** Đánh giá cờ `canReschedule` (cho phép yêu cầu đổi lịch trước giờ bắt đầu tối thiểu 4 tiếng khi ca tập ở trạng thái `SCHEDULED`).
    - Chuẩn hóa thông tin từng ca tập: Khung giờ, số slot chuẩn (Slot 1 đến Slot 8), danh sách bài tập chuẩn theo thứ trong tuần, số hiệp, reps, mức tạ và thời gian nghỉ.
  - Đóng gói dữ liệu phản hồi mã 200 OK gồm: `customer`, `viewMode`, `startDate`, `endDate`, `ptPackage`, `availablePackages`, `activePlan`, `sessions`, `availabilities`.

---

## 3.24.2 Screen Layout

### Giao diện Lịch trình tập luyện của Khách hàng (`/luyen-tap`)

*Figure 24.1: Màn hình Bàn cờ lịch trình tập luyện dành cho Khách hàng (Customer Calendar Schedule Page)*

Giao diện được thiết kế theo phong cách Dark Mode hiện đại, tinh tế, tối ưu hóa trải nghiệm xem thời khóa biểu trên cả màn hình lớn và thiết bị di động:

1. **Thanh tiêu đề & Bộ chuyển đổi chế độ xem (Top Bar & Tab Switcher):**
   - *Tiêu đề trang:* "Lịch trình tập luyện" kèm huy hiệu tên giáo án đang áp dụng (ví dụ: "Tăng cơ giảm mỡ 12 tuần").
   - *Dòng mô tả:* Tóm tắt công năng theo dõi buổi tập cùng Huấn luyện viên và bài tập cá nhân hóa.
   - *Bộ chuyển đổi Tab:* 3 nút bấm phân lập rõ ràng:
     - `[ 📅 Bàn cờ lịch trình ]`: Hiển thị dạng lưới thời khóa biểu theo tuần trực quan (UC-24).
     - `[ 🏋️ Chi tiết ca tập ]`: Hiển thị danh sách từng ca tập và cấu trúc bài tập chi tiết (sets, reps, weight, video thị phạm).
     - `[ 📚 Thư viện bài tập ]`: Tab tra cứu kho bài tập chuẩn toàn hệ thống với bộ lọc nhóm cơ, dụng cụ, độ khó và video thị phạm kỹ thuật.

2. **Thẻ thống kê tiến độ & Chỉ số học viên (KPI Summary Cards):**
   - 4 thẻ card bố trí ngang ở đầu trang:
     - *Thẻ 1 (Buổi đã hoàn thành):* Số lượng buổi tập học viên đã tập xong và được xác nhận hoàn thành kèm icon tick xanh.
     - *Thẻ 2 (Buổi sắp diễn ra):* Số lượng ca tập sắp tới trong lịch đã lên hẹn cùng Huấn luyện viên.
     - *Thẻ 3 (Gói PT & Buổi còn lại):* Tên gói tập PT đang sử dụng và số buổi khả dụng còn lại trong hợp đồng (ví dụ: "Còn 18/24 buổi").
     - *Thẻ 4 (Huấn luyện viên phụ trách):* Họ tên Huấn luyện viên đồng hành, kèm avatar và ghi chú cá nhân hóa.

3. **Thanh điều hướng thời gian (Calendar Navigation Bar):**
   - *Cụm nút điều hướng:* Nút mũi tên lùi tuần ("Trước"), nút "Hôm nay", và nút mũi tên tiến tuần ("Sau").
   - *Khoảng ngày hiện tại:* Hiển thị định dạng ngày rõ ràng (ví dụ: `21/10/2026 – 03/11/2026`).
   - *Bộ chọn chế độ hiển thị:* 3 tùy chọn: `1 Tuần` | `2 Tuần` | `4 Tuần`.

4. **Banner chính sách quy tắc đặt lịch (BR-040 Notice Banner):**
   - Dải banner màu xanh lục êm mắt hiển thị rõ quy tắc: *"Quy định đặt lịch hẹn: Học viên đặt lịch hoặc yêu cầu đổi buổi tập với Huấn luyện viên trước thời điểm bắt đầu tối thiểu 12 tiếng."*

5. **Lưới Bàn cờ Lịch trình (Weekly Calendar Grid):**
   - *Cột ngày:* 7 cột tương ứng từ Thứ 2 đến Chủ nhật, có đánh dấu nổi bật cột ngày "Hôm nay".
   - *Thẻ ca tập (Session Card):* Thiết kế 4 tầng thông tin trực quan:
     - Khung giờ tập: Giờ bắt đầu – Giờ kết thúc và số slot chuẩn (ví dụ: `07:00 – 08:30 · S1`).
     - Badge trạng thái: `Sắp diễn ra` (xanh lục), `Hoàn thành` (xanh dương), `Đã dời` (vàng hổ phách), `Đã hủy` (xám).
     - Tên tiêu điểm buổi tập / Giáo án: In đậm nổi bật, đổi màu khi hover.
     - Huấn luyện viên phụ trách: Avatar và họ tên PT.
     - Số lượng bài tập: Icon tạ đơn kèm số bài tập của buổi.
     - Bấm vào thẻ ca tập: Mở Modal chi tiết xem bài tập và lời dặn của HLV.
   - *Ô khung giờ rảnh:* Ngày không có ca tập nhưng có khung giờ rảnh đã đăng ký sẽ hiển thị nhãn rảnh (ví dụ: `Khung giờ rảnh: 17:30 - 19:00`).

6. **Cửa sổ Modal Chi tiết Ca tập (Session Detail Modal):**
   - Hiển thị đầy đủ thông tin buổi tập khi người dùng bấm vào một ca trên lịch: Ngày tập, khung giờ, HLV, gói tập, lời dặn của HLV, danh sách từng bài tập kèm nút "Xem video kỹ thuật".

7. **Cửa sổ Modal Kỹ thuật bài tập (Exercise Guide Modal):**
   - Tích hợp video thị phạm chất lượng cao từ CDN, nhịp thở đúng, cơ bắp tác động, mức tạ đề xuất và các lỗi sai cần tránh khi tập luyện.

---

## 3.24.3 Function Details

### 1. Dữ liệu đầu vào (Input Parameters)
- Header: `Authorization: Bearer <omnigym_token>` (Bắt buộc).
- Query Parameters (`CustomerTrainingCalendarQueryDto`):
  - `startDate`: string (Tùy chọn, định dạng `YYYY-MM-DD`, ngày bắt đầu xem lịch).
  - `endDate`: string (Tùy chọn, định dạng `YYYY-MM-DD`, ngày kết thúc xem lịch).
  - `viewMode`: enum `1week` | `2weeks` | `4weeks` (Mặc định `2weeks`).
  - `cpkgId`: string (Tùy chọn, UUID gói PT cụ thể cần lọc).

### 2. Ràng buộc & Kiểm tra hợp lệ (Validation Rules)
- Token JWT phải hợp lệ, chưa hết hạn, và chứa vai trò `Role.CUSTOMER`.
- Tài khoản phải liên kết với một hồ sơ hội viên `Customer` còn hoạt động trong hệ thống.
- Định dạng ngày `startDate` và `endDate` phải tuân thủ chuẩn ISO `YYYY-MM-DD`.
- Kiểm tra quy tắc nghiệp vụ **`BR-040`**: Đối soát khoảng cách giữa thời điểm hiện tại và thời điểm bắt đầu ca tập để gán cờ `isAdvanceBookingCompliant`.

### 3. Dữ liệu đầu ra (Output Response - 200 OK)
```json
{
  "statusCode": 200,
  "message": "Truy xuất dữ liệu lịch tập học viên thành công.",
  "data": {
    "customer": {
      "id": "e9b25c34-7d23-4921-9e12-32a76db20112",
      "fullName": "Đào Văn Hà Phương",
      "customerCode": "CUS-2026-0042",
      "avatarUrl": "https://res.cloudinary.com/omnigym/avatar.jpg"
    },
    "viewMode": "2weeks",
    "startDate": "2026-10-19",
    "endDate": "2026-11-01",
    "ptPackage": {
      "cpkgId": "1c6ee3df-0f95-4383-bee6-63d9bcd24a61",
      "packageName": "Gói PT Cao Cấp 24 Buổi",
      "trainerTier": "SENIOR",
      "trainerName": "Lê Minh Quân",
      "totalSessions": 24,
      "remainingSessions": 18,
      "startDate": "2026-10-01",
      "endDate": "2026-12-31"
    },
    "activePlan": {
      "id": "7fa41890-5b12-4e31-8933-c2140bb98124",
      "name": "Giáo án Tăng Cơ & Giảm Mỡ 12 Tuần",
      "goal": "Tăng cơ bắp và giảm mỡ thừa",
      "durationWeeks": 12,
      "totalDaysPerWeek": 3
    },
    "sessions": [
      {
        "id": "a1839db0-1284-4821-bc34-11849a902341",
        "planName": "Lower Body Focus (Đùi & Mông)",
        "packageName": "Gói PT Cao Cấp 24 Buổi",
        "date": "2026-10-23",
        "dayOfWeek": 6,
        "dayLabel": "Thứ 6",
        "slotNumber": 6,
        "startTime": "16:00",
        "endTime": "17:30",
        "status": "SCHEDULED",
        "sessionNotes": "Khởi động kỹ khớp gối và cơ khép trước khi tập squat.",
        "trainer": {
          "id": "trn-83214",
          "fullName": "Lê Minh Quân",
          "avatarUrl": "https://res.cloudinary.com/omnigym/trainer.jpg",
          "phone": "0912345678"
        },
        "trainerName": "Lê Minh Quân",
        "exercisesCount": 4,
        "exercises": [
          {
            "id": "ex-01",
            "name": "Barbell Back Squat",
            "muscleGroup": "Đùi trước",
            "sets": 4,
            "reps": "8-10",
            "weightKg": 80,
            "restSeconds": 90,
            "videoUrl": "https://res.cloudinary.com/omnigym/squat.mp4"
          }
        ],
        "isAdvanceBookingCompliant": true,
        "canReschedule": true,
        "hoursUntilStart": 24.5
      }
    ],
    "availabilities": [
      {
        "id": "cavail-01",
        "dayOfWeek": 2,
        "dayLabel": "Thứ 2",
        "startTime": "17:30",
        "endTime": "19:00",
        "note": "Khung giờ sau giờ làm việc"
      }
    ]
  }
}
```
