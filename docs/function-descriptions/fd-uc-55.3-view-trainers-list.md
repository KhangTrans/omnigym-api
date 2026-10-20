# 3.55.3 Function: View Trainers List

## 3.55.3.1 Function Description

- **Interface:** Web Page (/admin/trainers) — Trainer Management Screen (Trainers Table View)
- **Data Processing Overview:**
  - Receive pagination parameters (`page`, `limit`), search query (`search`), and approval filter (`approvalStatus`) from query string.
  - Validate query parameter formats and sanitize pagination bounds.
  - Retrieve trainer profile records joined with account credentials and rating statistics from PostgreSQL.
  - Filter results based on search keywords (matching full name, email, phone, or specialization) and approval status (`ALL`, `APPROVED`, `PENDING`, `REJECTED`).
  - Map database entities into data transfer objects including verified certificate counts and rolling rating score.
  - Return HTTP 200 OK response containing trainer records and pagination metadata.

---

## 3.55.3.2 Screen Layout

*Figure 55.3: Trainer List Screen*

- **Header Panel:** Page title ("Danh Sách Huấn Luyện Viên"), subtitle description ("Tổng hợp danh sách Huấn luyện viên cá nhân (PT) và theo dõi trạng thái phê duyệt hồ sơ"), and "Làm mới" (Refresh button with `RefreshCw` spin animation).
- **Filter Toolbar Card:**
  - Ô Tìm kiếm: Placeholder *"Tìm theo tên HLV, email, số điện thoại hoặc chuyên môn..."* kèm icon `Search`.
  - Dropdown lọc trạng thái duyệt hồ sơ: Custom dropdown popup gồm `Tất cả hồ sơ`, `Đã duyệt` (icon `ShieldCheck`), `Chờ duyệt` (icon `Sparkles`), `Từ chối` (icon `XCircle`).
- **Trainers Data Table:**
  - Cột **Huấn luyện viên:** Avatar tròn (ảnh đại diện hoặc 2 chữ cái viết tắt), Họ và tên in đậm màu trắng, số điện thoại font-mono và email liên lạc hiển thị bên dưới.
  - Cột **Chuyên môn:** Lĩnh vực chuyên môn huấn luyện (`specialization`).
  - Cột **Kinh nghiệm:** Số năm kinh nghiệm công tác (`X năm`, căn giữa).
  - Cột **Đánh giá:** Điểm sao trung bình (`pt.ratingAvg` kèm icon sao vàng, căn giữa).
  - Cột **Trạng thái hồ sơ:** Huy hiệu dạng viên thuốc (`Đã duyệt` viền xanh ngọc, `Chờ duyệt` viền vàng hổ phách, `Từ chối` viền hồng đỏ).
  - Cột **Thao tác:** Nút **"Chi tiết"** (icon `Eye`) để mở cửa sổ hồ sơ huấn luyện viên (`TrainerDetailModal`).
- **Pagination Footer Panel:** Left-aligned summary banner ("Hiển thị X trên tổng số Y Huấn luyện viên") and right-aligned previous/next page navigation buttons.

---

## 3.55.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `page` | Số thứ tự trang hiện tại, mặc định: 1 (query parameter) |
| `limit` | Số lượng bản ghi trên một trang, mặc định: 10, tối đa: 50 (query parameter) |
| `search` | Từ khóa tìm kiếm theo họ tên, email, SĐT hoặc chuyên môn (query parameter, optional) |
| `approvalStatus` | Bộ lọc trạng thái duyệt: `ALL`, `APPROVED`, `PENDING`, `REJECTED` (query parameter, optional) |

### Validation Rules

- `page`: Phải là số nguyên dương >= 1. Tự động chuẩn hóa về 1 nếu không hợp lệ.
- `limit`: Phải là số nguyên dương trong khoảng từ 1 đến 50. Tự động chuẩn hóa về ngưỡng hợp lệ.
- `approvalStatus`: Nếu cung cấp, phải thuộc `['ALL', 'APPROVED', 'PENDING', 'REJECTED']`.
- Quyền truy cập: Yêu cầu JWT token hợp lệ của tài khoản mang vai trò `MANAGER` hoặc `SYSTEM_ADMIN`. Lỗi: 401 Unauthorized nếu thiếu/hết hạn token; 403 Forbidden nếu không đủ thẩm quyền.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (200 OK) |
| `message` | Thông báo kết quả: *"Truy xuất danh sách huấn luyện viên thành công."* |
| `data` | Mảng danh sách HLV chứa `id`, `fullName`, `email`, `phone`, `avatarUrl`, `specialization`, `experienceYears`, `ratingAvg`, `approvalStatus`, `verifiedCertificatesCount` |
| `meta.total` | Tổng số lượng huấn luyện viên thỏa mãn điều kiện |
| `meta.page` | Số thứ tự trang hiện tại |
| `meta.limit` | Số lượng bản ghi trên một trang |
| `meta.totalPages` | Tổng số trang khả dụng |

---

## Business Rules

**Applicable Business Rules:** BR-009, BR-010

- **BR-009 (Trainer Directory):** Chỉ những Huấn luyện viên có trạng thái hoạt động (Active) và đã được Quản lý duyệt bằng cấp mới hiển thị trên danh mục công khai.
- **BR-010 (Trainer Directory):** Bộ lọc tìm kiếm PT phải hỗ trợ sắp xếp linh hoạt theo điểm đánh giá sao, đơn giá, chuyên môn bộ môn và khung giờ làm việc.
