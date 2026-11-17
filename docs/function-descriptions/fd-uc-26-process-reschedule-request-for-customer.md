# 3.26 Function: Process Reschedule Request For Customer

## 3.26.1 Function Description
Interface: Web Customer Portal - Workout Schedule & Session Details Modal (/workout) (UC-26)

## 3.26.2 Screen Layout

Figure 3.26.1: Customer Workout Session Detail & Reschedule Proposal Review Interface

Header & Session Context: Modal title 'Session Details' with package title, assigned trainer profile, session status badge ('Scheduled'), and modal close button ('X').
Reschedule Proposal Pending Banner: Prominent amber-accented banner displaying 'Reschedule Proposal Pending' header with clock icon, 'Awaiting Your Decision' status pill, proposed new date & time slot in bold monospace text, and coach's explanatory reason quote.
Action Control Buttons: Primary 'Accept New Time' button (emerald styling with checkmark icon) to approve proposal and update schedule, and secondary 'Decline' button (subtle border with X icon) to reject proposal and maintain original time slot.
Decline Feedback Input: Optional text input/textarea allowing member to provide feedback or a reason when declining the proposal.
Loading State: Displays spinner icon ('Loader2') and disabled state on action buttons ('Declining...' / 'Accepting...') during submission to prevent duplicate actions.
Empty / Error State: Displays inline error alert banner within modal upon request failure or slot conflict (e.g., trainer day off, conflicting schedule, or expired package), accompanied by error toast notification.

## 3.26.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| sessionId | Unique UUID of the workout session in URL path (Required, UUIDv4 format). |
| action | Customer processing decision (Required, enum string: 'ACCEPT' or 'DECLINE'). |
| declineReason | Explanatory rationale when declining (Optional, string up to 255 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| sessionId | Unique UUID of the processed workout session. |
| status | Current session status ('SCHEDULED'). |
| action | Processed decision ('ACCEPT' or 'DECLINE'). |
| startTime | Official session start time in ISO 8601 format after processing. |
| endTime | Official session end time in ISO 8601 format after processing. |
| trainerName | Full name of the assigned Personal Trainer. |
| customerName | Full name of the member/customer. |
| updatedAt | ISO 8601 timestamp when the customer response was processed. |
