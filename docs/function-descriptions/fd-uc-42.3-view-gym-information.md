# 3.42.3 Function: View Gym Information (UC-42.3 & UC-12)

## 3.42.3.1 Function Description
- **Primary Actor:** Administrator (Admin - UC-42.3), Guest & Customer (UC-12)
- **Interface:** Admin Console (`/admin/gym-info`) & Public Home/About Page (`/` hoặc `/gioi-thieu`)
- **Data Processing Overview:**
  - Tiếp nhận yêu cầu xem thông tin chi tiết của phòng gym (`GET /api/gym-info`).
  - Truy vấn dữ liệu tổng thể từ cơ sở dữ liệu:
    - Lấy bản ghi cấu hình phòng gym từ bảng `GymInformation`.
    - Lấy danh sách tối đa 20 Huấn luyện viên tiêu biểu đang hoạt động tại phòng gym từ bảng `Trainer` (kèm thông tin tài khoản và chứng chỉ đã được phê duyệt `APPROVED`).
    - Lấy danh sách tối đa 10 đánh giá / nhận xét mới nhất của hội viên từ bảng `gym_reviews`.
  - Tổng hợp dữ liệu thành cấu trúc đối tượng hoàn chỉnh bao gồm thông tin phòng tập, danh sách huấn luyện viên nổi bật và phản hồi khách hàng.
  - Trả về dữ liệu chi tiết cho Client hiển thị. Nếu chưa có cấu hình phòng gym, trả về thông báo trạng thái phù hợp.

---

## 3.42.3.2 Screen Layout

*Figure 42.3: Màn hình Xem Chi Tiết Thông Tin Phòng Gym (View Gym Information Screen)*

Giao diện trực quan chia thành các khối trình bày sinh động:

- **Khối Tiêu điểm (Hero Section):** Banner hình ảnh lớn, logo OmniGym, tên phòng tập, khẩu hiệu thương hiệu và tổng quan diện tích, sức chứa.
- **Khối Giới thiệu & Khung giờ:** Đoạn văn bản giới thiệu lịch sử, sứ mệnh và bảng giờ mở cửa các ngày trong tuần (Thứ 2 - Chủ nhật).
- **Khối Vị trí & Liên hệ:** Địa chỉ chi tiết, số hotline, email liên hệ, bản đồ Google Maps tương tác và liên kết mạng xã hội (Facebook, Instagram, Website).
- **Khối Tiện ích & Phân khu tập luyện:** Các biểu tượng minh họa tiện ích (Sauna, Tủ khóa, Bãi đỗ xe...) và các phân khu chuyên biệt (Cardio Zone, Free Weights, Yoga Studio...).
- **Khối Đội ngũ Huấn luyện viên:** Thẻ thông tin (card) các HLV chuyên nghiệp gồm ảnh đại diện, họ tên, chuyên môn, số năm kinh nghiệm, đánh giá sao trung bình và danh sách chứng chỉ.
- **Khối Đánh giá từ Hội viên:** Danh sách bình luận, số sao chấm điểm và phản hồi từ quản lý phòng gym.
- **Nút "Chỉnh Sửa Thông Tin":** Dành riêng cho Quản trị viên (Admin) để chuyển nhanh sang màn hình cập nhật (UC-42.2).

---

## 3.42.3.3 Function Details

### Input Data
*Hàm truy vấn lấy thông tin chung không yêu cầu tham số đầu vào.*

| Data Name | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| N/A | N/A | Không | Endpoint công khai, không cần tham số đầu vào. |

### Validation Rules
- Không có ràng buộc dữ liệu đầu vào.
- Nếu cơ sở dữ liệu chưa có bản ghi thông tin phòng tập, hệ thống trả về `data: null` cùng thông báo "Chưa có thông tin phòng gym."

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `statusCode` | Number | Mã phản hồi HTTP (200 OK). |
| `message` | String | Thông báo kết quả truy xuất dữ liệu. |
| `data.name` | String | Tên chính thức phòng gym. |
| `data.address` | String | Địa chỉ phòng tập. |
| `data.hotline` | String | Số đường dây nóng hỗ trợ. |
| `data.email` | String | Hòm thư điện tử liên hệ. |
| `data.operatingHours` | Object | Khung giờ đóng mở cửa các ngày trong tuần. |
| `data.amenities` | Array | Danh sách tiện ích dịch vụ. |
| `data.workoutZones` | Array | Danh sách phân khu tập luyện. |
| `data.trainers` | Array | Danh sách Huấn luyện viên đã duyệt hoạt động tại phòng gym. |
| `data.reviews` | Array | Danh sách đánh giá mới nhất của hội viên. |
| `data.updatedAt` | Date/String | Thời điểm cập nhật cấu hình phòng gym gần nhất. |
