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
Customer clicks the "Give Feedback" button on a completed workout session card in the workout schedule screen (/workout).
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
1. Customer navigates to the workout schedule screen (/workout).
2. System displays the personal training calendar with completed and upcoming workout sessions.
3. Customer locates a completed session card displaying the "Give Feedback" action button.
4. Customer clicks the "Give Feedback" button on the completed session card.
5. System opens the "Customer Workout Feedback" modal displaying workout summary, interactive 5-star satisfaction rating, 1-10 fatigue slider, 1-10 soreness slider, 1-10 completion rate slider, and a "Physical Sensation Notes" textarea.(AF-01)
6. Customer selects the star rating (1–5 stars), adjusts fatigue, soreness, and completion rate sliders, and enters qualitative comments into the "Physical Sensation Notes" field.
7. Customer clicks the "Send Feedback" button.
8. System validates that the satisfaction score is between 1 and 5, scale metrics are between 1 and 10, physical notes do not exceed 1000 characters, the session is completed, submission is within 48 hours, and no prior feedback exists.
9. System saves the feedback data into the database, closes the modal, displays a success toast notification, and updates the session card badge to "Feedback Sent ✓".
Alternative Flows:
- AF-01. Cancel Feedback Submission:
Customer decides not to submit feedback and clicks the "Cancel" button or the "X" close icon. System closes the modal without saving data and returns to the workout calendar view.
Exceptions:
- EX-01. Session Not Found (Step 4):
The workout session does not exist or does not belong to the authenticated Customer. System terminates the request and displays an error message.
- EX-02. Ineligible Session Status (Step 4):
The workout session is not in "COMPLETED" status. System disables or blocks the feedback trigger and displays an error message.
- EX-03. Feedback Window Expired (Step 8):
More than 48 hours have elapsed since the session ended. System rejects the submission and displays an error notification stating feedback is only accepted within 48 hours.
- EX-04. Duplicate Feedback Submission (Step 8):
Feedback has already been recorded for this workout session. System rejects the submission and displays an error message indicating feedback can only be submitted once.
- EX-05. Invalid Feedback Payload (Step 8):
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
