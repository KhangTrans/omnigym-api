# 3.40.5 Function: Request Reschedule For Trainer

## 3.40.5.1 Function Description
Interface: Web Trainer Portal - Calendar & Reschedule Proposal Modal (/trainer/calendar) (UC-40.5)

## 3.40.5.2 Screen Layout

Figure 3.40.5.1: Trainer Reschedule Proposal Modal Based on Member Availability

Header & Target Session Context: Modal title 'Propose Session Reschedule' with clock icon, client name subtitle, current session time card, and close button ('X').
Target Date Picker: HTML date input field allowing trainer to pick a target future date, constrained to current or future dates.
Member Registered Availability Indicator: Visual status banner indicating whether the student has pre-set availability hours for the selected day of the week ('Student has registered availability' vs 'Open flexible schedule').
Standard Time Slots Grid: 8-slot interactive grid of standard 90-minute time slots (05:00-06:30, 07:00-08:30, 09:00-10:30, 11:00-12:30, 13:00-14:30, 15:00-16:30, 17:00-18:30, 19:00-20:30). Each card displays availability status ('Free' with checkmark, or dimmed 'Unavailable' with specific badges such as 'Not in member schedule', 'Trainer booked', 'Member booked', or 'Approved day off').
Reschedule Rationale Textarea: Multi-line text field for the trainer to explain the reschedule reason to the student (5 to 255 characters).
Action Buttons: Secondary 'Cancel' button to discard and primary 'Submit Proposal' button (emerald background) to dispatch proposal to student.
Loading State: Displays spinner animation in slot container during availability lookup and on 'Submit Proposal' button during submission.
Empty / Error State: Displays toast or inline alert when session falls outside the 4h-12h reschedule window, when maximum reschedules (2) are reached, or when conflicts occur.

## 3.40.5.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| sessionId | Unique UUID of the workout session in URL path (Required, UUIDv4 format). |
| date | Query parameter specifying target date for available slot calculation (Required for slot query, format YYYY-MM-DD). |
| proposedStartTime | Proposed new session start time in ISO 8601 format (Required for request submission, must be >= now + 4 hours). |
| reason | Explanatory rationale providing context for the reschedule request (Required, string with 5 to 255 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| sessionId | Unique UUID of the workout session. |
| currentStartTime | Original official start time of the session in ISO 8601 format. |
| proposedStartTime | Proposed new start time awaiting member response in ISO 8601 format. |
| reason | Trainer's explanatory reason. |
| status | Session lifecycle status ('SCHEDULED'). |
| customerName | Full name of the member/customer. |
| requestedAt | ISO 8601 timestamp of request submission. |
