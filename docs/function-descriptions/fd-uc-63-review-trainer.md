# 3.63 Function: Review Trainer (UC-63)

## 3.63.1 Function Description
- **Interface:** Web Customer Portal - Trainer Profile & Review Modal (`/trainers/[id]`) (UC-63)

---

## 3.63.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.63.1: Customer Review Personal Trainer Modal*

- **Modal Header & Coach Context:**
  - Golden star badge icon.
  - Modal title: 'Review Personal Trainer' (or 'Edit Trainer Review' in edit mode).
  - Subtitle: Personalized encouragement text ('Share your training experience with Coach {name}').
  - Dismiss button ('X').
- **Overall Rating Section:**
  - Section Header: Labeled 'Your Overall Rating'.
  - Interactive 5-Star Selector: Five clickable star icons with hover effects.
  - Rating Level Descriptor: Dynamic sentiment label corresponding to selected stars ('1 Star - Unsatisfactory' up to '5 Stars - Excellent & Highly Recommended').
- **Detailed Feedback Section:**
  - Header Row: Labeled 'Detailed Feedback' with message icon and real-time character counter ('X/500').
  - Feedback Textarea: Multi-line text field with placeholder 'Share your experience regarding trainer punctuality, enthusiasm, technique guidance, and training effectiveness...' (maximum 500 characters).
  - Public Visibility Notice: Italicized footer notice '* Honest and constructive reviews will be displayed publicly on the trainer's profile.'.
- **Modal Action Buttons:**
  - 'Cancel' button: Secondary action button to close dialog without saving.
  - 'Submit Review' button: Primary action button styled with emerald green background and checkmark icon (`Submit Review`).
- **Loading State:** Disabled submit button with spinner animation and label 'Submitting...' during API request.
- **Empty / Error State:** Inline error banner in soft red with alert icon displaying validation alerts (such as unfulfilled workout session requirement, inactive package, or network error).

---

## 3.63.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| id | Unique UUID of the personal trainer in URL path parameter (Required, UUIDv4 format). |
| rating | Star satisfaction rating score (Required, integer 1 to 5). |
| comment | Qualitative feedback regarding trainer expertise and conduct (Optional, string up to 500 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (201 Created). |
| message | Human-readable confirmation message ("Trainer review submitted successfully."). |
| reviewId | Unique UUID of the created review record. |
| trainerId | Unique UUID of the evaluated personal trainer. |
| rating | Star rating score recorded (1 to 5). |
| comment | Qualitative comment recorded (or null). |
| newTrainerRatingAvg | Newly computed rolling 12-month average rating score of the trainer. |
| createdAt | ISO 8601 creation timestamp. |
