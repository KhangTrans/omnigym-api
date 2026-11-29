# 3.26 Function: Process Reschedule Request For Customer

## 3.26.1 Function Description
Interface: Web Customer Portal - Workout Schedule & Session Details Modal (/workout) (UC-26)

## 3.26.2 Screen Layout

Figure 3.26.1: Customer Workout Session Detail & Reschedule Proposal Review Interface

Modal Header: Session title 'Buổi tập cá nhân' (Personal Training Session) accompanied by session timing badge ('FRIDAY · YYYY-MM-DD  HH:mm – HH:mm'), dumbell icon, and close button ('X').

Reschedule Proposal Pending Banner: Prominent amber-accented banner displaying 'Reschedule Proposal Pending' with clock icon, 'Awaiting Your Decision' status badge, proposed new date & time slot in bold text ('Proposed New Time: Day, Month DD, YYYY, HH:mm AM/PM'), and coach's explanatory reason quote ('Coach Reason: "..."').

Action Control Buttons:
- 'Decline' button: Secondary action button with subtle border and '✕' icon to reject the proposal and maintain the original time slot.
- 'Accept New Time' button: Primary action button with emerald green background and checkmark icon to approve the proposal and update the session schedule.

Session Profile & Package Information Cards:
- Assigned Trainer Card: Coach thumbnail avatar, full name, and registered phone number.
- Active Package Card: Package name, active package badge, and coaching classification ('1:1 Coaching').

Trainer Notes & Exercise List:
- Trainer Notes: Informative banner highlighting trainer notes and coaching focus.
- Exercise List: Container presenting assigned exercise items for the session (or empty state 'No exercises assigned for this session yet.').

Modal Footer: 'Verify & Finish' action button (when applicable) alongside 'Close' button to dismiss dialog.

Loading State: Action buttons display spinner animation and labels ('Declining...' / 'Accepting...') while disabling user interaction during API submission.

Error State: Inline error banner in soft red within the reschedule card displaying validation alerts or conflict notifications.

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
