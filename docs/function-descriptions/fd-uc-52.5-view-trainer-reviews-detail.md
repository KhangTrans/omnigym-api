# 3.52.5 Function: View Trainer Reviews Detail

## 3.52.5.1 Function Description
Interface: Web Management Portal - Trainer Review Detail Modal (/admin/reviews) (UC-52.5)

## 3.52.5.2 Screen Layout

Figure 3.52.5.1: Staff Trainer Review Detail Modal

Header & Status Tag: Modal title 'Trainer Review Details', shield icon, reply status badge, and close button ('X').

Member Profile Card: Customer avatar or initial, name, customer code, phone and email; the package name is displayed when available.

Assigned Trainer Card: Trainer avatar or initial, name, specialization, 12-month quality score, phone and email.

Rating & Date: Star rating, numeric score, and formatted submission date and time.

Member Feedback Content: The customer's written review.

Official Trainer Response: The trainer's name, response text, and reply timestamp when available; otherwise, a pending reply message.

Modal Footer: 'Close' button to dismiss the dialog.

Loading and Error States: A spinner and 'Loading review details...' appear during retrieval. A failed request closes the modal and displays a toast; an unavailable detail displays a message in the modal.

## 3.52.5.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique identifier of the trainer review record in the URL path (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the review record. |
| rating | Star rating score (integer, 1 to 5). |
| comment | Qualitative feedback comment written by member. |
| replyComment | Official response text posted by the trainer (nullable). |
| replyAt | Timestamp of trainer's response (nullable). |
| hasReply | Boolean flag indicating whether trainer has replied. |
| status | Status string ('Replied' or 'Pending Reply'). |
| createdAt | ISO 8601 creation timestamp. |
| formattedDate | Localized review submission date and time. |
| client | Customer profile object. |
| id | Customer identifier, field of `client`. |
| name | Customer name, field of `client`. |
| code | Customer code, field of `client`. |
| avatarUrl | Customer avatar URL or null, field of `client`. |
| phone | Customer phone number or null, field of `client`. |
| email | Customer email address or null, field of `client`. |
| trainer | Trainer profile object. |
| id | Trainer identifier, field of `trainer`. |
| name | Trainer name, field of `trainer`. |
| specialization | Trainer specialization or null, field of `trainer`. |
| avatarUrl | Trainer avatar URL or null, field of `trainer`. |
| phone | Trainer phone number or null, field of `trainer`. |
| email | Trainer email address or null, field of `trainer`. |
| qualityScore | Trainer quality score, field of `trainer`. |
| package | Associated training package object, or null when unavailable. |
| id | Package identifier, field of `package`. |
| name | Package name, field of `package`. |
| type | Package type, field of `package`. |
