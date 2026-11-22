# 3.54.4 Function: View Staff Detail (UC-54.4)

## 3.54.4.1 Function Description
- **Interface:** Staff Member Details Modal Dialog (/admin/staff) (UC-54.4) A personnel profile modal dialog integrated within the Staff Management workspace (/admin/staff) for Manager and Admin roles in the OmniGym platform.

## 3.54.4.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 54.4.1: Staff Member Details Modal*

- **Modal Header Bar:** Dialog title ("Staff Member Details"), staff full name subtitle, and close "X" button.
- **Staff Profile Identity Card:** Initials avatar, Staff Full Name, Staff Code badge, and Corporate Email address.
- **Personal Information Panel:** Information fields displaying Full Name, Staff Code, Official Email, Phone Number, Gender, Date of Birth, and Hometown / Province.
- **Account & System Access Panel:** Information fields displaying Registration Date and Account Status badge (Active/Locked).
- **Modal Footer Action Buttons:** Footer action controls with secondary "Close" button and primary "Edit Information" button (Pencil icon) opening edit modal.
- **Loading State:** Centered spinning loader icon while retrieving detailed staff records.
- **Empty / Error State:** Error alert dialog if staff ID does not exist in the database.

## 3.54.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager or Admin session (Required). |
| Id | Target staff UUID identifier passed as URL path parameter (Required, UUID v4). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Staff_id | Staff record unique identifier (UUID v4). |
| StaffCode | Official employee identification code. |
| FullName | Staff member full legal name. |
| Email | Corporate login email address. |
| Phone | Direct contact telephone number. |
| Gender | Biological gender (MALE, FEMALE). |
| Dob | Date of birth formatted in ISO 8601 string. |
| Hometown | Hometown or province of origin. |
| AvatarUrl | Profile picture CDN image URL. |
| Status | Account operational status (ACTIVE, LOCKED). |
| CreatedAt | Account registration timestamp in ISO 8601. |
