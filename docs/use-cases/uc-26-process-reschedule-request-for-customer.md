ID and Name:
UC-26 Process Reschedule Request For Customer
Created By:
Trần Nhật Khang
Date Created:
2026-11-04
Primary Actor:
Customer
Secondary Actors:
Trainer
Description:
Allows an authenticated Customer to review and process a session reschedule proposal initiated by their assigned Trainer. From the workout calendar, the Customer inspects the proposed new date, time slot, and reason provided by the Trainer, and can choose to either accept or decline the proposal. Upon acceptance, the system validates slot availability and updates the official session timing while clearing pending reschedule flags. If declined, the original schedule is retained.
Trigger:
Customer clicks the "Accept New Time" button (or "Decline" button) on the pending reschedule proposal banner in the "Session Detail" modal on the workout schedule screen.
Preconditions:
1. Customer has an active authenticated session in the system with the Customer role.
2. The target workout session exists in the system database, belongs to the authenticated Customer, and is in "SCHEDULED" status.
3. The workout session has an active pending reschedule proposal initiated by the Trainer (reschedule_time is not null).
Postconditions:
1. If accepted: The session's official startTime and endTime are updated to the proposed time slot, and reschedule_time and reschedule_reason are cleared.
2. If declined: The original session timing is preserved, and reschedule_time and reschedule_reason are cleared.
3. An in-app notification is dispatched to the assigned Trainer with the customer's decision.
4. The workout schedule calendar refreshes to reflect the updated schedule and remove the pending proposal banner.
Normal Flow:
1. Customer navigates to the workout schedule screen (/workout).
2. System displays the workout schedule calendar with upcoming sessions, status badges, and pending reschedule indicators.
3. Customer clicks on an upcoming scheduled session card that has a pending reschedule indicator.
4. System opens the "Session Detail" modal prominently featuring the reschedule review banner with proposed date/time, Trainer explanation, and action buttons.(AF-02)
5. Customer reviews the proposed schedule details and clicks the "Accept New Time" button.(AF-01)
6. System validates the request, verifies that the session is in "SCHEDULED" status, and confirms an active pending proposal exists.
7. System performs conflict validation: confirms the proposed time is in the future, does not exceed package expiration (end_date), does not land on an approved trainer day off, and does not overlap with existing confirmed sessions of either party.
8. System updates the workout session record in the database: sets startTime to proposed start time, adjusts endTime accordingly, and clears reschedule_time and reschedule_reason.
9. System dispatches an in-app confirmation notification to the assigned Trainer, closes the modal, displays a success toast notification, and refreshes the workout schedule calendar.
Alternative Flows:
- AF-01. Customer Declines Reschedule Proposal:
Customer clicks the "Decline" button on the proposal banner. System clears the pending proposal fields from the workout session record, preserves the original session timing, dispatches a rejection notification to the Trainer, closes the modal, and refreshes the calendar.
- AF-02. Close Session Without Decision:
Customer decides not to respond yet and clicks the "X" close icon. System closes the modal without altering the pending proposal state.
Exceptions:
- EX-01. Session Not Found (Step 4):
The target workout session does not exist in the database or does not belong to the authenticated Customer. System terminates processing and displays an error notification.
- EX-02. Ineligible Session Status (Step 6):
The session is no longer in "SCHEDULED" status or the pending proposal has already been processed or cancelled. System terminates the request and displays an error message.
- EX-03. Proposed Time in Past (Step 7):
The proposed reschedule time has already passed. System aborts the update and displays an error message stating the proposed time has expired.
- EX-04. Package Expiration Exceeded (Step 7):
The proposed time falls after the customer's active personal training package expiration date. System rejects acceptance and displays an error message.
- EX-05. Schedule Slot Conflict (Step 7):
The proposed time slot conflicts with a newly scheduled booking or approved day off of the Trainer, or an existing session of the Customer. System aborts update and displays a schedule conflict error message.
Priority:
High
Frequency of Use:
High (Daily as needed)
Business Rules:
BR-042
Other Information:
- Security: Restricted to session owner (Role.CUSTOMER) via JWT authentication and customer ID verification.
- Data Integrity: Preserves exercises, sets, reps, and plan associations during schedule time updates.
- Notification: Dispatches real-time in-app notification to the assigned Trainer upon decision.
Assumptions:
The Personal Trainer and Customer are connected through an active 1-on-1 personal training package.
