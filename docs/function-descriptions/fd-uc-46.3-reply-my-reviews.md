# 3.46.3 Function: Reply My Reviews (UC-46.3)

## 3.46.3.1 Function Description
- **Interface:** Web Trainer Portal - Reply Review Modal (`/trainer/reviews`) (UC-46.3)

---

## 3.46.3.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.46.3.1: Trainer Reply To Client Review Modal*

- **Header & Client Context:** Modal title 'Reply to Client Review' with member profile summary (avatar, full name, member code badge, star rating, feedback quote, and enrolled package badge) and close button ('X').
- **Response Composition Form:** Textarea under the label 'Your Response' with a minimum 5 characters constraint note and live character counter (X / 1000 characters).
- **Action Buttons:** Secondary 'Cancel' button to discard and primary 'Send Response' button (emerald background) to submit the reply.
- **Loading State:** Displays disabled button state with 'Sending...' during API submission.
- **Empty / Error State:** Displays inline error alert or toast notification if reply content is under 5 characters or if the review already has a reply.

---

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
| message | Human-readable confirmation message ("Phản hồi đánh giá của học viên thành công."). |
| id | Unique UUID of the updated review record. |
| replyComment | Saved official trainer response text. |
| hasReply | Boolean flag confirming review has a reply (true). |
| updatedAt | ISO 8601 timestamp when the response was persisted. |
