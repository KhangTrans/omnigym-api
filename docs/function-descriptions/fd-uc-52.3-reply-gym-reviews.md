# 3.52.3 Function: Reply Gym Reviews (UC-52.3)

## 3.52.3.1 Function Description
- **Interface:** Web Management Portal - Reply Gym Review Modal (`/admin/reviews`) (UC-52.3)

---

## 3.52.3.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.52.3.1: Staff Reply To Gym Review Modal*

- **Modal Header:** Message square icon, uppercase modal title 'REPLY TO REVIEW', and dismiss button ('✕').
- **Member Review Summary Card:**
  - Header Row: Member full name and visual 5-star rating graphic.
  - Review Date: Displayed review date label (e.g., 'Review Date: 25/11/2026').
  - Feedback Quotation: Member's qualitative feedback displayed in italicized quotes on a dark container panel.
- **Official Response Composition Field:**
  - Input Label: 'Official Gym Response Message'.
  - Textarea: Multi-line text area with placeholder 'Enter official gym response message...' bound to `replyComment` (supporting 5 to 1000 characters).
- **Modal Action Buttons:**
  - 'Cancel' button: Secondary action button closing the modal dialog without saving.
  - 'Send Response' button: Primary action button styled with emerald green background and send icon (`Send`), submitting the official response.
- **Success Notification:** A toast confirms 'Response sent successfully for [member name]!'.
- **Loading State:** Disabled button with spinning indicator and label 'Sending...' during API request submission.
- **Empty / Error State:** The required textarea prevents an empty submission; a toast reports submission failures.

---

## 3.52.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique identifier of the gym review in the URL path (Required). |
| replyComment | Official response text written on behalf of gym management (Required, string with 5 to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Gym review response submitted successfully."). |
| id | Unique UUID of the gym review record. |
| replyComment | Persisted official gym response text. |
| repliedByAccountId | Account UUID of the staff member who composed the response. |
| repliedByName | Full name of the responding staff member or administrator. |
| status | Review reply lifecycle status ('Replied'). |
| updatedAt | ISO 8601 timestamp when the response was posted. |
