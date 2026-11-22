# 3.35.1 Function: View Notification List (UC-35.1)

## 3.35.1.1 Function Description
- **Interface:** User Notification Center Workspace (/notifications) (UC-35.1) A centralized notification inbox screen integrated within the OmniGym web platform (/notifications) across Customer, Trainer, and Admin roles.

## 3.35.1.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 35.1.1: Notification Center Inbox Screen*

- **Page Header Bar:** Header title ("Notifications"), description, "Refresh" button, and "Mark All as Read" action button (CheckCheck icon).
- **Toolbar & Tab Navigation Bar:** Tab selector ("All Notifications" tab and "Unread" tab with unread count badge) and Search input ("Search notifications by title or content...").
- **Notification Feed List:** Interactive notification item cards with category icon (Calendar, Clock, CreditCard, AlertTriangle, Info), Title, Message preview, relative timestamp (timeAgo), and unread emerald pulse dot.
- **Item Action Controls:** Quick delete action icon button (Trash2 icon) on each notification card triggering immediate deletion.
- **Loading State:** Skeleton cards with shimmering animation while retrieving notification feed.
- **Empty / Error State:** Centered empty inbox illustration with "No notifications found" message.

## 3.35.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating user session (Required). |
| Page | Pagination page index (Optional, integer >= 1, default 1). |
| Limit | Number of notification items returned (Optional, integer 1 - 100, default 50). |
| IsRead | Read status filter (Optional, boolean: true for read, false for unread). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Data | Array of notification feed items. |
| Id | Notification record UUID identifier, item field of `Data`. |
| Title | Notification headline title, item field of `Data`. |
| Content | Notification full message content, item field of `Data`. |
| Type | Notification event category (SESSION, RESCHEDULE, PACKAGE_EXPIRING, SYSTEM), item field of `Data`. |
| LinkUrl | Deep link URL redirect target, item field of `Data`. |
| IsRead | Read status boolean flag, item field of `Data`. |
| CreatedAt | Event dispatch timestamp in ISO 8601, item field of `Data`. |
| UnreadCount | Total count of remaining unread notifications across the account. |
