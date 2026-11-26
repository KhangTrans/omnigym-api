# 3.52.6 Function: Update Gym Review

## 3.52.6.1 Function Description
Interface: Web Management Portal - Edit Customer Service Response Modal (/admin/reviews) (UC-52.6)

## 3.52.6.2 Screen Layout

Figure 3.52.6.1: Staff Edit Customer Service Response Modal

Header & Original Review Context: Modal title 'Edit Customer Service Response' with edit icon and close button ('X'). The review summary shows the customer name, star rating, 'Review Date', and the original feedback quotation.

Response Form Textarea: A field labeled 'Official Gym Response Message' with a multi-line text area pre-populated with the existing gym response text, allowing staff to edit and refine the customer service response (5 to 1000 characters).

Action Buttons: Secondary 'Cancel' button to discard modifications and primary 'Update Response' button (high-contrast emerald styling with pencil icon) to save revised response.

Loading State: The disabled submit button displays a spinner and 'Updating...' during API submission.

Empty / Error State: The response field is required; a toast displays submission errors, including backend validation or review lookup failures.

## 3.52.6.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique identifier of the gym review in the URL path (Required). |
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
