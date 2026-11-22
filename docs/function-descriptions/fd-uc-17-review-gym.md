# 3.17 Function: Review Gym

## 3.17.1 Function Description
Interface: Web Customer Portal - Gym Information & Review Modal (/phong-gym) (UC-17)

## 3.17.2 Screen Layout

Figure 3.17.1: Customer Submit Gym Review Modal Dialog

Header & Guidance: Modal title 'Review Gym' with gold star icon, subtitle prompt, and close button ('X').
Interactive Rating Component: Clickable 5-star rating bar with hover highlights and descriptive sentiment labels (1: Unsatisfactory to 5: Excellent!).
Review Comment Textarea: Multi-line text field with placeholder for facilities, cleanliness, equipment, and staff service observations, with live character counter (X / 1000 characters).
Eligibility Callout: Helper notice indicating review prerequisites (completed at least 1 gym check-in, active membership package, and community guidelines compliance).
Action Buttons: Secondary 'Close' button to dismiss dialog and primary 'Submit Review' button (emerald styling with send icon) to post feedback.
Loading State: Displays spinner icon ('Loader2') and disabled state on 'Submit Review' button ('Submitting...') during API execution.
Empty / Error State: Displays toast or inline alert if customer has no completed check-ins, package is missing, or review contains profanity.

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
| message | Human-readable confirmation message. |
| id | Unique UUID of the persisted review record. |
| rating | Submitted star rating score. |
| comment | Stored qualitative comment text. |
| createdAt | ISO 8601 creation timestamp. |
