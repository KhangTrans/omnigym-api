# 3.59.4 Function: View Manager Detail (UC-59.4)

## 3.59.4.1 Function Description
- **Interface:** Manager Profile Details Modal Dialog (/admin/managers) (UC-59.4) A supervisory profile modal dialog integrated within the Manager Management workspace (/admin/managers) for the Admin role in the OmniGym platform.

## 3.59.4.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 59.4.1: Manager Profile Details Modal*

- **Modal Header Bar:** Dialog title ("Manager Details"), manager full name subtitle, and modal close "X" button.
- **Manager Identity Card:** Initials avatar, Manager Full Name, Manager Code badge, and Corporate Email address.
- **Personal Information Panel:** Information fields displaying Full Name, Manager Code, Official Email, Phone Number, Gender, Date of Birth, and Hometown / Province.
- **Access & Operations Scope Panel:** Information fields displaying Assigned Scope ("Facility Operations, Staff Oversight & Gym Management"), Created Date, and Account Status badge (Active/Locked).
- **Modal Footer Action Buttons:** Footer action controls with secondary "Close" button and primary "Edit Information" button (Pencil icon) opening edit modal.
- **Loading State:** Centered spinning loader icon while retrieving detailed manager records.
- **Empty / Error State:** Error alert dialog if manager ID does not exist in the database.

## 3.59.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Admin session (Required). |
| Id | Target manager UUID identifier passed as URL path parameter (Required, UUID v4). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Mgr_id | Manager record unique identifier (UUID v4). |
| ManagerCode | Official manager identification code. |
| FullName | Manager member full legal name. |
| Email | Corporate login email address. |
| Phone | Direct contact telephone number. |
| Gender | Biological gender (MALE, FEMALE). |
| Dob | Date of birth formatted in ISO 8601 string. |
| Hometown | Hometown or province of origin. |
| Status | Account operational status (ACTIVE, LOCKED). |
| CreatedAt | Account registration timestamp in ISO 8601. |
