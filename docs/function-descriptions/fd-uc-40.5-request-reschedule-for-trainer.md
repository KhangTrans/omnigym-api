# 3.40.5 Function: Request Reschedule For Trainer

## 3.40.5.1 Function Description
Interface: Web Trainer Portal - Calendar & Reschedule Proposal Modal (/trainer/calendar) (UC-40.5)

## 3.40.5.2 Screen Layout

Figure 3.40.5.1: Trainer Reschedule Proposal Modal Based on Member Availability

Modal Header: Clock icon, title 'Propose Session Reschedule', subtitle showing target client, and close button ('X').

Current Scheduled Slot Summary: Card labeled 'CURRENT SCHEDULED SLOT' showing workout plan title, scheduled time range (HH:mm - HH:mm), and full date.

Select Proposed Date: Date picker field labeled 'Select Proposed Date *', defaulted or selectable to a future date.

Available Time Slots:
- Header & Status: Label 'Available Time Slots *', dynamic selection tag (e.g., 'Slot X Selected'), and member availability status banner (indicating registered availability or open flexible schedule).
- 8-Slot Grid: Standard 90-minute slots (Slot 1 to Slot 8) with time ranges, showing 'Free' (emerald with checkmark) for available slots or dimmed 'Busy' / specific unavailable reason.

Reason for Reschedule: Textarea labeled 'Reason for Reschedule *' with placeholder 'Enter explanation for the reschedule proposal (minimum 5 characters)...' (5 to 255 characters).

Reschedule Policy Box: Information banner outlining policy rules (minimum 4 hours advance notice, alignment with member schedule, client confirmation required).

Action Buttons: 'Cancel' button to discard and 'Submit Proposal' primary button (emerald background) to dispatch proposal to client.

Loading State: Loading indicator when fetching slots for a date; submit button displays spinner and 'Submitting...' when processing.

Error State: Inline error banner in soft red showing validation alerts (e.g., less than 4 hours advance, maximum reschedules reached, or conflicting slots).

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
