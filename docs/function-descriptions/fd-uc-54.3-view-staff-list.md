# 3.54.3 Function: View Staff List (UC-54.3)

## 3.54.3.1 Function Description
- **Interface:** Staff Management Workspace Screen (/admin/staff) (UC-54.3) A centralized front-desk personnel directory screen integrated within the Administration Portal (/admin/staff) for Manager and Admin roles in the OmniGym platform.

## 3.54.3.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 54.3.1: Staff Management Directory Screen*

- **Page Header Bar:** Header title ("Staff Management"), subtitle description, and "+ Add Staff" primary action button opening creation modal.
- **Toolbar & Filter Bar:** Search input field ("Search by name, email, phone...") and Status filter dropdown ("Status: All", "Active", "Locked").
- **Staff Directory Data Table:** Table columns: Staff Member (Avatar initials/photo, Full Name, Email), Phone Number, Created Date, Status (Active/Locked badge), and Actions.
- **Row Action Controls:** Action icon buttons on each row: "View Detail" (Eye icon), "Edit Staff" (Pencil icon), and "Lock/Unlock" (Lock/Unlock icon).
- **Table Pagination Bar:** Page size limit (8 records), Previous button (ChevronLeft), Page indicator ("Page X of Y"), and Next button (ChevronRight).
- **Loading State:** Centered spinning loader icon with "Loading staff directory..." text.
- **Empty / Error State:** Centered empty state with users illustration and "No staff members found" message with "Reset Filters" button.

## 3.54.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager or Admin session (Required). |
| Page | Pagination page number (Optional, integer >= 1, default 1). |
| Limit | Number of staff records per page (Optional, integer 1 - 100, default 8). |
| Search | Keyword matching name, email, or phone (Optional, string max 100 characters). |
| Status | Account status filter (Optional, enum: ALL, ACTIVE, LOCKED). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Data | Array of staff summary records. |
| Staff_id | Staff account unique identifier (UUID v4), item field of `Data`. |
| StaffCode | Employee operational code, item field of `Data`. |
| FullName | Staff member full legal name, item field of `Data`. |
| Email | Corporate login email address, item field of `Data`. |
| Phone | Contact telephone number, item field of `Data`. |
| Gender | Biological gender, item field of `Data`. |
| Dob | Date of birth string, item field of `Data`. |
| Hometown | Hometown or province, item field of `Data`. |
| Status | Account operational status (ACTIVE, LOCKED), item field of `Data`. |
| CreatedAt | Account creation timestamp in ISO 8601, item field of `Data`. |
| Meta | Pagination metadata object. |
| Total | Total number of staff matching query, field of `Meta`. |
| Page | Current page number, field of `Meta`. |
| Limit | Number of records per page, field of `Meta`. |
| TotalPages | Total available pagination pages, field of `Meta`. |
