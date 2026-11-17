# 3.59.1 Function: Create Manager (UC-59.1)

## 3.59.1.1 Function Description
- **Interface:** Create Manager Account Modal Dialog (/admin/managers) (UC-59.1) A supervisor account creation modal dialog integrated within the Manager Management workspace (/admin/managers) for the Admin role in the OmniGym platform.

## 3.59.1.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 59.1.1: Create Manager Account Modal*

- **Modal Header Bar:** Dialog title ("Create Manager Account"), subtitle ("Account Profile Information"), and modal close "X" button.
- **Profile Information Form Group:** Form inputs for Full Name *, Email Address * (auto-lowercased), Phone Number *, Gender dropdown (Male/Female), Date of Birth picker (18 to 65 years old), and Hometown / Province selector.
- **Temporary Password Policy Callout:** Notice informing Admin that a secure temporary login password will be generated and dispatched directly to the manager email per BR-075.
- **Modal Footer Action Buttons:** Footer action controls with secondary "Cancel" button and primary "Create Manager" button with processing spinner.
- **Loading State:** Disabled action buttons with loading spinner during account generation and credential dispatch.
- **Empty / Error State:** Inline validation error message if age is under 18 or over 65, or if email/phone duplicate exists.

## 3.59.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Admin session (Required). |
| FullName | Full legal name of the manager (Required, string 2 - 100 characters). |
| Email | Official corporate email address (Required, valid email format). |
| Phone | Direct contact telephone number (Required, valid Vietnam mobile format). |
| Gender | Biological gender (Required, enum: MALE, FEMALE). |
| Dob | Date of birth in YYYY-MM-DD (Required, age 18 to 65 years). |
| Hometown | Hometown province of origin (Required, string max 100 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 201). |
| Message | Success confirmation message string. |
| Mgr_id | Newly created manager account UUID identifier (UUID v4). |
| ManagerCode | Assigned manager employee code. |
| FullName | Manager full legal name. |
| Email | Corporate login email address. |
| Phone | Contact telephone number. |
| Gender | Biological gender (MALE, FEMALE). |
| Dob | Date of birth in ISO 8601 string. |
| Hometown | Hometown province name. |
| Status | Initial account status (ACTIVE). |
| CreatedAt | Creation timestamp in ISO 8601. |
