# 3.25 Function: Request Reschedule For Customer

## 3.25.1 Function Description
Interface: Web Customer Portal - Workout Calendar & Reschedule Modal (/workout) (UC-25)

## 3.25.2 Screen Layout

Figure 3.25.1: Customer Reschedule Slot Selection & Request Modal

Header & Session Summary: Modal title 'Request Session Reschedule' with calendar clock icon, original session details (workout plan name, assigned trainer name, current scheduled date and time slot), and close button ('X').
Target Date Picker: HTML date input field allowing the customer to select a future date to check available slots, with past dates disabled.
Standard Time Slots Grid: 8-slot interactive grid displaying fixed 90-minute daily slots (05:00-06:30, 07:00-08:30, 09:00-10:30, 11:00-12:30, 13:00-14:30, 15:00-16:30, 17:00-18:30, 19:00-20:30) with status indicators ('Free' with emerald border and checkmark, or 'Unavailable' with disabled state and specific reason badge).
Reschedule Reason Textarea: Multi-line text input field requiring an explanation rationale (minimum 5 characters).
Action Buttons: Secondary 'Cancel' button to dismiss modal without changes, and primary 'Submit Request' button (emerald styling) to dispatch reschedule proposal to personal trainer.
Loading State: Displays spinner inside slot grid while fetching available slots and on 'Submit Request' button during submission.
Empty / Error State: Displays toast or inline error banner if target session is within 4 hours, exceeds package expiration date, or if all slots are unavailable.

## 3.25.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| sessionId | Unique UUID of the workout session in URL path (Required, UUIDv4 format). |
| date | Query parameter specifying target date for available slots lookup (Required for slot query, format YYYY-MM-DD). |
| proposedStartTime | Proposed new session start time in ISO 8601 format (Required, must be >= now + 4 hours). |
| reason | Explanatory rationale providing context for the reschedule request (Required, string with 5 to 255 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| sessionId | Unique UUID of the workout session. |
| currentStartTime | Original official start time of the workout session in ISO 8601 format. |
| proposedStartTime | Proposed new start time awaiting trainer review in ISO 8601 format. |
| reason | Customer's submitted explanation rationale. |
| status | Session lifecycle status ('SCHEDULED'). |
| trainerName | Full name of the assigned Personal Trainer. |
| requestedAt | ISO 8601 timestamp of request submission. |
