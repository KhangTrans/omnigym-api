# 3.44.1 Function: View Certificates List (UC-44.1)

## 3.44.1.1 Function Description

- **Interface:** Web Page (`/trainer/profile`) — Trainer Profile Screen (Section: Professional Certificates & Credentials).
- **Data Processing Overview:**
  - Receive: Accept request to retrieve certificates list (`GET /api/trainers/certificates` or integrated within `GET /api/trainers/profile`) along with JWT Bearer Token in `Authorization` header.
  - Validate: Authenticate active session via `JwtAuthGuard`, check role permissions via `RolesGuard` (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`), and extract `userId` (`sub`) from token payload.
  - Check Existence: Verify existence of the Trainer in the `trainers` table by `userId`. If not found, return HTTP 404 `NotFoundException` (EX-01).
  - Query Data: Query all certificate records of the trainer from the `trainer_certificates` table matching `trainerId = :userId`, ordered descending by issue date (`issue_date DESC`).
  - Map & Format: Format certificates list including certificate name (`certificate_name`), issuing authority (`issuing_org`), issue date (`issue_date`), expiration date (`expiry_date`), document image scan URL (`certificate_url`), and approval status (`status`: `PENDING`, `APPROVED`, `REJECTED`) according to `BR-011`.
  - Return: Encapsulate list into array `TrainerCertificateDto[]` and return HTTP 200 OK response.

---

## 3.44.1.2 Screen Layout

*Figure 44.1: View Certificates List Section*

The "Professional Certificates & Credentials" section displays all fitness credentials belonging to the trainer:

- **Section Header:** Section title "Professional Certificates & Credentials" displaying total certificate count.
- **Certificate Item Card:** Each credential is displayed within a clean card container:
  - **Certificate Thumbnail:** Scaled thumbnail preview of the certificate scan. Features hover zoom overlay and magnifying glass icon; clicking opens full-screen Lightbox view.
  - **Certificate Title:** Bold certificate title (e.g., NASM Certified Personal Trainer). The summary card omits issuing body and dates to preserve clean visual layout (detailed view available via UC-44.2).
  - **Quick Actions:** "View Detail" button (opens UC-44.2 detail modal), "Enlarge" button (opens Lightbox), and "Open Original" link (opens file in new Cloudinary tab).
  - **Status Badge:** Visual status badge following standard design language:
    - Green "Verified" Badge (`APPROVED`): Certificate verified by Gym Management and visible on public profile (BR-011).
    - Amber "Under Review" Badge (`PENDING`): Certificate awaiting evaluation by gym management.
    - Red "Rejected" Badge (`REJECTED`): Certificate did not meet verification standards.
- **Empty State:** Displayed when no credentials have been uploaded, showing badge icon, "No certificates in profile yet" message, and gym accreditation guidelines.

---

## 3.44.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for trainer session authentication. |

### Validation Rules

- **Active Session:** Must provide a valid, unexpired JWT Bearer Token belonging to `TRAINER` (or `MANAGER`, `SYSTEM_ADMIN`).
- **Authorization Scope (EX-01):** Trainers can only query and view certificates belonging to their own account.
- **Existence Check (EX-02):** Trainer record corresponding to `userId` (`sub`) must exist in the database.
- **Verification Status Rule (BR-014, BR-011):** Certificates are rendered accurately according to actual review status (`PENDING`, `APPROVED`, `REJECTED`). Only management-approved certificates (`APPROVED`) bear the public "Verified" badge.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `[].id` | Unique UUID of the certificate. |
| `[].name` | Title of the professional credential (`certificate_name`). |
| `[].issuer` | Name of accredited issuing authority (`issuing_org`). |
| `[].certificateUrl` | Cloud storage URL of the uploaded image/scan file. |
| `[].issueDate` | Official issuance date (ISO date format). |
| `[].expiryDate` | Expiration date of the certificate (if applicable, or null). |
| `[].status` | Current review status (`PENDING`, `APPROVED`, `REJECTED`). |
