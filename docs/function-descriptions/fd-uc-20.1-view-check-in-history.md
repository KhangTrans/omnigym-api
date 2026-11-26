# 3.20.1 Function: View Check-in History (UC-20.1)

## 3.20.1.1 Function Description

- **Interface:** Mobile Web / Client Portal Interface (Customer Profile `/profile?tab=check-in-history` & Dedicated History Page `/check-in-history`).
- **Data Processing Overview:**
  - Nhận yêu cầu tra cứu nhật ký điểm danh từ Hội viên (`Customer`) khi bấm vào mục *"Lịch sử điểm danh"* trên Thẻ hội viên, Trang cá nhân hoặc Trang chủ.
  - Tiếp nhận và giải mã JWT Access Token từ HTTP Authorization Header để trích xuất `customerId`.
  - Tiếp nhận các tiêu chí tìm kiếm và phân trang từ Query Parameters:
    - `startDate`: Ngày bắt đầu khoảng thời gian cần lọc (định dạng `YYYY-MM-DD`).
    - `endDate`: Ngày kết thúc khoảng thời gian cần lọc (định dạng `YYYY-MM-DD`).
    - `method`: Lọc theo phương thức quét (`QR`, `FACE`, `MANUAL` hoặc `ALL`).
    - `status`: Lọc theo trạng thái hợp lệ (`SUCCESS`, `EXPIRED` hoặc `ALL`).
    - `page` và `limit`: Số trang và số bản ghi trên mỗi trang (mặc định 10 bản ghi/trang).
  - Kiểm tra tính hợp lệ của tham số: nếu `startDate > endDate` thì ném lỗi HTTP `400 Bad Request` (EX-01).
  - Truy vấn cơ sở dữ liệu bảng `check_in_logs` kết hợp thông tin nhân viên tiếp đón tại bảng `staff`:
    - Lấy danh sách các lượt check-in khớp với bộ lọc, sắp xếp theo thời gian mới nhất trước (`checkInTime DESC`).
    - Tính toán thời lượng rèn luyện (`durationMinutes = checkOutTime - checkInTime`) nếu đã có thời gian checkout.
    - Ánh xạ tên cổng kiểm soát (`gateName`): hiển thị cổng tự động turnstile hoặc quầy lễ tân tiếp nhận.
  - Tính toán các chỉ số thống kê rèn luyện (KPI Summary):
    - `totalCheckIns`: Tổng số buổi rèn luyện thành công từ trước đến nay.
    - `thisMonthCheckIns`: Số buổi tập luyện trong tháng hiện tại.
    - `thisWeekCheckIns`: Số buổi rèn luyện trong tuần hiện tại (tính từ Thứ 2).
    - `lastCheckInTime`: Thời điểm điểm danh thành công gần nhất.
    - `currentStreakDays`: Chuỗi ngày duy trì tập luyện trong tuần.
  - Đóng gói dữ liệu thành `CheckInHistoryListResponseDto` và trả về mã phản hồi HTTP `200 OK`.
  - Phía Client hiển thị bảng nhật ký chi tiết, các thẻ chỉ số KPI tổng quan, bộ lọc đa năng và thanh phân trang trực quan.

---

## 3.20.1.2 Screen Layout

*Figure 3.20.1: Customer Check-in History Screen Layout*

Giao diện hiển thị danh sách lịch sử điểm danh gồm các khối chức năng chính:
- **Thanh tiêu đề & Nút thao tác nhanh (Header & Action):**
  - Tiêu đề: *"Lịch Sử Điểm Danh Rèn Luyện"*.
  - Chú thích: *"Theo dõi chi tiết các lần đến phòng tập rèn luyện thể chất, ngày giờ vào/ra, cổng check-in và trạng thái ghi nhận hợp lệ."*
  - Nút bấm *"Làm mới"* để cập nhật dữ liệu mới nhất theo thời gian thực.
  - Nút bấm *"Mở Mã Check-in"* mở nhanh thẻ QR điện tử để vào cửa.
- **Hàng thẻ chỉ số tổng quan (KPI Summary Cards):**
  - *Tổng lượt tập:* Tổng số buổi tập đã hoàn thành trong toàn bộ quá trình là hội viên.
  - *Tháng này:* Số buổi tập trong tháng dương lịch hiện tại.
  - *Tuần này:* Số buổi tập trong tuần nhằm đối soát mục tiêu thể chất.
  - *Chuỗi rèn luyện:* Số ngày tập đều đặn và hiển thị ngày tập gần nhất.
- **Thanh công cụ lọc (Filter Bar):**
  - Chọn ngày bắt đầu (`Từ ngày`) và ngày kết thúc (`Đến ngày`).
  - Dropdown chọn phương thức: *Tất cả phương thức, Mã QR Code, Face ID, Thủ công*.
  - Dropdown chọn trạng thái: *Tất cả trạng thái, Hợp lệ, Hết hạn/Không hợp lệ*.
  - Nút *"Xóa bộ lọc"* đưa điều kiện tìm kiếm về mặc định.
- **Bảng danh sách chi tiết (Detailed Check-in Log Table):**
  - Cột *Ngày điểm danh:* Hiển thị ngày tháng năm và mã định danh lượt quét (`chkId`).
  - Cột *Giờ Vào (In):* Giờ, phút, giây điểm danh vào phòng gym (màu xanh ngọc nổi bật).
  - Cột *Giờ Ra (Out):* Giờ checkout hoặc nhãn *"Chưa checkout"* nếu đang trong ca tập.
  - Cột *Thời lượng:* Tổng thời gian rèn luyện (VD: `1h 30m`).
  - Cột *Cổng Check-in / Quầy:* Tên cổng turnstile hoặc tên nhân viên lễ tân trực tiếp soát vé.
  - Cột *Phương thức:* Huy hiệu định dạng quét (`QR Code`, `Face ID`, `Thủ Công`).
  - Cột *Trạng thái:* Huy hiệu xanh *"Hợp lệ"* (`SUCCESS`) hoặc đỏ *"Không hợp lệ"* (`EXPIRED`).
- **Thanh phân trang (Pagination):**
  - Hiển thị vị trí trang hiện tại và tổng số lượt rèn luyện.
  - Các nút điều hướng *Trang trước*, *Trang sau*.

---

## 3.20.1.3 Function Details

### Input Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `Authorization` (Header, Required) | `String` | Bearer Token chứa JWT Access Token của hội viên |
| `page` (Query, Optional) | `Integer` | Số thứ tự trang cần truy xuất (mặc định 1) |
| `limit` (Query, Optional) | `Integer` | Số bản ghi tối đa mỗi trang (mặc định 10, tối đa 100) |
| `startDate` (Query, Optional) | `String` | Ngày bắt đầu lọc (định dạng YYYY-MM-DD) |
| `endDate` (Query, Optional) | `String` | Ngày kết thúc lọc (định dạng YYYY-MM-DD) |
| `method` (Query, Optional) | `String` | Phương thức quét: `QR`, `FACE`, `MANUAL` |
| `status` (Query, Optional) | `String` | Trạng thái ghi nhận: `SUCCESS`, `EXPIRED` |

### Validation Rules

- **Xác thực danh tính (Authentication):** Yêu cầu Access Token hợp lệ. Nếu thiếu hoặc hết hạn $\rightarrow$ trả về HTTP `401 Unauthorized`.
- **Kiểm tra khoảng ngày (EX-01):** Nếu cung cấp cả `startDate` và `endDate`, giá trị `startDate` không được lớn hơn `endDate`. Nếu vi phạm $\rightarrow$ trả về HTTP `400 Bad Request`.
- **Hồ sơ hội viên (EX-02):** Khách hàng phải tồn tại trong hệ thống. Nếu không tìm thấy $\rightarrow$ trả về HTTP `404 Not Found`.

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `summary.totalCheckIns` | `Integer` | Tổng số buổi điểm danh hợp lệ của hội viên |
| `summary.thisMonthCheckIns` | `Integer` | Số buổi rèn luyện trong tháng hiện tại |
| `summary.thisWeekCheckIns` | `Integer` | Số buổi rèn luyện trong tuần hiện tại |
| `summary.lastCheckInTime` | `String` | Thời điểm điểm danh gần nhất (ISO 8601) |
| `summary.currentStreakDays` | `Integer` | Chuỗi ngày tập luyện liên tiếp |
| `logs[].chkId` | `UUID` | Mã định danh bản ghi check-in |
| `logs[].checkInTime` | `String` | Ngày giờ điểm danh vào phòng tập (ISO 8601) |
| `logs[].checkOutTime` | `String` | Ngày giờ điểm danh ra phòng tập (ISO 8601, null nếu chưa ra) |
| `logs[].durationMinutes` | `Integer` | Số phút rèn luyện trong buổi tập |
| `logs[].method` | `String` | Phương thức quét: `QR`, `FACE`, `MANUAL` |
| `logs[].status` | `String` | Trạng thái: `SUCCESS` (Hợp lệ), `EXPIRED` (Hết hạn) |
| `logs[].gateName` | `String` | Tên cổng hoặc quầy lễ tân tiếp nhận |
| `logs[].staffName` | `String` | Tên và mã số nhân viên tiếp tân (nếu có) |
| `pagination.page` | `Integer` | Trang hiện tại |
| `pagination.limit` | `Integer` | Số bản ghi mỗi trang |
| `pagination.total` | `Integer` | Tổng số bản ghi thỏa điều kiện lọc |
| `pagination.totalPages` | `Integer` | Tổng số trang kết quả |
