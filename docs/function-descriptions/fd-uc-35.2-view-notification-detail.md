# 3.35.2 Function: View Notification Detail (UC-35.2)

## 3.35.2.1 Function Description
- **Interface:** Notification Detail Modal Dialog (/notifications) (UC-35.2) A notification inspection modal dialog integrated within the OmniGym web platform (/notifications) across Customer, Trainer, and Admin roles.

## 3.35.2.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 35.2.1: Notification Detail Modal*

- **Modal Header Bar:** Event category icon (Calendar, Clock, CreditCard, AlertTriangle, Info), notification title heading, timestamp, and close button.
- **Notification Message Body:** Full formatted notification message text detailing event particulars, schedule change, package alert, or milestone announcement.
- **Deep Link Navigation Button:** Contextual navigation button (if linkUrl exists: e.g., "View Workout Schedule", "Renew Package", "Review Reschedule") redirecting to relevant workspace.
- **Modal Footer Action Buttons:** Footer action controls with "Delete Notification" button (Trash2 icon in rose tone) and "Close" button.
- **Loading State:** Disabled action controls with loading spinner during notification state update.
- **Empty / Error State:** Error alert dialog if notification ID is missing or already deleted.

## 3.35.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating user session (Required). |
| Id | Target notification UUID identifier passed as URL path parameter (Required, UUID v4). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Id | Notification record UUID identifier. |
| Title | Notification headline title. |
| Content | Full message narrative content. |
| Type | Notification event category code. |
| LinkUrl | Deep link redirect URL target. |
| IsRead | Read status boolean flag (updated to true). |
| CreatedAt | Event dispatch timestamp in ISO 8601. |
