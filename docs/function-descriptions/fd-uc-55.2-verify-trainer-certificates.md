# 3.55.2 Function: Verify Trainer Certificates (UC-55.2)

## 3.55.2.1 Function Description

- **Primary Actor:** Manager (Quản lý phòng gym)
- **Secondary Actor:** Trainer
- **Interface:** Web Portal — Cổng Quản lý (Manager Portal - Phân hệ Quản lý Huấn luyện viên: `/admin/trainers`).
- **Data Processing Overview:**
  - **Receive:** Accept certificate verification decision (`PATCH /api/trainers/admin/certificates/:id/verify`) along with JWT Bearer Token in `Authorization` header, path parameter `id` (`certId`), and request payload (`status`: `APPROVED` hoặc `REJECTED`, cùng lý do `reason` nếu bị từ chối).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard` (`MANAGER`). If authentication is missing or token is invalid, return HTTP 401; if role is not `MANAGER`, return HTTP 403 `ForbiddenException`.
  - **Check Existence & State (EX-01, EX-02):** Query `trainer_certificates` table by primary key `id = :certId`. If not found, return HTTP 404 `NotFoundException` (EX-01). If the certificate status is not `PENDING` (already processed), return HTTP 400 `BadRequestException` (EX-02).
  - **Process Rejection Flow (`status = 'REJECTED'`, AF-1):**
    - Validate that `reason` is provided and not empty or whitespace (EX-03).
    - Update certificate record in database: `status = 'REJECTED'`.
    - Trigger `MailService` to dispatch a notification email detailing the rejection reason to the Trainer's registered email.
  - **Process Approval Flow (`status = 'APPROVED'`, Normal Flow):**
    - Enforce qualification accreditation rules (`BR-013` & `BR-014`).
    - Update certificate record: `status = 'APPROVED'` and assign manager identifier `mgr_id = manager.mgr_id` for audit tracking.
    - Trigger `MailService` to dispatch an approval confirmation email and activate verified badges on the Trainer's public profile (`BR-011`).
  - **Return:** Return HTTP 200 OK with operational result `{ success: true, message: '...', certificateId, status }`.
  - **Client UI Update:** Close the verification modal dialog, display success toast notification, and automatically refresh the pending certificates queue table.

---

## 3.55.2.2 Screen Layout

*Figure 55.2: Verify Trainer Certificates Screen (Tab View & Verification Modal)*

The credential verification capabilities are integrated into the Trainer Management screen (`/admin/trainers`), conditionally visible and accessible exclusively to authenticated `MANAGER` users:

- **Tab Navigation Bar (Manager Only):**
  - **Tab 1 - Trainers List:** Comprehensive roster of all personal trainers, search, filters, and full profile inspection (UC-55.3, UC-55.4, UC-55.1).
  - **Tab 2 - Verify Certificates (UC-55.2):** Supplementary credentials queue featuring an indicator badge displaying the live count of items awaiting review (`pendingCerts.length`).
- **Pending Certificates Queue Table (Tab 2):**
  - *Queue Header:* Title "Pending Certificates Queue", descriptive guideline, and a data "Refresh" button with an inline loading spinner.
  - *Data Columns:*
    - Column *Personal Trainer*: Profile photo (Avatar), full name, and email address.
    - Column *Certificate Title*: Name of the supplementary qualification (e.g., ACE Certified Personal Trainer).
    - Column *Issuing Organization*: Accredited issuing institution (e.g., American Council on Exercise).
    - Column *Issuance / Expiry Date*: Official date issued and expiration date (or Permanent).
    - Column *Status*: Soft amber badge indicating "Pending" with a Sparkles icon.
    - Column *Actions*: Emerald bordered action button "Verify" opening the inspection modal.
  - *Empty State:* When no credentials await review, displays an inbox illustration accompanied by "No pending certificates found. All supplementary qualifications have been processed."
- **Certificate Verification Modal Dialog (`VerifyCertificateModal`):**
  - *Modal Header:* Distinct emerald badge icon, title "Verify Trainer Certificate", applicant full name, email, and close button (X).
  - *Credential Summary Grid:* Responsive 4-cell information card: Certificate Name, Issuing Organization, Issue Date, Expiry Date.
  - *Scanned Document Preview:*
    - High-contrast viewport displaying the uploaded original certificate image or PDF scan.
    - Action link "Open Original Image" launching full-resolution document preview in a new browser tab.
  - *Rejection Reason Input Area:* Appears upon clicking the rejection action, presenting a mandatory multiline text area for managerial feedback.
  - *Footer Actions:*
    - "Close" button.
    - "Reject" button (soft red outline) initiating rejection mode.
    - "Approve" button (solid emerald green) confirming instant credential verification.
    - "Confirm Rejection" button (solid red) submitting the rejection decision with the provided explanation.

---

## 3.55.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for manager authentication (`Bearer <token>`, Role: `MANAGER`). |
| `id` | Unique UUID identifier of the target certificate record in `trainer_certificates` (URL path parameter). |
| `status` | Evaluation decision enum: `APPROVED` (Approve) or `REJECTED` (Reject). |
| `reason` | Explanatory rejection narrative (Mandatory when `status` = `REJECTED` per `EX-03`). |

### Validation Rules

- **Active Session:** Must provide a valid, unexpired JWT Bearer Token.
- **Role Authorization Constraint (BR-014):** User role must strictly be `Role.MANAGER`. Administrative (`ADMIN`) accounts or staff roles are prohibited from adjudicating coaching credentials.
- **Decision Value Constraint:** The `status` field must strictly match one of the two allowed enum values: `APPROVED` or `REJECTED`.
- **Existence Constraint (`EX-01`):** Certificate record must exist in the database.
- **State Conflict Constraint (`EX-02`):** Certificate must currently be in `PENDING` status. Redundant updates on already adjudicated certificates are rejected.
- **Rejection Reason Constraint (`EX-03`):** When `status` is `REJECTED`, the `reason` field cannot be null, empty, or composed solely of whitespace.
- **Audit Tracking Constraint (`BR-014`):** System must retrieve and associate the active Manager identifier (`mgr_id`) upon approval.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `success` | Operation execution success indicator (`true`). |
| `message` | Informational result message ("Certificate approved successfully." or "Certificate rejected successfully."). |
| `certificateId` | Unique identifier of the evaluated certificate. |
| `status` | Updated certificate status (`APPROVED` or `REJECTED`). |
