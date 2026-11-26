# 3.46.1 Function: View My Reviews Detail (UC-46.1)

## 3.46.1.1 Function Description
- **Interface:** Web Trainer Portal - Review Details Modal (`/trainer/reviews`) (UC-46.1)

---

## 3.46.1.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.46.1.1: Trainer Review Details Modal*

- **Header & Status Tag:** Modal title 'Review Details' with status badge ('Replied' in emerald or 'Pending Reply' in amber), and modal dismiss button ('X').
- **Member Profile Card:** Member avatar, full name, unique member code badge ('CUS-XXXX'), contact details (phone and email), and enrolled coaching package title.
- **Star Rating & Date Panel:** Rating label ('Rating Score:') with 5-star rating graphic, numeric score ('5.0 / 5.0'), and formatted submission date (DD/MM/YYYY).
- **Client Qualitative Feedback:** Section label 'Client Qualitative Feedback' with quotation card displaying member's full written feedback text.
- **Your Official Response:** Emerald-highlighted container displaying trainer's response text, or amber dashed banner with a shortcut 'Compose Reply' button if awaiting reply.
- **Action Buttons:** Secondary 'Close' button to dismiss dialog.
- **Loading State:** Displays skeleton placeholders while fetching review details.
- **Empty / Error State:** Displays error alert toast if review record is not found or does not belong to the authenticated trainer.

---

## 3.46.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the review record passed in URL path (Required, UUIDv4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Truy xuất chi tiết đánh giá của huấn luyện viên thành công."). |
| id | Unique UUID of the review record. |
| rating | Star rating score (integer, 1 to 5). |
| comment | Qualitative comment written by the member. |
| replyComment | Official response text written by the trainer (or null). |
| hasReply | Boolean flag indicating whether review has an official reply. |
| status | Current reply status ('Replied' or 'Pending Reply'). |
| createdAt | ISO 8601 creation timestamp of the review. |
| formattedDate | Submission date formatted for client display (DD/MM/YYYY). |
| client | Student profile metadata object. |
| id | Unique UUID of the student, field of `client`. |
| fullName | Full name of the student, field of `client`. |
| customerCode | Unique membership code identifier, field of `client`. |
| avatarUrl | Profile avatar URL of the student (or null), field of `client`. |
| phone | Contact phone number of the student (or null), field of `client`. |
| email | Contact email address of the student (or null), field of `client`. |
| sessionInfo | Training package context object. |
| packageName | Name of the enrolled coaching package (or null), field of `sessionInfo`. |
