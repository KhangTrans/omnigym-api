# 3.44.2 Function: View Certificates Detail (UC-44.2)

## 3.44.2.1 Function Description

- **Interface:** Web Page (`/trainer/profile`) — Certificate Detail Modal.
- **Data Processing Overview:**
  - Receive: Accept request to view details of a professional certificate (`GET /api/trainers/certificates/:id`) along with JWT Bearer Token in `Authorization` header and path parameter `id` (`certId`).
  - Validate: Authenticate active session via `JwtAuthGuard`, check role permissions via `RolesGuard` (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`), and extract user identifier `userId` (`sub`) from token payload.
  - Check Existence: Query `trainer_certificates` table by primary key `id = :certId` including linked `managers` relation. If not found, return HTTP 404 `NotFoundException` (EX-01).
  - Check Ownership: Verify credential ownership `cert.trainerId === userId` (or verify requester holds Manager privileges). If the certificate belongs to another trainer, return HTTP 403 `ForbiddenException` (EX-02).
  - Map & Format: Package certificate data including credential title (`name`), issuing organization (`issuer`), scan image URL (`certificateUrl`), issue date (`issueDate`), expiration date (`expiryDate`), review status (`status`), and evaluator details (`reviewedBy`) conforming to `BR-013` and `BR-014`.
  - Return: Return `TrainerCertificateDto` object with HTTP 200 OK response.

---

## 3.44.2.2 Screen Layout

*Figure 44.2: Certificate Detail Modal*

The modal window provides a comprehensive view of the credential metadata and full-resolution document scan:

- **Modal Header:** Title "Certificate & Credential Details" with close icon button (X).
- **Certificate Document Preview Panel (Left Column):**
  - High-resolution preview frame displaying the document scan while preserving original aspect ratio.
  - Hover actions: "Enlarge" button (opens full-screen Lightbox) and "Open Original" button (opens original file in new Cloudinary tab).
  - Empty state: Displays document placeholder if no file is attached.
- **Certificate Metadata & Verification Panel (Right Column):**
  - **Certificate Title (`name`):** Prominently displays credential title (e.g., NASM Certified Personal Trainer).
  - **Issuing Body (`issuer`):** Accredited organization granting the certificate (e.g., National Academy of Sports Medicine).
  - **Issue Date (`issueDate`) & Validity (`expiryDate`):** Clear display of issue date and expiration date (or "No Expiration").
  - **Verification Status Box:**
    - `APPROVED` Status: Emerald green panel with "Verified & Accredited" badge (BR-011) along with reviewer information.
    - `PENDING` Status: Amber panel with "Awaiting Evaluation" badge (BR-014) — advising that the credential is under review by gym management.
    - `REJECTED` Status: Red panel with "Does Not Meet Standards" badge (BR-013) — advising that scan clarity was insufficient or credential did not meet accreditation criteria.
- **Modal Footer:** "Close" button to dismiss dialog and return to trainer profile view.

---

## 3.44.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for trainer session authentication. |
| `id` | Unique UUID of the certificate requested for inspection. |

### Validation Rules

- **Active Session:** Must provide a valid, unexpired JWT Bearer Token belonging to `TRAINER` (or `MANAGER`, `SYSTEM_ADMIN`).
- **Certificate Existence (EX-01):** The certificate record corresponding to `certId` must exist in `trainer_certificates`.
- **Ownership Constraint (EX-02):** Trainers can only inspect detailed certificate records belonging to their own account.
- **Accreditation Criteria (BR-013):** Certificates must originate from recognized professional bodies to be approved.
- **Management Verification Policy (BR-014):** Newly added certificates remain `PENDING` until evaluated directly by gym management.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `id` | Unique UUID of the certificate. |
| `name` | Title of the professional credential (`certificate_name`). |
| `issuer` | Name of issuing accredited organization (`issuing_org`). |
| `certificateUrl` | Cloud storage URL of the uploaded image/scan file. |
| `issueDate` | Official issuance date. |
| `expiryDate` | Expiration date of the certificate (null if perpetual). |
| `status` | Review status (`PENDING`, `APPROVED`, `REJECTED`). |
| `reviewedBy` | Full name of the Manager who evaluated and approved the certificate (if available). |
