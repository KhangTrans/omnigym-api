# 3.46.4 Function: Update My Review

## 3.46.4.1 Function Description
Interface: Web Trainer Portal - Edit Response Modal (/trainer/reviews) (UC-46.4)

## 3.46.4.2 Screen Layout

Figure 3.46.4.1: Trainer Edit Response Modal Interface

Header: Modal title 'Edit Your Response' and a close button ('X').

Customer Review Summary: Customer name and code, star rating and numeric score, original feedback text, and package name when available.

Your Response: Multi-line text field pre-populated with the trainer's existing response, a 'Minimum 5 characters' hint, and a character counter (X / 1000 characters).

Action Buttons: 'Cancel' closes the modal without saving; 'Update Response' submits the edited response. The update button is disabled when the trimmed response is shorter than 5 characters.

Loading State: Action buttons are disabled during submission, and the update button displays 'Updating...'.

Error State: A toast displays an error if submission fails, including when the backend rejects inappropriate language or a review without an existing response.

## 3.46.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the review in URL path (Required, UUIDv4 format). |
| replyComment | Revised official response text (Required, string with 5 to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the review record. |
| replyComment | Updated official trainer response text. |
| hasReply | Boolean flag confirming review has a reply (true). |
| editCount | Number of times this response has been modified. |
| updatedAt | ISO 8601 timestamp of response modification. |
