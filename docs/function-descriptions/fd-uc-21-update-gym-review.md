# 3.21 Function: Update Gym Review (UC-21)

## 3.21.1 Function Description
- **Interface:** Web Customer Portal - Gym Information & Edit Review Modal (`/gym-info`) (UC-21)

---

## 3.21.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.21.1: Customer Edit Gym Review Modal*

- **Modal Header & Purpose:**
  - Square icon container featuring green edit icon (`Edit3`).
  - Modal title: 'Edit Gym Review'.
  - Subtitle: Explanatory guidance text 'Update your feedback on facility quality and services'.
  - Dismiss button ('✕').
- **Satisfaction Rating Selector:**
  - Section Label: 'Satisfaction Rating'.
  - Star Selection Container: Centered horizontal container presenting 5 clickable star buttons, pre-filled with the member's current evaluation score.
- **Detailed Feedback Section:**
  - Section Label: 'Detailed Feedback'.
  - Feedback Textarea: Multi-line text area pre-populated with existing qualitative feedback comment (supporting up to 1000 characters).
  - Character Counter: Monospace counter aligned to the right indicating current input length ('X/1000 characters').
- **Modal Action Buttons:**
  - 'Cancel' button: Secondary action button discarding unsaved modifications and dismissing dialog.
  - 'Save Changes' button: Primary action button styled with emerald green background, submitting the revised review.
- **Loading State:** Disabled button with label 'Saving...' during asynchronous API submission.
- **Empty / Error State:** Inline error banner in soft red displaying validation alerts (such as reaching edit threshold, expired membership package, or network failure).
- **Success State:** Replacement modal screen displaying green checkmark badge, title 'Review Updated Successfully!', and confirmation text before automatic dismissal.

---

## 3.21.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| id | Unique identifier of the gym review in the URL path (Required). |
| rating | Updated star satisfaction rating selected by member (Required, integer 1 to 5). |
| comment | Updated qualitative feedback detailing gym experience (Optional, string up to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message returned by the API. |
| id | Unique UUID of the updated gym review record. |
| rating | Updated star rating score (1 to 5). |
| comment | Updated qualitative feedback comment. |
| editCount | Number of times this review has been edited. |
| remainingEdits | Number of remaining edits allowed under current active package cycle. |
| updatedAt | ISO 8601 timestamp of review update. |
