# 3.52.5 Function: View Trainer Reviews Detail

## 3.52.5.1 Function Description
Interface: Web Management Portal - Trainer Review Detail Modal (/admin/blog-reviews) (UC-52.5)

## 3.52.5.2 Screen Layout

Figure 3.52.5.1: Staff Trainer Review Detail Modal

Header & Status Tag: Modal title 'Trainer Review Details' with shield icon, status badge ('Replied' in green or 'Pending Reply' in amber), and dismiss button ('X').
Member Profile Card (Left): Member thumbnail, name, member code badge ('CUS-XXXX'), contact details (phone and email), and enrolled package name.
Assigned Trainer Profile Card (Right): Trainer thumbnail, full name, coaching specialty, 12-month quality score ('★ 4.9 / 5.0'), and contact information.
Evaluation Rating & Date: Star rating graphical presentation with numeric score (X/5) and formatted submission date and time.
Member Qualitative Feedback: Structured quotation box displaying student's full written feedback text.
Official Trainer Response: Highlighted panel displaying coach's response text and reply timestamp (or dashed pending banner if not yet answered).
Modal Footer: 'Close' button to dismiss dialog.
Loading State: Displays skeleton cards while fetching review details from server.
Empty / Error State: Displays error alert banner if the review identifier is invalid or not found.

## 3.52.5.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique UUID of the trainer review record in URL path (Required, UUIDv4 format). |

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
| client | Student profile object (id, name, code, avatarUrl, phone, email). |
| trainer | Trainer profile object (id, name, specialization, avatarUrl, phone, email, qualityScore). |
| package | Enrolled training package object (id, name, type). |
