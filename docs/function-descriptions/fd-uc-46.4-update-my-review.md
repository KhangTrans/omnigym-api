# 3.46.4 Function: Update My Review

## 3.46.4.1 Function Description
Interface: Web Trainer Portal - Edit Response Modal (/trainer/reviews) (UC-46.4)

## 3.46.4.2 Screen Layout

Figure 3.46.4.1: Trainer Edit Response Modal Interface

Header & Client Context: Modal title 'Edit Your Response' with pencil icon, subtitle, member avatar, full name, member code badge, and star rating.
Member Feedback Summary: Visual preview of member's original feedback text and submitted date.
Edit Response Textarea: Multi-line text field pre-populated with trainer's existing response text, character counter (X / 1000 characters), and professional guideline helper text.
Action Buttons: Secondary 'Cancel' button to discard edits and primary 'Update Response' button (emerald background) to save revisions.
Loading State: Displays spinner animation and disabled state on 'Update Response' button during submission.
Empty / Error State: Displays inline error alert if response is under 5 characters, contains profanity, or if review is unreplied.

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
