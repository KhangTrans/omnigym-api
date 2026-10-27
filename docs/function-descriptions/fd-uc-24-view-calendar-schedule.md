# 3.24 Function: View Calendar Schedule (UC-24)

## 3.24.1 Function Description
- **Primary Actor:** Customer (Hội viên / Khách hàng).
- **Interface:**
  - Giao diện Không gian Khách hàng (`/luyen-tap`): Màn hình Luyện tập và Lịch trình cá nhân dành riêng cho Hội viên, tích hợp Bàn cờ lịch tuần trực quan tập trung duy nhất, 4 thẻ KPI chỉ số tiến độ và cửa sổ Modal chi tiết ca tập phong cách HLV chuyên nghiệp.
- **Data Processing Overview:**
  - Tiếp nhận và xác thực JWT Bearer Token trong `Authorization` header của yêu cầu từ người dùng (`Role.CUSTOMER`), kiểm tra trạng thái hoạt động của tài khoản thông qua `JwtAuthGuard` và `RolesGuard`. Nếu chưa đăng nhập hoặc không có quyền truy cập, hệ thống từ chối yêu cầu và phản hồi mã lỗi 401 Unauthorized hoặc 403 Forbidden (Exception EX-01).
  - Trích xuất định danh khách hàng an toàn từ `sub` trong JWT Token. Kiểm tra sự tồn tại của bản ghi `Customer` trong cơ sở dữ liệu (`prisma.customer.findUnique`). Nếu không tìm thấy, hệ thống phản hồi 404 Not Found (Exception EX-02).
  - Tiếp nhận các tiêu chí truy vấn HTTP (`CustomerTrainingCalendarQueryDto`) gồm: ngày bắt đầu (`startDate`), ngày kết thúc (`endDate`), chế độ xem (`viewMode`: `1week`, `2weeks`, `4weeks`), và mã gói PT cần lọc (`cpkgId`). Nếu không truyền `startDate`, hệ thống tự động xác định Thứ 2 của tuần hiện tại.
  - Phía Client tự động đọc và khôi phục tùy chọn chế độ xem lịch từ bộ nhớ trình duyệt (`localStorage` key: `omnigym_calendar_view_mode`, mặc định: `1week`) để người dùng không bị reset chế độ xem khi F5 / tải lại trang.
  - Thực thi truy vấn cơ sở dữ liệu đồng thời qua Prisma ORM:
    - Lấy danh sách ca tập `workout_sessions` của học viên (`cus_id = customerId`) trong khoảng thời gian xác định, kèm thông tin giáo án (`workout_plans`), chi tiết bài tập theo thứ (`workout_plan_details` -> `exercises`), thông tin HLV phụ trách (`trainers` -> `accounts`), và gói tập PT (`customer_packages` -> `packages`).
    - Lấy danh sách khung giờ rảnh cố định hàng tuần của học viên từ bảng `customer_availabilities`.
    - Lấy danh sách các gói PT đang hoạt động (`status = ACTIVE`) còn số buổi tập (`remaining_sessions > 0`) và chưa quá hạn (`end_date >= now()`).
    - Lấy thông tin giáo án rèn luyện đang hoạt động (`status = ACTIVE`) của học viên.
  - Xử lý nghiệp vụ và đối soát Business Rules:
    - **BR-040 (Session Booking):** Tính toán khoảng cách thời gian giữa thời điểm hiện tại và thời điểm bắt đầu ca tập (`startTime`). Đánh giá cờ `isAdvanceBookingCompliant` (khoảng cách >= 12 tiếng) và hiển thị cảnh báo cho học viên.
    - **BR-042 (Rescheduling Rules):** Đánh giá cờ `canReschedule` (cho phép yêu cầu đổi lịch trước giờ bắt đầu tối thiểu 4 tiếng khi ca tập ở trạng thái `SCHEDULED`).
    - Chuẩn hóa thông tin từng ca tập: Khung giờ, danh sách bài tập chuẩn theo thứ trong tuần, số hiệp, reps, mức tạ và thời gian nghỉ.
  - Đóng gói dữ liệu phản hồi mã 200 OK gồm: `customer`, `viewMode`, `startDate`, `endDate`, `ptPackage`, `availablePackages`, `activePlan`, `sessions`, `availabilities`.

---

## 3.24.2 Screen Layout

### Giao diện Lịch trình tập luyện của Khách hàng (`/luyen-tap`)

*Figure 24.1: Màn hình Bàn cờ lịch trình tập luyện dành cho Khách hàng (Customer Calendar Schedule Page)*

Giao diện được thiết kế theo phong cách Dark Mode hiện đại, tinh tế, tối ưu hóa trải nghiệm xem thời khóa biểu trên cả màn hình lớn và thiết bị di động:

1. **Thanh tiêu đề trang (Top Header Bar):**
   - *Tiêu đề trang:* "Lịch trình & Luyện tập" kèm huy hiệu tên giáo án đang áp dụng (ví dụ: "Giáo án Thể Hình Cơ Bản").
   - *Dòng mô tả:* Thời khóa biểu luyện tập cùng Huấn luyện viên và kế hoạch rèn luyện cá nhân hóa.

2. **Thẻ thống kê tiến độ & Chỉ số học viên (KPI Summary Cards):**
   - 4 thẻ card bố trí ngang ở đầu trang:
     - *Thẻ 1 (Buổi đã hoàn thành):* Số lượng buổi tập học viên đã tập xong và được xác nhận hoàn thành kèm icon tick xanh.
     - *Thẻ 2 (Buổi sắp diễn ra):* Số lượng ca tập sắp tới trong lịch đã lên hẹn cùng Huấn luyện viên.
     - *Thẻ 3 (Gói PT của bạn):* Tên gói tập PT đang sử dụng và số buổi khả dụng còn lại trong hợp đồng (ví dụ: "Còn 10/10 buổi").
     - *Thẻ 4 (Huấn luyện viên phụ trách):* Họ tên Huấn luyện viên đồng hành, kèm avatar và ghi chú cá nhân hóa.

3. **Thanh điều hướng thời gian (Calendar Navigation Bar):**
   - *Cụm nút điều hướng:* Nút mũi tên lùi tuần ("Trước"), nút "Hôm nay", và nút mũi tên tiến tuần ("Sau").
   - *Khoảng ngày hiện tại:* Hiển thị định dạng ngày rõ ràng (ví dụ: `21/10/2026 – 27/10/2026`).
   - *Bộ chọn chế độ hiển thị:* 3 tùy chọn: `1 Tuần` | `2 Tuần` | `4 Tuần` (Mặc định `1 Tuần`, tự động lưu vào `localStorage` key `omnigym_calendar_view_mode`).

4. **Lưới Bàn cờ Lịch trình (Weekly Calendar Grid):**
   - *Cột ngày:* 7 cột tương ứng từ Thứ 2 đến Chủ nhật, có đánh dấu nổi bật cột ngày "Hôm nay" (vòng tròn số ngày màu xanh ngọc, nhãn "HÔM NAY" chữ hoa).
   - *Thẻ ca tập (Session Card):* Thiết kế phân cấp 4 tầng thông tin trực quan, tối ưu không gian hiển thị và không hiển thị số slot thừa:
     - **Dòng 1 (Trên cùng - Huấn luyện viên):** Avatar và họ tên đầy đủ của Huấn luyện viên (ví dụ: "Nguyễn Văn B") chiếm trọn 100% chiều ngang hàng trên cùng, có đường viền phân tách mờ bên dưới, tuyệt đối không bị rút gọn thành `Ng...`.
     - **Dòng 2 (Trạng thái & Quy mô bài tập):** Badge trạng thái (`• Sắp diễn ra` màu xanh lục, `• Hoàn thành` màu xanh dương, `• Đã dời` màu vàng hổ phách) bên trái đối xứng cùng Chip số lượng bài tập (`🏋️ 5 bài`) bên phải.
     - **Dòng 3 (Khung giờ ca tập):** Khung giờ rõ nét kèm icon đồng hồ màu Cyan (`🕒 09:00 – 10:30`).
     - **Dòng 4 (Nội dung buổi tập):** Tên tiêu điểm bài tập / giáo án in đậm (`Tập Ngực và Tay Sau`), đổi màu khi hover (`group-hover:text-emerald-300`).
   - *Trạng thái không có ca tập:* Hiển thị icon tách cà phê thư giãn nhẹ nhàng kèm nhãn "Nghỉ ngơi".

5. **Cửa sổ Modal Chi tiết Ca tập Chuẩn Phong Cách HLV (Session Detail Modal):**
   - Mở rộng kích thước tối ưu `max-w-4xl`, cho phép cuộn mượt mà:
     - *Header:* Icon tạ Dumbbell, thứ trong tuần, ngày tháng, khung giờ tập và tên buổi tập (Đồng bộ loại bỏ nhãn Slot cả ngoài bàn cờ lẫn trong Modal chi tiết để giao diện gọn gàng, tập trung vào khung giờ chính xác).
     - *Card Huấn luyện viên & Gói tập:* Hiển thị Avatar HLV sắc nét, họ tên HLV, tên gói PT và huy hiệu "Đồng hành 1:1".
     - *Dặn dò của HLV:* Khung ghi chú dặn dò màu hổ phách dành riêng cho học viên.
     - *Danh mục bài tập lưới 2 cột:* Danh sách bài tập chia lưới 2 cột phong cách HLV, mỗi thẻ gồm:
       + Tên bài tập, badge nhóm cơ, badge dụng cụ.
       + Nút "Xem video kỹ thuật".
       + Bảng thông số chi tiết từng hiệp tập (Hiệp, Lần lặp reps, Mức tạ đề xuất).
       + Thời gian nghỉ khuyến nghị giữa các hiệp.

6. **Cửa sổ Modal Kỹ thuật bài tập (Exercise Guide Modal):**
   - Tích hợp video thị phạm chất lượng cao từ CDN, nhịp thở đúng, cơ bắp tác động, mức tạ đề xuất và các lỗi sai cần tránh khi tập luyện.

---

## 3.24.3 Function Details

### 1. Dữ liệu đầu vào (Input Parameters)
- Header: `Authorization: Bearer <omnigym_token>` (Bắt buộc).
- Query Parameters (`CustomerTrainingCalendarQueryDto`):
  - `startDate`: string (Tùy chọn, định dạng `YYYY-MM-DD`, ngày bắt đầu xem lịch).
  - `endDate`: string (Tùy chọn, định dạng `YYYY-MM-DD`, ngày kết thúc xem lịch).
  - `viewMode`: enum `1week` | `2weeks` | `4weeks` (Mặc định `1week`).
  - `cpkgId`: string (Tùy chọn, UUID gói PT cụ thể cần lọc).

### 2. Ràng buộc & Kiểm tra hợp lệ (Validation Rules)
- Token JWT phải hợp lệ, chưa hết hạn, và chứa vai trò `Role.CUSTOMER`.
- Tài khoản phải liên kết với một hồ sơ hội viên `Customer` còn hoạt động trong hệ thống.
- Định dạng ngày `startDate` và `endDate` phải tuân thủ chuẩn ISO `YYYY-MM-DD`.
- Kiểm tra quy tắc nghiệp vụ **`BR-040`**: Đối soát khoảng cách giữa thời điểm hiện tại và thời điểm bắt đầu ca tập để gán cờ `isAdvanceBookingCompliant` (>= 12 tiếng).
- Kiểm tra quy tắc nghiệp vụ **`BR-042`**: Đối soát khoảng cách trước giờ bắt đầu >= 4 tiếng khi yêu cầu đổi lịch.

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
    "viewMode": "1week",
    "startDate": "2026-10-26",
    "endDate": "2026-11-01",
    "ptPackage": {
      "cpkgId": "1c6ee3df-0f95-4383-bee6-63d9bcd24a61",
      "packageName": "Gói NewBie cơ bản",
      "trainerTier": "SENIOR",
      "trainerName": "Nguyễn Văn B",
      "totalSessions": 10,
      "remainingSessions": 10,
      "startDate": "2026-10-25",
      "endDate": "2026-12-25"
    },
    "activePlan": {
      "id": "7fa41890-5b12-4e31-8933-c2140bb98124",
      "name": "Giáo án Thể Hình Cơ Bản",
      "goal": "Tăng cường sức mạnh và thể lực toàn diện",
      "durationWeeks": 8,
      "totalDaysPerWeek": 3
    },
    "sessions": [
      {
        "id": "a1839db0-1284-4821-bc34-11849a902341",
        "planName": "Tập Ngực và Tay Sau",
        "packageName": "Gói NewBie cơ bản",
        "date": "2026-10-27",
        "dayOfWeek": 3,
        "dayLabel": "Thứ 3",
        "slotNumber": 3,
        "startTime": "09:00",
        "endTime": "10:30",
        "status": "SCHEDULED",
        "sessionNotes": "Khởi động kỹ khớp vai và cổ tay trước khi đẩy tạ.",
        "trainer": {
          "id": "trn-83214",
          "fullName": "Nguyễn Văn B",
          "avatarUrl": "https://images.unsplash.com/photo-1568602471122-7832951cc4c5",
          "phone": "0912345678"
        },
        "trainerName": "Nguyễn Văn B",
        "exercisesCount": 5,
        "exercises": [
          {
            "id": "ex-01",
            "name": "Barbell Bench Press",
            "muscleGroup": "Ngực",
            "equipment": "Đòn tạ",
            "sets": 4,
            "reps": "8 - 12 reps",
            "weightKg": 50,
            "restSeconds": 90,
            "videoUrl": "https://res.cloudinary.com/omnigym/bench-press.mp4"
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
        "dayOfWeek": 3,
        "dayLabel": "Thứ 3",
        "startTime": "09:00",
        "endTime": "10:30",
        "note": "Khung giờ tập cố định"
      }
    ]
  }
}
```
