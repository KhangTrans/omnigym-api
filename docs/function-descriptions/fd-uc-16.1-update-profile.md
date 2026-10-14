# 3.16.1 Function: Update Profile (UC-16.1)

## 3.16.1.1 Function Description
- **Primary Actor:** Customer, Staff, Manager, Admin
- **Interface:** 
  - Member / Customer Profile Screen (`/profile`): Web portal interface for Customers and Members.
  - Administration / Staff Profile Screen (`/admin/profile`): Administration dashboard interface for Staff, Managers, and Admins displaying employee code (`staffCode`), shift information, and password change controls.
- **Data Processing Overview:**
  - Receive and verify the active JWT Bearer Token in the HTTP Authorization header from the authenticated user (`Customer`, `Staff`, `Trainer`, `Manager`, `Admin`) to extract `userId`.
  - Check the user account status in the database (`status = ACTIVE`). If the account does not exist or is in an inactive/locked status (`LOCKED`), reject the request and return the appropriate error response.
  - Receive profile update payload: Full Name (`fullName`), Phone Number (`phone`), Date of Birth (`dob`), Gender (`gender`), Address (`address`), Health Notes (`health_notes`), Specialization (`specialization`), Bio (`bio`), or Avatar Image data (`avatar` / `avatarUrl`).
  - Validate input payload data integrity (ValidationPipe): valid Vietnamese phone format (`/^(0|\+84)[3|5|7|8|9][0-9]{8}$/`), maximum string lengths, ISO date format (YYYY-MM-DD), and gender enum values (`MALE`, `FEMALE`).
  - Enforce phone number uniqueness (BR-002, Exception EX-02): When the user changes their phone number, query the database to verify that the new number is not in use by any other account. If a duplicate is detected, reject the update and return a Duplicate Phone Number error.
  - Process avatar image upload (BR-016, Exception EX-03): When an avatar file or Base64 Data URI is uploaded, validate allowed MIME types (JPG, PNG, WEBP) and maximum file size (<= 5 MB). Generate a secure signature and upload the file to Cloudinary to obtain the `secure_url`.
  - Execute atomic database transaction (`prisma.$transaction`): Synchronously update the shared `Account` table (`phone`, `avatarUrl`) and update role-specific attributes in the corresponding subtype table based on ISA inheritance (`Customer`: `fullName`, `gender`, `dob`, `address`, `health_notes`; `Staff`: `fullName`; `Trainer`: `fullName`, `specialization`, `bio`; `Manager`: `fullName`; `SystemAdmin`: `fullName`).
  - Return HTTP 200 OK response with a success confirmation message and the fully updated profile object to the client.

## 3.16.1.2 Screen Layout

### 1. Member / Customer Profile Screen (`/profile`)

*Figure 16.1a: Member Profile Update Screen*

The interface consists of a profile header banner and a functional tab navigation bar (Personal Information, Security & Password, Notifications, Membership Packages). The Personal Information tab features a user profile card and a detailed input form arranged in a 2-column responsive grid:

- **Profile Header Banner:** Displays the user avatar, official full name, verified email badge, and primary address. The banner maintains confirmed data from the database (`savedProfile`) and synchronizes only after the user clicks "Save Changes" and the server confirms success.
- **Avatar Frame:** Circular avatar preview with hover overlay and camera icon button, allowing the user to select or upload a new photo (JPG, PNG, WEBP, up to 5 MB).
- **Full Name:** Text input field allowing the user to inspect and edit their full name.
- **Email Address:** Disabled text input field displaying the account email address with a green "VERIFIED" badge to maintain authentication integrity.
- **Phone Number:** Telephone input field for updating contact phone number, featuring regex format validation and uniqueness check.
- **Date of Birth:** Date picker input field allowing members to select their date of birth in DD/MM/YYYY format.
- **Gender:** Select dropdown menu with options (`Male` / `Female`).
- **Address:** Text input field for residential or mailing address.
- **Health Notes (Customer specific):** Multiline text area allowing members to share medical history, physical injuries, or workout considerations.
- **Specialization & Bio (Trainer specific):** Specialization text input and biography text area for trainers to update background and coaching philosophy.
- **Status Alert Box:** Alert banner displaying processing state or detailed validation error messages.
- **"Save Changes" Button:** Primary action button triggering profile submission, displaying an inline loading spinner while processing.
- **Success Toast Notification:** Floating toast notification in the corner confirming successful profile or avatar update.

---

### 2. Administration / Staff Profile Screen (`/admin/profile`)

*Figure 16.1b: Staff Administration Profile Screen*

A dedicated management dashboard view optimized for Staff, Receptionists, and Facility Managers:

- **Staff Identity Card (Header Banner):** Displays staff avatar with camera upload button, official saved name, role badge ("Receptionist" / "Facility Manager" / "System Admin"), Staff Code (`staffCode`), Manager Code (`managerCode`), verified email, and assigned branch phone.
- **Section Tab Toggle:** Switch between "Staff Information" and "Security & Password".
- **Staff Full Name Input:** Text input allowing staff to update their display name for duty rosters and attendance logs.
- **Contact Phone Input:** Phone input field for duty contact number with system-wide uniqueness verification.
- **Login Email & Identification Code:** Read-only disabled fields with "VERIFIED" badge preventing unauthorized alterations.
- **Change Password Form:** Input fields for Current Password, New Password, and Confirm Password with visibility toggle buttons.
- **"Save Profile Information" Button:** Primary action button persisting staff profile modifications.

## 3.16.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `fullName` | Full legal name of the user (Customer, Staff, Trainer, Manager, Admin) (up to 100 characters) |
| `phone` | Contact phone number (up to 20 characters, standard Vietnamese mobile format) |
| `dob` | Date of birth in ISO format (YYYY-MM-DD, for Customer role) |
| `gender` | Gender identifier (`MALE` or `FEMALE`, for Customer role) |
| `address` | Residential or mailing address (up to 255 characters) |
| `avatarUrl` / `avatar` | Base64 Data URI string or secure cloud URL of the new avatar image |
| `health_notes` | Health notes and physical considerations (for Customer role) |
| `specialization` | Coaching specialization areas (for Trainer role, up to 100 characters) |
| `bio` | Narrative biography of coaching experience (for Trainer role) |

### Validation Rules

- **Active Session Rule:** Request must carry a valid JWT Bearer Access Token; the account must exist and have an `ACTIVE` status.
- **Full Name Validation:** Must be a string with maximum length not exceeding 100 characters.
- **Phone Number Format:** Must conform to standard Vietnamese mobile format: `/^(0|\+84)[3|5|7|8|9][0-9]{8}$/`.
- **Phone Uniqueness (BR-002, EX-02):** The updated phone number must not duplicate any other account's phone number across the database (`accounts.phone`).
- **Date of Birth Validation:** Must be a valid date string in ISO format (YYYY-MM-DD).
- **Gender Validation:** Must be one of the two allowed enum values: `MALE` or `FEMALE`.
- **Address Validation:** String length must not exceed 255 characters.
- **Avatar Media Constraints (BR-016, EX-03):** Uploaded avatar files must be in JPG, PNG, or WEBP format with file size not exceeding 5 MB.
- **ISA Transactional Integrity:** Updates must execute atomically across the shared `Account` table and corresponding role subtype tables (`Customer`, `Staff`, `Manager`, `SystemAdmin`).

### Output Data

| Data Name | Description |
| :--- | :--- |
| `message` | Informational success message (e.g., "Personal profile updated successfully.") |
| `profile` | Complete updated user profile object (`id`, `email`, `phone`, `fullName`, `avatarUrl`, `status`, `role`, and role-specific attributes: `gender`, `dob`, `address`, `health_notes`, `customerCode`, `staffCode`, `specialization`, `bio`...) |
| `avatarUrl` | Secure Cloudinary image URL after successful avatar upload |
