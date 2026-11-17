# 3.46.3 Function: Reply My Reviews

## 3.46.3.1 Function Description
Interface: Web Trainer Portal - Reply Review Modal (/trainer/reviews) (UC-46.3)

## 3.46.3.2 Screen Layout

Figure 3.46.3.1: Trainer Reply To Client Review Modal

Header & Client Context: Modal title 'Reply to Client Review' with member profile summary (avatar, full name, member code badge, star rating, and package name).
Client Feedback Quote: Italicized quote block presenting the member's written feedback.
Response Composition Form: Multi-line textarea with placeholder 'Write a courteous response, thank the client, and address any feedback...', minimum 5 characters constraint, and live character counter (X / 1000 characters).
Action Buttons: Secondary 'Cancel' button to discard and primary 'Send Response' button (emerald styling) to submit reply.
Loading State: Displays spinner and disabled button state ('Sending...') during API submission.
Empty / Error State: Displays inline error alert if reply content is under 5 characters, contains profanity, or if review has already been replied to.

## 3.46.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the review in URL path (Required, UUIDv4 format). |
| replyComment | Official response text written by the trainer (Required, string with 5 to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the updated review record. |
| replyComment | Saved official trainer response text. |
| hasReply | Boolean flag confirming review has a reply (true). |
| updatedAt | ISO 8601 timestamp when the response was persisted. |
