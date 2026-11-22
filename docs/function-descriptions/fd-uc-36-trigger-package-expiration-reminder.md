# 3.36 Function: Notification for Expiring Package (UC-36)

## 3.36.1 Function Description
- **Interface:** Automated Expiration Alert & Modal Dialog (/notifications) (UC-36) An automated membership expiration alert mechanism and inspection modal integrated within the OmniGym platform for the Customer role.

## 3.36.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 36.1: Package Expiration Alert Modal*

- **Notification Item Card:** Credit card icon with amber badge, headline title ("Package Expiring Soon"), expiration threshold note (14, 7, 3, or 1 day per BR-060), and unread indicator.
- **Expiration Detail Modal Dialog:** Opened via click, rendering Package Title, Remaining Days counter, Remaining unused PT sessions count, and policy notice (BR-027).
- **Renewal Navigation Button:** Direct action link button ("Renew Package" / "Purchase New Package") redirecting member directly to package catalog (/packages).
- **Modal Footer Action Buttons:** Footer action controls with "Delete Notification" button (Trash2 icon) and "Close" button.
- **Loading State:** Disabled action buttons with loading spinner during navigation or deletion.
- **Empty / Error State:** Alert message if expiring package record is no longer accessible.

## 3.36.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| Id | Target expiration notification UUID identifier passed as URL path parameter (Required, UUID v4). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Id | Notification record UUID identifier. |
| Title | Notification headline title. |
| Content | Full expiration alert message content detailing remaining days and unused session policy. |
| Type | Event category string (PACKAGE_EXPIRING per BR-060). |
| LinkUrl | Deep link URL target (/packages). |
| IsRead | Read status boolean flag. |
