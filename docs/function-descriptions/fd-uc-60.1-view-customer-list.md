# 3.60.1 Function: View Customer List (UC-60.1)

## 3.60.1.1 Function Description
- **Interface:** Customer Directory Workspace Screen (/admin/customers) (UC-60.1) A centralized member account directory screen integrated within the Administration Portal (/admin/customers) for Manager and Admin roles in the OmniGym platform.

## 3.60.1.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 60.1.1: Customer Directory Workspace Screen*

- **Page Header Bar:** Header title ("Customer Directory") and descriptive subtitle ("Manage customer accounts and access permissions").
- **Customer KPI Metric Cards:** Three overview metric cards: "Total Customers" (Users icon), "Active Accounts" (UserCheck icon in emerald tone), and "Locked Accounts" (UserX icon in rose tone).
- **Toolbar & Filter Bar:** Search input field ("Search by name, email, phone, code...") and Status filter dropdown ("Status: All", "Active", "Locked").
- **Customer Directory Data Table:** Table columns: Customer (Avatar/initials, Full Name, Email, Customer Code), Phone Number, Registration Date, Status (Active badge, or Locked badge with click-to-view reason), and Actions.
- **Row Action Controls:** Status action button: "Lock Account" (Lock icon in rose tone opening CustomerStatusModal) if active, or "Unlock Account" (Unlock icon in emerald tone) and "View Reason" (AlertCircle icon) if locked.
- **Table Pagination Bar:** Page size limit (8 records), Previous button (ChevronLeft), Page indicator ("Page X of Y"), and Next button (ChevronRight).
- **Loading State:** Centered spinning loader icon with "Loading customer directory..." text.
- **Empty / Error State:** Centered empty state with users illustration and "No customers found" message with "Reset Search" button.

## 3.60.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager or Admin session (Required). |
| Page | Pagination page number (Optional, integer >= 1, default 1). |
| Limit | Number of customer records per page (Optional, integer 1 - 100, default 8). |
| Search | Keyword matching name, email, phone, or customer code (Optional, string max 100 characters). |
| Status | Account status filter (Optional, enum: ALL, ACTIVE, LOCKED). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Data | Array of customer summary records. |
| Cus_id | Customer account unique identifier (UUID v4), item field of `Data`. |
| CustomerCode | Member unique operational code, item field of `Data`. |
| FullName | Customer full legal name, item field of `Data`. |
| Email | Customer login email address, item field of `Data`. |
| Phone | Contact telephone number, item field of `Data`. |
| AvatarUrl | Profile picture CDN URL, item field of `Data`. |
| Status | Account operational status (ACTIVE, LOCKED), item field of `Data`. |
| LockReason | Reason for account suspension if locked, item field of `Data`. |
| CreatedAt | Account registration timestamp in ISO 8601, item field of `Data`. |
| Meta | Pagination metadata object. |
| Total | Total number of customers matching query, field of `Meta`. |
| Page | Current page number, field of `Meta`. |
| Limit | Number of records per page, field of `Meta`. |
| TotalPages | Total available pagination pages, field of `Meta`. |
