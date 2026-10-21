# 3.55.4 Function: View Trainers Detail

## 3.55.4.1 Function Description

- **Interface:** Web Page (/admin/trainers) — Trainer Management Screen (TrainerDetailModal dialog)
- **Data Processing Overview:**
  - Receive trainer identifier parameter (`id`) from route URL.
  - Validate UUID format and check existence of the trainer entity in the database.
  - Retrieve detailed trainer profile, unmasked contact credentials, identity documents, and certification records from PostgreSQL.
  - Compute operational KPI metrics: completed workout sessions, active assigned clients, and star rating average.
  - Fetch verified client reviews including client names, ratings, comments, and trainer replies.
  - Return HTTP 200 OK response containing the complete trainer dossier.

---

## 3.55.4.2 Screen Layout

*Figure 55.4: Trainer Detail Modal Screen*

- **Header Panel:** Dialog title ("Chi Tiết Hồ Sơ Huấn Luyện Viên"), short trainer identifier display (`Mã HLV: {id.slice(0, 8)}...`), and close button (`X`).
- **Identity & Contact Profile Card:**
  - Avatar đại diện tròn viền xanh ngọc (bấm vào mở ảnh phóng to).
  - Họ và tên đầy đủ (`trainer.fullName`).
  - Huy hiệu trạng thái duyệt hồ sơ: `Đã duyệt` (icon `ShieldCheck`), `Chờ duyệt` (icon `Sparkles`), hoặc `Từ chối` (icon `XCircle`).
  - Lĩnh vực chuyên môn (`specialization`).
  - Email liên lạc (icon `Mail`) và Số điện thoại di động font-mono unmasked (icon `Phone`).
- **KPI Summary Cards:**
  - *Với HLV đã duyệt / hoạt động:* 4 thẻ thống kê gồm Điểm đánh giá (sao rating kèm số lượng review), Học viên đang kèm, Ca dạy hoàn thành, và Kinh nghiệm (số năm).
  - *Với HLV đang chờ duyệt (`PENDING`):* 2 thẻ tóm tắt gồm Kinh nghiệm chuyên môn (`X năm huấn luyện`) và Bằng cấp & Chứng chỉ (`X chứng chỉ nộp kèm`).
- **Tabbed Content Container:**
  - *Tab 1 (Tiểu sử & CCCD):*
    - Khối "Tiểu sử & Phong cách huấn luyện": Đoạn giới thiệu bản thân (`bio`).
    - Khối "Hình ảnh Căn cước công dân (CCCD)": Số CCCD (`identityNumber`), ảnh chụp CCCD mặt trước & mặt sau (kèm nút "Xem lớn" lightbox preview).
    - Khối thuộc tính phụ: Thẻ hiển thị Giới tính, Ngày sinh, Quê quán và Mã định danh rút gọn.
  - *Tab 2 (Chứng chỉ chuyên môn):* Danh sách các bằng cấp chứng chỉ với tên chứng chỉ, huy hiệu duyệt (`Đã duyệt`, `Chờ duyệt`, `Từ chối`), tổ chức cấp, ngày cấp, ngày hết hạn, và hình thu nhỏ ảnh chứng chỉ (bấm để xem phóng to).
  - *Tab 3 (Đánh giá từ học viên):* Danh sách đánh giá thực tế của học viên gồm tên học viên, điểm sao, lời nhận xét, thời gian đánh giá và phản hồi của HLV (chỉ hiển thị khi HLV không ở trạng thái `PENDING`).
- **Footer Actions:**
  - Trạng thái `PENDING`: Hiển thị dòng ghi chú *"Hồ sơ đang ở trạng thái chờ duyệt"*, nút **"Từ chối"** (màu đỏ) và nút **"Chấp Nhận"** (màu xanh ngọc).
  - Nút **"Đóng"** (nền tối viền xám).

---

## 3.55.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Mã định danh duy nhất của huấn luyện viên (route parameter, UUID) |

### Validation Rules

- `id`: Bắt buộc hợp lệ và phải tồn tại trong cơ sở dữ liệu. Lỗi: 404 Not Found — *"Không tìm thấy huấn luyện viên với mã định danh \"{id}\".*".
- Quyền truy cập: Yêu cầu JWT token hợp lệ của tài khoản mang vai trò `MANAGER` hoặc `SYSTEM_ADMIN`. Lỗi: 401 Unauthorized nếu thiếu/hết hạn token; 403 Forbidden nếu không đủ thẩm quyền.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `statusCode` | Mã trạng thái HTTP (200 OK) |
| `message` | Thông báo kết quả: *"Truy xuất thông tin chi tiết huấn luyện viên thành công."* |
| `data.id` | Mã định danh huấn luyện viên (UUID) |
| `data.fullName` | Họ và tên đầy đủ |
| `data.email` | Địa chỉ email liên lạc |
| `data.phone` | Số điện thoại liên lạc unmasked (không che) |
| `data.avatarUrl` | Đường dẫn ảnh đại diện |
| `data.specialization` | Chuyên môn huấn luyện |
| `data.experienceYears` | Số năm kinh nghiệm công tác |
| `data.bio` | Giới thiệu tóm tắt / tiểu sử cá nhân |
| `data.approvalStatus` | Trạng thái duyệt hồ sơ: `APPROVED`, `PENDING`, `REJECTED` |
| `data.ratingAvg` | Điểm đánh giá sao trung bình |
| `data.reviewCount` | Tổng số lượng đánh giá nhận được |
| `data.completedSessions` | Tổng số buổi tập đã hoàn thành thực tế |
| `data.activeClients` | Số lượng học viên đang kèm |
| `data.certificates` | Mảng danh sách chứng chỉ nghiệp vụ (tên bằng, đơn vị cấp, ngày cấp, ảnh chứng chỉ) |
| `data.reviews` | Mảng danh sách đánh giá từ học viên (tên khách, điểm sao, nhận xét, phản hồi) |

---

## Business Rules

**Applicable Business Rules:** BR-009, BR-011, BR-014, BR-056, BR-080, BR-082

- **BR-009 (Trainer Directory):** Chỉ những Huấn luyện viên có trạng thái hoạt động (Active) và đã được Quản lý duyệt bằng cấp mới hiển thị trên danh mục công khai.

- **BR-011 (Trainer Profile):** Hồ sơ PT bắt buộc hiển thị huy hiệu xác thực bằng cấp, điểm đánh giá trung bình và tổng số buổi dạy thực tế đã hoàn thành.

- **BR-014 (Trainer Onboarding):** Chứng chỉ tải lên luôn ở trạng thái 'Chờ duyệt', chỉ có hiệu lực khi Quản lý phòng gym trực tiếp kiểm tra và bấm phê duyệt.

- **BR-056 (Trainer Rating):** Trainer rating score is calculated as a rolling 12-month weighted average of all verified customer reviews.

- **BR-080 (Manager Assignment):** Admin phân quyền cho Quản lý phòng gym; mỗi người dùng chỉ được truy cập và thực hiện các chức năng phù hợp với quyền hạn được cấp.

- **BR-082 (User Administration):** Admin có toàn quyền tra cứu, tìm kiếm, kiểm tra và trích xuất dữ liệu người dùng của mọi vai trò trên toàn hệ thống phòng gym.
