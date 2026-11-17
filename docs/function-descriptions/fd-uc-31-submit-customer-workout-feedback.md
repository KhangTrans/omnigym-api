# 3.31 Function: Submit Customer Workout Feedback

## 3.31.1 Function Description
Interface: Web Customer Portal - Workout Calendar & Feedback Modal (/workout) (UC-31)

## 3.31.2 Screen Layout

Figure 3.31.1: Customer Post-Workout Physical Experience & Feedback Modal

Header & Session Summary: Modal title 'Workout Feedback' with activity icon, plan title, coach name, session completion timestamp, and close button ('X').
Overall Satisfaction Rating: 5-star interactive rating component with dynamic emotion labels (1: Unsatisfactory to 5: Excellent).
Physical Sensations Slider Metrics:
- Fatigue & Energy Level Slider: 1-10 range slider transitioning from green (light/energetic) to red (exhausted).
- Muscle Soreness Slider: 1-10 range slider measuring muscle tightness and soreness.
- Workout Completion Rate Slider: 1-10 range slider measuring adherence to target exercises and prescribed intensity.
Physical Notes & Coach Message Textarea: Multi-line text field allowing member to record specific joint discomfort, soreness notes, or suggestions (up to 1000 characters).
Action Buttons: Secondary 'Cancel' button to discard and primary 'Submit Feedback' button (emerald styling) to persist feedback.
Loading State: Displays spinner icon and disabled state on 'Submit Feedback' button during submission.
Empty / Error State: Displays warning banner if session is not yet completed, if the 48-hour submission window has elapsed, or if feedback has already been submitted.

## 3.31.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| sessionId | Unique UUID of the completed workout session in URL path (Required, UUIDv4 format). |
| satisfactionScore | Overall satisfaction rating score (Required, integer 1 to 5). |
| fatigueLevel | Perceived physical exhaustion level (Required, integer 1 to 10). |
| sorenessLevel | Muscle tightness and soreness level (Required, integer 1 to 10). |
| completionRate | Adherence and completion percentage score (Required, integer 1 to 10). |
| physicalNotes | Qualitative physical observations and coach notes (Optional, string up to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| sessionId | Unique UUID of the workout session. |
| status | Session lifecycle status ('COMPLETED'). |
| satisfactionScore | Submitted overall satisfaction score. |
| fatigueLevel | Recorded physical fatigue metric. |
| sorenessLevel | Recorded muscle soreness metric. |
| completionRate | Recorded completion percentage score. |
| physicalNotes | Recorded member physical notes. |
| submittedAt | ISO 8601 timestamp of feedback submission. |
