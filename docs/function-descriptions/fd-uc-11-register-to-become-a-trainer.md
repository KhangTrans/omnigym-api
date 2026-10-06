# 3.11 Function: Register To Become a Trainer (UC-11)

## 3.11.1 Function Description
- **Primary Actor:** Guest (Prospective Trainer Applicant)
- **Secondary Actor:** Manager (Gym Manager reviewing application - UC-55.1)
- **Interface:** Web Portal Trainer Application Screen (`/dang-ky-pt` or `/become-trainer`)
- **Data Processing Overview:**
  - Receive application profile submission from the client (`POST /api/trainers/register`), including: Full Name (`fullName`), Email Address (`email`), Phone Number (`phone`), Initial Password (`password`), Portrait Avatar URL (`avatarUrl`), Citizen ID Number (`identity_number`), Front Citizen ID Image (`identity_card_front`), Back Citizen ID Image (`identity_card_back`), Specialization (`specialization`), Practical Experience Years (`experience_years`), Bio Narrative (`bio`), and Attached Professional Fitness Certificates (`certificates`).
  - Validate input payload data integrity (ValidationPipe): standard RFC email format, valid Vietnamese phone number format (`/^(0|\+84)[3|5|7|8|9][0-9]{8}$/`), minimum password length of 6 characters, and non-negative experience years.
  - Enforce business rules and onboarding policies:
    - **BR-013 (Trainer Onboarding):** The applicant must attach at least one valid accredited fitness certificate (`certificates.length >= 1`).
    - **BR-014 (Certificate Verification):** All newly submitted certificates are assigned an initial `PENDING` status awaiting review.
    - **BR-100 (Application Confirmation Notification):** System automatically sends an application acknowledgment confirmation email to the applicant's email address.
  - Enforce unique identifier constraints (EX-03): Query the database to verify whether the submitted email address or phone number already exists on any active account. If duplicate records exist, reject the submission and throw `ConflictException`.
  - Execute atomic database transaction (`prisma.$transaction`):
    - Hash the account password securely using `bcryptjs` (salt rounds = 10).
    - Provision an `Account` record with `email`, `phone`, `passwordHash`, `avatarUrl`, and `status = ACTIVE`.
    - Provision a linked `Trainer` record with `id = account.id`, `fullName`, `specialization`, `experience_years`, `bio`, `identity_number`, `identity_card_front`, `identity_card_back`, and `approval_status = PENDING`.
    - Batch insert credential records into the `TrainerCertificate` table with `trainerId = account.id` and `status = PENDING`.
  - Dispatch automated application confirmation notification email via `MailService` to the applicant's registered email, stating that the application is under `PENDING` review with an estimated response timeframe (3 - 5 business days).
  - Return HTTP 201 Created response along with the newly created applicant record and confirmation message to the client.

---

## 3.11.2 Screen Layout

*Figure 11: Register To Become a Trainer Screen (Trainer Application Page)*

The interface features an introductory career banner followed by a structured application form organized into four intuitive sections:

- **Hero Header Banner:** Header displaying "Join OmniGym's Professional Personal Trainer Team", briefly summarizing career benefits, work environment, and application review process.
- **Section 1 - Personal & Account Credentials:**
  - Full Name: Required text input field (`fullName`).
  - Email Address: Required email input field (`email`), validating format and checking duplicates.
  - Phone Number: Required telephone input field (`phone`).
  - Account Password: Required password input field (`password`) with show/hide toggle button, minimum 6 characters.
  - Portrait Photo (`avatarUrl`): Upload frame or direct input field for applicant's clear front-facing portrait photograph.
- **Section 2 - Citizen Identification (CCCD / ID Card):**
  - Citizen ID Number: 12-digit national identification number input field (`identity_number`).
  - Front ID Card Photo: Upload frame for the front side of the national citizen ID card (`identity_card_front`).
  - Back ID Card Photo: Upload frame for the back side of the national citizen ID card (`identity_card_back`).
- **Section 3 - Professional Background & Coaching Experience:**
  - Coaching Specialization: Text input for key training specialties (`specialization`).
  - Experience Years: Integer numeric input field (`experience_years`), minimum value 0.
  - Biography / Self Introduction: Multiline text area (`bio`) for coaching philosophy, background, and achievements.
- **Section 4 - Credentials & Fitness Certificates (BR-013):**
  - Drag-and-drop or file picker upload container supporting JPG, PNG, WEBP, and PDF up to 5 MB per file.
  - For each certificate added:
    - Certificate Name (`certificate_name`): e.g., "NASM Certified Personal Trainer".
    - Issuing Organization (`issuingOrg`): e.g., "National Academy of Sports Medicine".
    - Issue Date (`issueDate`): Date picker.
    - Expiry Date (`expiryDate`): Date picker (optional).
    - "Remove Certificate" button: Allows removing an attached credential before final submission.
  - "+ Add Another Certificate" button: Enables attaching multiple credential files.
- **"Submit Application" Button:** Primary submission button triggering application upload, automatically showing a loading spinner while processing.
- **Success Notification Modal / Alert:** Displayed upon successful submission, congratulating the candidate and advising them to check their email for review updates.

---

## 3.11.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `fullName` | Full legal name of the Trainer applicant. |
| `email` | Contact email address used as primary account login identifier. |
| `phone` | Personal contact phone number of the applicant. |
| `password` | Account authentication password (minimum 6 characters). |
| `specialization` | Primary training specialization fields (Weight Loss, Hypertrophy, Calisthenics...). |
| `experience_years` | Practical personal training experience in years (default 0). |
| `bio` | Narrative bio summarizing coaching philosophy, background, and achievements. |
| `certificates` | List of attached fitness credentials (minimum 1 valid certificate). |
| `certificates[].certificate_name` | Title/Name of the fitness credential or certificate. |
| `certificates[].issuingOrg` | Accredited institution issuing the credential (NASM, ACE, FISAF...). |
| `certificates[].certificate_url` | Cloud storage URL of the uploaded certificate image/document scan. |
| `certificates[].issueDate` | Official credential issuance date (YYYY-MM-DD). |
| `certificates[].expiryDate` | Credential expiration date if applicable (YYYY-MM-DD). |

### Validation Rules
- **BR-013 (Accredited Certificate Constraint):** The `certificates` array must contain at least 1 valid certificate.
- **Email Format:** Email must conform to standard RFC email format.
- **Phone Number Format:** Phone number must conform to valid Vietnamese mobile standard (`10 digits, starting with 0 or +84`).
- **Password Length:** Password must be at least 6 characters in length.
- **Unique Constraint (EX-03):** Email address and phone number must not already exist in the `Account` table.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `message` | Confirmation message stating application receipt and advising applicant to check email. |
| `data.trainerId` | Unique identifier of the newly provisioned Trainer account. |
| `data.fullName` | Full name of the applicant. |
| `data.email` | Registered applicant email address. |
| `data.phone` | Registered applicant phone number. |
| `data.approval_status` | Initial application review status (`PENDING`). |
| `data.certificatesCount` | Total count of certificates successfully received with the application. |
