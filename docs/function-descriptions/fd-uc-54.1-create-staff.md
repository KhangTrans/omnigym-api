# 3.54.1 Function: Create Staff (UC-54.1)

## 3.54.1.1 Function Description
- **Interface:** Create Staff Member Modal Dialog (/admin/staff) (UC-54.1) A personnel creation modal dialog integrated within the Staff Management workspace (/admin/staff) for Manager and Admin roles in the OmniGym platform.

## 3.54.1.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 54.1.1: Create Staff Member Modal*

- **Modal Header Bar:** Dialog title ("Create Staff Member"), subtitle description, and modal close "X" button.
- **Personal Information Group:** Form inputs for Full Name *, Staff Code * with "Auto-code" generator button, Email Address *, Phone Number *, Gender dropdown (Male/Female), Date of Birth picker (18 to 65 years old), and Hometown / Province dropdown.
- **Account & System Access Group:** Account Status dropdown (Active / Locked) and "Automatic Password Issuance via Email" information banner explaining that a secure password is auto-generated and emailed per BR-075.
- **Modal Footer Action Buttons:** Footer action controls with secondary "Cancel" button and primary "Create Staff Member" button with processing spinner.
- **Loading State:** Disabled submission button with loading spinner while creating account and dispatching email.
- **Empty / Error State:** Inline validation banner if age violates 18-65 range or duplicate email/phone is detected.

## 3.54.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager or Admin session (Required). |
| FullName | Full legal name of staff member (Required, string 2 - 100 characters). |
| StaffCode | Employee operational code (Optional, alphanumeric format e.g. STF-2026-001). |
| Email | Corporate email address for login (Required, valid email format). |
| Phone | Direct contact telephone number (Required, valid 10-digit format). |
| Gender | Biological gender (Required, enum: MALE, FEMALE). |
| Dob | Date of birth in YYYY-MM-DD (Required, age between 18 and 65 years). |
| Hometown | Place of origin or province (Required, string max 100 characters). |
| Status | Initial account status (Optional, enum: ACTIVE, LOCKED, default ACTIVE). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 201). |
| Message | Success confirmation message string. |
| Staff_id | Newly created staff account UUID identifier (UUID v4). |
| StaffCode | Assigned employee code. |
| FullName | Staff member full legal name. |
| Email | Corporate login email address. |
| Phone | Contact telephone number. |
| Gender | Biological gender (MALE, FEMALE). |
| Dob | Date of birth in ISO 8601 string. |
| Hometown | Hometown province name. |
| Status | Account operational status (ACTIVE). |
| CreatedAt | Creation timestamp in ISO 8601. |
