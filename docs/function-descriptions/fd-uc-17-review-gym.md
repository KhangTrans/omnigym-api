# 3.17 Function: Review Gym (UC-17)

## 3.17.1 Function Description
- **Interface:** Web Customer Portal - Gym Information & Review Modal (`/gym-info`) (UC-17)

---

## 3.17.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.17.1: Customer Write a Gym Review Modal Dialog*

- **Modal Header & Guidance:** Modal title 'Write a Gym Review' with gold star icon, subtitle prompt 'Share your training experience at OmniGym', and modal close button ('X').
- **Satisfaction Rating Component:** Centered interactive 5-star rating bar allowing the member to pick an overall rating score from 1 to 5 stars.
- **Detailed Feedback Textarea:** Multi-line text field with placeholder 'Share your workout experience, facility quality, or service feedback...' and live character counter (X / 1000 characters).
- **Action Buttons:** Secondary 'Cancel' button to dismiss modal without saving, and primary 'Submit Review' button (emerald background) to post feedback.
- **Loading State:** Disabled button with text 'Submitting...' during review submission to prevent duplicate requests.
- **Empty / Error State:** Inline error banner displaying validation alerts (such as missing package, no completed check-ins, or profanity detection).

---

## 3.17.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| rating | Star rating score selected by member (Required, integer 1 to 5). |
| comment | Qualitative evaluation text detailing gym experience (Optional, string up to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (201 Created). |
| message | Human-readable confirmation message ("Gym review submitted successfully."). |
| id | Unique UUID of the persisted review record. |
| rating | Submitted star rating score (1 to 5). |
| comment | Stored qualitative comment text (or null). |
| createdAt | ISO 8601 creation timestamp of the review. |
