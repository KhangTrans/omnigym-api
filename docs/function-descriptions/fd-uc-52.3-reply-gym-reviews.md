# 3.52.3 Function: Reply Gym Reviews

## 3.52.3.1 Function Description
Interface: Web Management Portal - Reply Gym Review Modal (/admin/blog-reviews) (UC-52.3)

## 3.52.3.2 Screen Layout

Figure 3.52.3.1: Staff Reply To Gym Review Modal

Header & Member Review Context: Modal title 'Reply to Member Review' with member name, star rating display (1 to 5 stars), formatted submission date, and italicized quotation of the member's qualitative review.
Official Response Composition Form: Textarea field with placeholder 'Enter official gym response message...' bound to replyComment (supporting 5 to 1000 characters).
Action Buttons: Secondary 'Cancel' button to close modal and primary 'Send Response' button (high-contrast emerald styling with send icon) to post response.
Loading State: Displays spinner icon inside 'Send Response' button during API submission.
Empty / Error State: Displays inline error alert or toast if response is empty, contains profanity, or if review is missing.

## 3.52.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff session (Required). |
| id | Unique UUID of the gym review in URL path (Required, UUIDv4 format). |
| replyComment | Official response text written on behalf of gym management (Required, string with 5 to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the gym review record. |
| replyComment | Persisted official gym response text. |
| repliedByAccountId | Account UUID of the staff member who composed the response. |
| repliedByName | Full name of the responding staff member. |
| status | Review reply lifecycle status ('Replied'). |
| updatedAt | ISO 8601 timestamp when the response was posted. |
