# 3.22 Function: Update Trainer Review

## 3.22.1 Function Description
Interface: Web Customer Portal - Trainer Profile & Edit Review Modal (/trainers/[id]) (UC-22)

## 3.22.2 Screen Layout

Figure 3.22.1: Customer Edit Trainer Review Modal

Header & Coach Context: Modal title 'Edit Trainer Review' with coach name subtitle and close button ('X').

Rating Selector Component: Interactive 5-star rating selector pre-filled with the current review score, allowing adjustments from 1 to 5 stars with live rating status labels.

Detailed Feedback Textarea: Multi-line text field pre-populated with existing qualitative feedback, supporting up to 500 characters with a live character counter.

Action Buttons: Secondary 'Cancel' button to discard unsaved edits and primary 'Save Changes' button (emerald styling) to submit updated review.

Loading State: Displays a spinner and 'Saving...' on the disabled submit button during submission.

Empty / Error State: Displays an inline error alert if edit limit (2 edits per package cycle) is exceeded, package is expired, or comment contains profanity.

## 3.22.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| id | Unique UUID of the personal trainer in URL path (Required, UUIDv4 format). |
| reviewId | Unique UUID of the target trainer review in URL path (Required, UUIDv4 format). |
| rating | Updated star satisfaction rating selected by member (Required, integer 1 to 5). |
| comment | Updated qualitative feedback detailing training experience (Optional, string up to 500 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| reviewId | Unique UUID of the updated review record. |
| trainerId | Unique UUID of the personal trainer. |
| packageId | Identifier of the associated training package. |
| packageName | Associated training package title. |
| rating | Updated star rating score. |
| comment | Updated qualitative feedback comment. |
| newTrainerRatingAvg | Newly computed rolling 12-month average rating score of the trainer. |
| editCount | Number of times this review has been edited. |
| maxEditsAllowed | Maximum permitted number of edits. |
| remainingEdits | Number of remaining edits allowed under current active package cycle. |
| updatedAt | ISO 8601 timestamp of review update. |
