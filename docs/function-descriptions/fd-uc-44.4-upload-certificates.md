# 3.44.4 Function: Upload Certificates (UC-44.4)

## 3.44.4.1 Function Description

- **Primary Actor:** Trainer
- **Secondary Actor:** Manager
- **Interface:** Web Page (`/trainer/profile`) — Trainer Profile Screen (Section: Professional Certificates & Credentials) -> "Bổ sung chứng chỉ" (Upload Certificate Modal).
- **Data Processing Overview:**
  - **Receive:** Accept certificate creation request (`POST /api/trainers/certificates`) along with JWT Bearer Token in `Authorization` header and request payload conforming to `AddTrainerCertificateDto` (`name`, `issuer`, `certificateUrl`, `issueDate`, optional `expiryDate`).
  - **Pre-Check Optical Character Recognition (Optional OCR Pre-Check Step):** 
    - The client interface offers an intelligent pre-check mechanism via `POST /certificates/pre-check` using Google Cloud Vision and Sharp image processing to verify file readability, extract detected text, and flag potential legibility issues before formal submission.
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard`, enforce role authorization via `RolesGuard` (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`), and extract user identifier `userId` (`sub`) from token payload.
  - **Check Trainer Profile Existence:** Query `trainers` table by `id = :userId`. If the trainer record is missing, abort and return HTTP 404 `NotFoundException` ("Không tìm thấy thông tin huấn luyện viên") (EX-01).
  - **Validate Date Constraints:**
    - Issue date (`issueDate`) must not be in the future relative to the current date (`issueDate <= today`). If violated, throw HTTP 400 `BadRequestException` ("Ngày cấp chứng chỉ không hợp lệ (không được lớn hơn ngày hiện tại)").
    - Expiration date (`expiryDate`), if provided, must be strictly later than issuance date (`expiryDate > issueDate`). If violated, throw HTTP 400 `BadRequestException` ("Ngày hết hạn chứng chỉ không hợp lệ (phải sau ngày cấp)").
  - **Cloud Media Storage Processing:**
    - If `certificateUrl` is provided as a Base64 Data URI string (`data:image/...`), the backend invokes `CloudinaryService.uploadImage` to persist the file under folder `omnigym/trainers/certificates` and replaces it with the permanent HTTPS URL.
  - **Persist Record & Assign Status (BR-014):**
    - Insert a new record into `trainer_certificates` with fields: `trainerId = userId`, `certificate_name = dto.name`, `issuingOrg = dto.issuer`, `certificate_url = fileUrl`, `issueDate`, `expiryDate`, and review status `status = PENDING`.
  - **Profile State Synchronization:**
    - If the Trainer's current `approval_status` in `trainers` table is `REJECTED`, the system automatically transitions `approval_status` back to `PENDING` to trigger manager re-evaluation.
  - **Return:** Return HTTP 201 Created with the created `TrainerCertificateDto` object.
  - **Client UI Update:** Close upload modal, reset form fields, present success toast notification ("Tải lên chứng chỉ thành công và đang chờ xét duyệt!"), and refresh the certificate list to display the newly added item in `PENDING` ("Đang thẩm định") state.

---

## 3.44.4.2 Screen Layout

*Figure 44.4: Upload Professional Certificate Modal*

The modal window is accessed by clicking the "+ Thêm chứng chỉ mới" button within the "Văn bằng & Chứng chỉ chuyên môn" section on `/trainer/profile`:

- **Modal Header:**
  - Header icon container with primary theme highlight and upload icon (`UploadCloud`).
  - Title: "Tải lên chứng chỉ chuyên môn" (Upload Professional Certificate).
  - Subtitle: "Bổ sung bằng cấp, chứng chỉ thể hình quốc tế (NASM, ISSA, ACE) để quản lý xác thực huy hiệu."
  - Close button (X) in the upper-right corner.
- **Document Upload & OCR Pre-check Dropzone:**
  - Drag-and-drop file upload container supporting image files (PNG, JPG, JPEG) and PDF documents (max 5MB).
  - Visual file preview frame upon selection showing thumbnail or PDF document icon with file name and size.
  - Real-time OCR quality indicator: Displays automated scanning result ("Ảnh chụp rõ nét", detected certificate title, or warning if text is blurry).
  - "Chọn lại tệp khác" action link to swap files before submitting.
- **Certificate Information Input Form:**
  - **Tên chứng chỉ (`name`):** Single-line text input (placeholder: "Ví dụ: Certified Personal Trainer (CPT)"). Required.
  - **Đơn vị cấp (`issuer`):** Single-line text input (placeholder: "Ví dụ: National Academy of Sports Medicine (NASM)"). Required.
  - **Ngày cấp (`issueDate`):** Date picker selector. Restricts selection to dates up to the current day. Required.
  - **Ngày hết hạn (`expiryDate`):** Optional date picker selector. Must be chronologically after the issue date.
- **Accreditation Guidelines Callout (BR-013 & BR-014):**
  - Info callout panel reminding trainers that certificates must be accredited by reputable organizations and will enter `PENDING` review status until approved by Gym Management.
- **Modal Footer Actions:**
  - **"Hủy" Button:** Cancels operation, resets all fields, and dismisses modal.
  - **"Nộp chứng chỉ" Button:** Primary CTA button. Dispatches upload request; displays spinning loader (`Loader2`) with "Đang xử lý hồ sơ..." during submission.

---

## 3.44.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for trainer session authentication (`Bearer <token>`). |
| `name` | Professional certificate title (`certificate_name`, maximum 150 characters). |
| `issuer` | Accredited issuing organization name (`issuing_org`, maximum 150 characters). |
| `certificateUrl` | Base64 Data URI or pre-uploaded Cloudinary HTTPS URL of the certificate scan/document. |
| `issueDate` | Date of certificate issuance (`YYYY-MM-DD`, cannot be a future date). |
| `expiryDate` | Expiration date of certificate (`YYYY-MM-DD`, optional, must be chronologically after `issueDate`). |

### Validation Rules

- **Active Session:** Must provide a valid, unexpired JWT Bearer Token belonging to `TRAINER` (or `MANAGER`, `SYSTEM_ADMIN`).
- **Trainer Profile Existence (EX-01):** The trainer profile record corresponding to `userId` must exist in the `trainers` table.
- **Mandatory Fields:** `name`, `issuer`, `certificateUrl`, and `issueDate` must not be empty or whitespace.
- **Date Chronology Constraint:**
  - `issueDate <= CURRENT_DATE`: Certificates cannot be issued on a future date.
  - `expiryDate > issueDate`: Expiration date must succeed issuance date.
- **Accreditation Standard (BR-013):** Uploaded credentials must represent recognized fitness organizations (NASM, ACE, ISSA, FISAF, etc.).
- **Initial Verification State (BR-014):** New certificates are persistently stored with `status = 'PENDING'`. They become visible as "Verified" on public profiles only after explicit Manager approval.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `id` | Unique UUID assigned to the newly created certificate record. |
| `name` | Stored title of the certificate (`certificate_name`). |
| `issuer` | Issuing organization name (`issuing_org`). |
| `certificateUrl` | Secure HTTPS cloud storage URL of the certificate scan. |
| `issueDate` | Official date of issuance. |
| `expiryDate` | Expiration date of certificate (or null if perpetual). |
| `status` | Initial review status (`PENDING`). |
