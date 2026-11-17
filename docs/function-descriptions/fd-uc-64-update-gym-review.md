# 3.64 Function: Update Gym Review

## 3.64.1 Function Description
Interface: Web Customer Portal - Gym Information & Edit Review Modal (/gym-info) (UC-64)

## 3.64.2 Screen Layout

Figure 3.64.1: Customer Edit Gym Review Modal

Header & Operational Subtitle: Modal title 'Edit Gym Review' with subtitle, edit counter badge ('Edit 1/2' or 'Edit 2/2'), and close button ('X').
Interactive Rating Component: 5-star selector pre-filled with member's current rating score, allowing adjustments from 1 to 5 stars with live rating status labels.
Qualitative Feedback Textarea: Multi-line text field pre-populated with existing review comment, supporting up to 1000 characters with a live character counter.
Action Buttons: Secondary 'Cancel' button to discard unsaved edits and primary 'Save Changes' button (emerald background) to submit revised review.
Loading State: Displays spinner icon and disabled state on 'Save Changes' button during submission.
Empty / Error State: Displays inline error alert or toast if edit limit (2 edits per active package) is exceeded, package is expired, or comment contains profanity.

## 3.64.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| id | Unique UUID of the gym review in URL path (Required, UUIDv4 format). |
| rating | Updated star satisfaction rating selected by member (Required, integer 1 to 5). |
| comment | Updated qualitative feedback detailing gym experience (Optional, string up to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the updated gym review record. |
| rating | Updated star rating score. |
| comment | Updated qualitative feedback comment. |
| editCount | Number of times this review has been edited. |
| remainingEdits | Number of remaining edits allowed under current active package cycle. |
| updatedAt | ISO 8601 timestamp of review update. |
