# 3.59.3 Function: View Manager List (UC-59.3)

## 3.59.3.1 Function Description
- **Interface:** Manager Management Workspace Screen (/admin/managers) (UC-59.3) A centralized supervisory directory screen integrated within the Administration Portal (/admin/managers) for the Admin role in the OmniGym platform.

## 3.59.3.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 59.3.1: Manager Management Directory Screen*

- **Page Header Bar:** Header title ("Manager Management"), subtitle description ("Oversee operational gym managers and system supervisors"), and primary "+ Add Manager" action button opening creation modal.
- **Toolbar & Filter Bar:** Search input field ("Search by name, email, phone...") and Status filter dropdown ("Status: All", "Active", "Locked").
- **Manager Directory Data Table:** Table columns: Manager (Avatar initials, Full Name, Email), Scope / Responsibility ("Facility Operations, Staff Oversight & Gym Management"), Created Date, Status (Active/Locked badge), and Actions.
- **Row Action Controls:** Action icon buttons on each row: "View Details" (Eye icon opening ManagerDetailModal) and "Edit Manager" (Pencil icon opening UpdateManagerModal).
- **Table Pagination Bar:** Page size limit (8 records), Previous button (ChevronLeft), Page indicator ("Page X of Y"), and Next button (ChevronRight).
- **Loading State:** Centered spinning loader icon with "Loading manager directory..." text.
- **Empty / Error State:** Centered empty state with users illustration and "No managers found" message with "Reset Search" button.

## 3.59.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Admin session (Required). |
| Page | Pagination page number (Optional, integer >= 1, default 1). |
| Limit | Number of manager records per page (Optional, integer 1 - 100, default 8). |
| Search | Keyword matching name, email, or phone (Optional, string max 100 characters). |
| Status | Account status filter (Optional, enum: ALL, ACTIVE, LOCKED). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Data | Array of manager summary records. |
| Mgr_id | Manager account unique identifier (UUID v4), item field of `Data`. |
| ManagerCode | Employee operational code, item field of `Data`. |
| FullName | Manager full legal name, item field of `Data`. |
| Email | Corporate login email address, item field of `Data`. |
| Phone | Contact telephone number, item field of `Data`. |
| Gender | Biological gender, item field of `Data`. |
| Dob | Date of birth string, item field of `Data`. |
| Hometown | Hometown or province, item field of `Data`. |
| Status | Account operational status (ACTIVE, LOCKED), item field of `Data`. |
| CreatedAt | Account creation timestamp in ISO 8601, item field of `Data`. |
| Meta | Pagination metadata object. |
| Total | Total number of managers matching query, field of `Meta`. |
| Page | Current page number, field of `Meta`. |
| Limit | Number of records per page, field of `Meta`. |
| TotalPages | Total available pagination pages, field of `Meta`. |
