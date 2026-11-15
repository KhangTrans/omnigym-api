# 3.46.1 Function: View My Reviews Detail

## 3.46.1.1 Function Description
Interface: Web Trainer Portal - Review Details Modal (/trainer/reviews) (UC-46.1)

## 3.46.1.2 Screen Layout

Figure 3.46.1.1: Trainer Review Details Modal

Header & Status Tag: Modal title 'Review Details' with status badge ('Replied' in emerald or 'Pending Reply' in amber), and modal dismiss button ('X').
Member Profile Card: Member avatar, full name, unique member code badge ('CUS-XXXX'), contact details (phone and email), and enrolled coaching package title.
Star Rating & Date Panel: Visual 5-star display with numeric rating (e.g., '5.0 / 5.0') and formatted submission date.
Member Qualitative Comment: Quotation card displaying member's full written feedback text.
Official Response Card: Emerald-highlighted container displaying trainer's response if replied, or amber alert banner with a shortcut 'Compose Reply' action button if awaiting response.
Action Buttons: Secondary 'Close' button to dismiss dialog.
Loading State: Displays skeleton cards while fetching review metadata from the server.
Empty / Error State: Displays error alert modal if review record is not found or does not belong to authenticated trainer.

## 3.46.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the review record in URL path (Required, UUIDv4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the review record. |
| rating | Star rating score (integer, 1 to 5). |
| comment | Qualitative comment written by the member. |
| replyComment | Official response text written by the trainer (nullable). |
| hasReply | Boolean flag indicating whether review has an official reply. |
| status | Current reply status ('Replied' or 'Pending Reply'). |
| createdAt | ISO 8601 creation timestamp. |
| client | Student profile object (id, fullName, customerCode, avatarUrl, phone, email). |
| sessionInfo | Training package context object (packageName). |
