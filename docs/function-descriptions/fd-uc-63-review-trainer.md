# 3.63 Function: Review Trainer

## 3.63.1 Function Description
Interface: Web Customer Portal - Trainer Profile & Review Modal (/trainers/[id]) (UC-63)

## 3.63.2 Screen Layout

Figure 3.63.1: Customer Review Personal Trainer Modal

Header & Coach Context: Modal title 'Review Personal Trainer' with golden star icon, target trainer name subtitle, and close button ('X').
Star Rating Selector: Interactive 5-star rating selector with hover effects and emotion labels (1: Unsatisfactory to 5: Excellent & Highly Recommended).
Qualitative Feedback Textarea: Multi-line text field with placeholder for member feedback, real-time character counter (X / 500 characters), and hard limit of 500 characters.
Action Buttons: Secondary 'Cancel' button to discard and primary 'Submit Review' button (emerald background) with loading spinner on submit.
Loading State: Displays spinner icon and disabled state on 'Submit Review' button during API submission.
Empty / Error State: Displays error toast notification if member has not completed at least 1 session with this trainer, if package is expired, if review already exists, or if content contains inappropriate language.

## 3.63.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| id | Unique UUID of the personal trainer in URL path (Required, UUIDv4 format). |
| rating | Star satisfaction rating score (Required, integer 1 to 5). |
| comment | Qualitative feedback regarding trainer expertise and conduct (Optional, string up to 500 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (201 Created). |
| message | Human-readable confirmation message. |
| reviewId | Unique UUID of the created review record. |
| rating | Star rating score recorded. |
| comment | Qualitative comment recorded. |
| createdAt | ISO 8601 creation timestamp. |
| newTrainerRatingAvg | Newly computed rolling 12-month average rating score of the trainer. |
