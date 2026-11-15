# 3.59.2 Function: Update Manager (UC-59.2)

## 3.59.2.1 Function Description
- **Interface:** Update Manager Account Modal Dialog (/admin/managers) (UC-59.2) A supervisor profile modification modal dialog integrated within the Manager Management workspace (/admin/managers) for the Admin role in the OmniGym platform.

## 3.59.2.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 59.2.1: Update Manager Account Modal*

- **Modal Header Bar:** Dialog title ("Update Manager Account"), manager name subtitle, and close "X" button.
- **Profile Information Form Group:** Pre-filled form inputs: Full Name *, Manager Code *, Official Email *, Phone Number *, Gender dropdown, Date of Birth picker, and Hometown / Province selector.
- **Account Status Form Group:** Account Status dropdown (Active / Locked).
- **Modal Footer Action Buttons:** Footer action controls with secondary "Cancel" button and primary "Save Changes" submission button.
- **Loading State:** Disabled action buttons with loading spinner during modification persistence.
- **Empty / Error State:** Inline validation error banner if email format or phone number format is invalid.

## 3.59.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Admin session (Required). |
| Id | Target manager UUID identifier passed as URL path parameter (Required, UUID v4). |
| FullName | Updated full legal name (Required, string 2 - 100 characters). |
| ManagerCode | Updated employee code (Required, alphanumeric format). |
| Email | Updated official corporate email (Required, valid email format). |
| Phone | Updated contact telephone number (Optional, valid mobile format). |
| Gender | Updated biological gender (Required, enum: MALE, FEMALE). |
| Dob | Updated date of birth (Required, age 18 to 65 years). |
| Hometown | Updated hometown or province (Required, string max 100 characters). |
| Status | Updated operational account status (Required, enum: ACTIVE, LOCKED). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Mgr_id | Manager record unique identifier (UUID v4). |
| ManagerCode | Updated manager employee code. |
| FullName | Updated full legal name. |
| Email | Updated corporate email address. |
| Phone | Updated contact telephone number. |
| Gender | Updated biological gender. |
| Dob | Updated date of birth in ISO 8601. |
| Hometown | Updated hometown province. |
| Status | Updated operational status (ACTIVE, LOCKED). |
