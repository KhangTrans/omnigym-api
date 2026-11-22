# 3.35.3 Function: Delete Notification (UC-35.3)

## 3.35.3.1 Function Description
- **Interface:** Notification Deletion Action Trigger (/notifications) (UC-35.3) A notification removal action integrated within the Notification Center (/notifications) and NotificationDetailModal across all roles in the OmniGym platform.

## 3.35.3.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 35.3.1: Delete Notification Action*

- **Inline Delete Icon Button:** Trash icon button (Trash2) located on each notification item card in the Notification Center feed.
- **Modal Footer Delete Button:** Rose-styled "Delete Notification" action button in the footer of NotificationDetailModal.
- **Toast Confirmation Feedback:** Success toast alert confirming that notification has been removed from user inbox.
- **Feed Refresh State:** Immediate removal of the deleted notification card from the feed without full page reload.
- **Loading State:** Disabled trash button with subtle spinning indicator during deletion request.
- **Empty / Error State:** Toast error alert if notification could not be deleted.

## 3.35.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating user session (Required). |
| Id | Target notification UUID identifier passed as URL path parameter (Required, UUID v4). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string (Notification deleted successfully). |
| DeletedId | UUID identifier of the deleted notification record. |
