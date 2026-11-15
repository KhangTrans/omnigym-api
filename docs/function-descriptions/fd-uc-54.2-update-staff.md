# 3.54.2 Function: Update Staff (UC-54.2)

## 3.54.2.1 Function Description
- **Interface:** Update Staff Member Modal Dialog (/admin/staff) (UC-54.2) A personnel modification modal dialog integrated within the Staff Management workspace (/admin/staff) for Manager and Admin roles in the OmniGym platform.

## 3.54.2.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 54.2.1: Update Staff Member Modal*

- **Modal Header Bar:** Dialog title ("Update Staff Member"), staff member name subtitle, and close "X" button.
- **Personal Information Group:** Pre-filled form inputs: Full Name *, Staff Code *, Email Address *, Phone Number *, Gender dropdown, Date of Birth picker, and Hometown / Province selector.
- **Account & Access Group:** Account Status selector (Active / Locked).
- **Modal Footer Action Buttons:** Footer action controls with secondary "Cancel" button and primary "Save Changes" submission button.
- **Loading State:** Disabled action buttons with loading spinner during modification persistence.
- **Empty / Error State:** Inline validation error message if required fields are missing or phone format is invalid.

## 3.54.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager or Admin session (Required). |
| Id | Target staff UUID identifier passed as URL path parameter (Required, UUID v4). |
| FullName | Updated full legal name (Required, string 2 - 100 characters). |
| StaffCode | Updated employee code (Optional, alphanumeric string). |
| Email | Updated corporate login email address (Required, valid email format). |
| Phone | Updated contact telephone number (Required, valid 10-digit format). |
| Gender | Updated biological gender (Required, enum: MALE, FEMALE). |
| Dob | Updated date of birth (Required, age 18 to 65 years). |
| Hometown | Updated hometown or province (Required, string max 100 characters). |
| Status | Updated account operational status (Required, enum: ACTIVE, LOCKED). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Staff_id | Staff account unique identifier (UUID v4). |
| FullName | Updated full legal name. |
| StaffCode | Updated employee code. |
| Email | Updated corporate email address. |
| Phone | Updated telephone number. |
| Gender | Updated biological gender. |
| Dob | Updated date of birth in ISO 8601. |
| Hometown | Updated hometown province. |
| Status | Updated operational status (ACTIVE, LOCKED). |
