# 3.52.6 Function: Update Gym Review

## 3.52.6.1 Function Description
Interface: Web Management Portal - Edit Customer Service Response Modal (/admin/blog-reviews) (UC-52.6)

## 3.52.6.2 Screen Layout

Figure 3.52.6.1: Staff Edit Customer Service Response Modal

Header & Original Review Context: Modal title 'Edit Customer Service Response' with original customer name, star rating icons, submission timestamp, and italicized member feedback quotation.
Response Form Textarea: Multi-line text field pre-populated with the existing gym response text, allowing staff to edit and refine the customer service response (5 to 1000 characters).
Action Buttons: Secondary 'Cancel' button to discard modifications and primary 'Update Response' button (high-contrast emerald styling with pencil icon) to save revised response.
Loading State: Displays spinner inside 'Update Response' button during API submission.
Empty / Error State: Displays inline error alert or toast if response text is under 5 characters, contains profanity, or if review is missing.

## 3.52.6.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique UUID of the gym review in URL path (Required, UUIDv4 format). |
| replyComment | Modified official response text entered by staff (Required, string with 5 to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the gym review record. |
| replyComment | Persisted updated official response text. |
| repliedByAccountId | Account UUID of the staff member who edited the response. |
| repliedByName | Full name of the editing staff member. |
| status | Review reply lifecycle status ('Replied'). |
| updatedAt | ISO 8601 timestamp when the response was updated. |
