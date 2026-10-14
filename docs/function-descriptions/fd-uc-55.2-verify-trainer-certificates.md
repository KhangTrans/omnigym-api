# 3.55.2 Function: Verify Trainer Certificates (UC-55.2)

## 3.55.2.1 Function Description

- **Interface:** Management Dashboard Interface (Web Admin / Manager Portal - Trainer Management Screen: `/admin/trainers`)
- **Data Processing Overview:**
  - Authenticate active session and enforce role authorization (strictly restricted to accounts with the `MANAGER` role).
  - **1. Retrieve Queue of Pending Supplementary Certificates (`GET /api/trainers/admin/certificates/pending`):**
    - System queries records in the `trainer_certificates` table satisfying two strict business constraints:
      - Certificate review status is `status = PENDING`.
      - The owning Trainer is an actively onboarded staff member (`trainer.approval_status = APPROVED`).
    - Joins Trainer profile data (`fullName`, `email`, `avatarUrl`, `specialization`) to render comprehensive candidate information on the verification table.
  - **2. Adjudicate Credential Decision (`PATCH /api/trainers/admin/certificates/:id/verify`):**
    - Receive certificate unique identifier (`id`) from URL path parameters and decision payload (`status`: `APPROVED` or `REJECTED`, along with `reason` when rejected).
    - Validate existence of the certificate record in the database (`EX-01`). If not found, abort processing and throw `NotFoundException`.
    - Check current review state (`EX-02`). If the credential is no longer in `PENDING` status (already approved or rejected), prevent redundant processing and throw `BadRequestException`.
    - **Rejection Flow (status = REJECTED - AF-1):**
      - Enforce mandatory rejection explanation (`EX-03`). If missing or containing only whitespace, throw `BadRequestException`.
      - Update certificate status to `status = REJECTED` in the `trainer_certificates` table.
      - Automatically dispatch a formal rejection notice email detailing reasons to the Trainer's registered email via `MailService`.
    - **Approval Flow (status = APPROVED - Normal Flow):**
      - Enforce qualification accreditation rules (`BR-013` & `BR-014`).
      - Update certificate record to `status = APPROVED` and persist the evaluator Manager identifier (`mgr_id = manager.mgr_id`) for audit tracking (`BR-014`).
      - Automatically dispatch a congratulations and credential activation notification email to the Trainer via `MailService`.
      - Publicly display verified badge on the Trainer's profile (`BR-011`).
    - Return operational success payload, dismiss the verification modal dialog, and trigger an automatic refresh of the pending credentials queue.

---

## 3.55.2.2 Screen Layout

*Figure 55.2: Verify Trainer Certificates Screen (Tab View & Verification Modal)*

The credential verification capabilities are integrated directly into the Trainer Management view (`/admin/trainers`), conditionally visible only to authenticated `MANAGER` users:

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

**1. Query Pending Certificates (`GET /api/trainers/admin/certificates/pending`):**
- Headers: `Authorization: Bearer <JWT_Token>` (Role: `MANAGER`).

**2. Verify Certificate Decision (`PATCH /api/trainers/admin/certificates/:id/verify`):**

| Data Name | Description |
| :--- | :--- |
| `id` | Unique UUID identifier of the target certificate record in `trainer_certificates` |
| `status` | Evaluation decision: `APPROVED` (Approve) or `REJECTED` (Reject) |
| `reason` | Explanatory rejection narrative (Mandatory when `status` = `REJECTED` per `EX-03`) |

### Validation Rules

- Request must carry a valid, unexpired JWT Bearer Token.
- Role authorization constraint: User role must strictly be `Role.MANAGER`. Administrative (`ADMIN`) accounts or other roles are prohibited.
- Decision constraint: The `status` field must strictly match one of the two allowed enum values: `APPROVED` or `REJECTED`.
- Existence constraint (`EX-01`): Certificate record must exist in the database.
- State conflict constraint (`EX-02`): Certificate must currently be in `PENDING` status. Redundant updates on already adjudicated certificates are rejected.
- Rejection reason constraint (`EX-03`): When `status` is `REJECTED`, the `reason` field cannot be null, empty, or composed solely of whitespace.
- Audit tracking constraint (`BR-014`): System must retrieve and associate the active Manager identifier (`mgr_id`) upon approval.

### Output Data

**1. Pending Queue Response Payload:**
- Returns an array of certificate objects containing: `id`, `certificateName`, `issuingOrg`, `certificateUrl`, `issueDate`, `expiryDate`, `status`, and linked Trainer object (`id`, `fullName`, `email`, `phone`, `avatarUrl`, `specialization`).

**2. Verification Outcome Response Payload:**

| Data Name | Description |
| :--- | :--- |
| `success` | Operation execution success indicator (`true`) |
| `message` | Informational result message ("Certificate approved successfully." or "Certificate rejected successfully.") |
| `certificateId` | Unique identifier of the evaluated certificate |
| `status` | Updated certificate status (`APPROVED` or `REJECTED`) |
