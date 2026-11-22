ID and Name:
UC-31 Submit Customer Workout Feedback
Created By:
Trần Nhật Khang
Date Created:
2026-11-03
Primary Actor:
Customer
Secondary Actors:
Trainer
Description:
Allows an authenticated Customer to submit physical sensation, exertion, and satisfaction feedback for a completed 1-on-1 personal training session. The customer rates overall satisfaction, fatigue level, soreness level, completion percentage, and enters personal bodily feedback within a 48-hour post-session window under a single-submission policy. The feedback is stored and integrated directly into the trainer's session evaluation console to guide future program adjustments.
Trigger:
Customer clicks the "Feedback" button on a completed workout session card in the workout schedule screen (/workout).
Preconditions:
1. Customer has an active authenticated session in the system with the Customer role.
2. The target workout session exists in the system database, belongs to the authenticated Customer, and is in "COMPLETED" status.
3. Current time is within 48 hours of session completion.
4. The workout session has not yet received customer feedback (single-submission rule).
Postconditions:
1. Customer feedback payload (satisfaction score, fatigue, soreness, completion rate, physical notes, and submission timestamp) is saved to the session record.
2. The session card on the customer workout calendar updates to display the "Feedback Sent ✓" badge.
3. The feedback data is made available to the assigned Trainer in their session review console.
Normal Flow:
1. User opens the workout schedule screen.
2. User clicks the "Feedback" button on a completed session. (AF-01, EX-01, EX-02)
3. User selects a satisfaction rating, adjusts the fatigue, soreness, and completion rate sliders, and enters physical sensation notes.
4. User clicks the "Send Feedback to Coach" button. (EX-03, EX-04, EX-05)
Alternative Flows:
- AF-01. Cancel Feedback Submission:
Customer decides not to submit feedback and clicks the "Cancel" button or the "X" close icon. System closes the modal without saving data and returns to the workout calendar view.
Exceptions:
- EX-01. Session Not Found:
The workout session does not exist or does not belong to the authenticated Customer. System terminates the request and displays an error message.
- EX-02. Ineligible Session Status:
The workout session is not in "COMPLETED" status. System disables or blocks the feedback trigger and displays an error message.
- EX-03. Feedback Window Expired:
More than 48 hours have elapsed since the session ended. System rejects the submission and displays an error notification stating feedback is only accepted within 48 hours.
- EX-04. Duplicate Feedback Submission:
Feedback has already been recorded for this workout session. System rejects the submission and displays an error message indicating feedback can only be submitted once.
- EX-05. Invalid Feedback Payload:
Required ratings are missing or out of valid ranges (satisfaction not 1–5, sliders outside 1–10, or notes exceeding 1000 characters). System highlights invalid fields and prompts Customer to correct them.
Priority:
Medium
Frequency of Use:
High (After each completed PT session)
Business Rules:
BR-043
Other Information:
- Security: Restricted to session owner (Role.CUSTOMER) via JWT authentication.
- Data Integrity: Immutable single-submission feedback record.
- Integration: Synchronized with Trainer's session management panel.
Assumptions:
The session was verified and marked COMPLETED by either customer verification or trainer sign-off.
