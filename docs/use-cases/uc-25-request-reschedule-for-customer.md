ID and Name:
UC-25 Request Reschedule For Customer
Created By:
Trần Nhật Khang
Date Created:
2026-11-02
Primary Actor:
Customer
Secondary Actors:
Trainer
Description:
Allows an authenticated Customer to request a schedule change for an upcoming 1-on-1 personal training workout session directly from the workout calendar interface. The system displays the assigned Trainer's 8 standard 90-minute time slots for a chosen date with real-time availability badges, automatically filtering out conflicting bookings, trainer approved days off, past slots, and slots violating the 4-hour advance notice rule. Upon selecting an open slot and entering an explanatory reason, the proposal is submitted to the assigned Trainer for review while enforcing the 2-time reschedule limit and package expiration constraints.
Trigger:
Customer clicks the "Request Reschedule" button in the footer of the "Session Detail" modal on the workout schedule screen.
Preconditions:
1. Customer has an active authenticated session in the system with the Customer role.
2. The target workout session exists in the system database, belongs to the authenticated Customer, and is in "SCHEDULED" status.
3. The workout session has been rescheduled fewer than 2 times (reschedule_count < 2).
4. Current time is at least 4 hours prior to the original session start time.
5. The associated personal training package is active and has not expired.
Postconditions:
1. Proposed reschedule start time (reschedule_time) and reason (reschedule_reason) are saved into the database.
2. The workout session remains in "SCHEDULED" status with a pending reschedule flag awaiting Trainer review.
3. An in-app notification is dispatched to the assigned Trainer.
4. The workout calendar interface refreshes to display the pending reschedule indicator on the session card.
Normal Flow:
1. User opens the workout schedule screen.
2. User clicks an upcoming scheduled workout session.
3. User clicks the "Request Reschedule" button in the "Session Detail" modal. (AF-02, EX-02, EX-03, EX-04)
4. User clicks the "Select Proposed Date" field and selects a preferred workout date. (EX-01, EX-06, EX-07)
5. User clicks an available time slot marked "Free".
6. User clicks the "Reason for Reschedule" field and enters a reason with at least 5 characters.
7. User clicks the "Submit Request" button. (AF-01, EX-05, EX-08)
Alternative Flows:
- AF-01. Overwrite Pending Reschedule Request:
A pending reschedule proposal already exists for this workout session. System overwrites the pending proposal timestamp and reason with the newly submitted values while preserving the original session schedule and awaiting Trainer confirmation.
- AF-02. Cancel Reschedule Request:
Customer decides not to request a reschedule and clicks the "Cancel" button or the "X" close icon. System closes the "Request Session Reschedule" dialog without saving data and returns to the session view.
Exceptions:
- EX-01. Session Not Found:
The selected session record does not exist in the database or does not belong to the authenticated Customer. The system terminates the request and displays an error message.
- EX-02. Ineligible Session Status:
The session is not in "SCHEDULED" status (e.g., already completed or cancelled). The system disallows rescheduling and displays a toast error notification.
- EX-03. Reschedule Limit Exceeded:
The session has already reached the maximum limit of 2 reschedules. The system blocks the reschedule trigger and displays an error message stating the maximum reschedule limit has been reached.
- EX-04. Late Reschedule Request:
The current session start time is less than 4 hours from the current time. The system rejects the operation and displays a toast notification indicating that rescheduling is only permitted at least 4 hours prior to session start.
- EX-05. Invalid Reschedule Input:
The proposed date or time is invalid, in the past, under 4 hours from current time, identical to current session time, or the reason is shorter than 5 characters. The system rejects the submission and displays validation error messages.
- EX-06. Package Expiration Exceeded:
The proposed reschedule time falls beyond the expiration date of the active personal training package (end_date). The system aborts the operation and displays an error message prompting the User to select an earlier date.
- EX-07. Trainer Unavailable on Selected Date:
The Trainer has an approved day off on the selected date. The system marks the slots as unavailable and prompts the User to select another date.
- EX-08. Schedule Slot Conflict:
The selected time slot conflicts with another scheduled session of the Trainer or User. The system rejects the request and prompts the User to select another available slot.
Priority:
High
Frequency of Use:
Medium (Weekly/Monthly as needed)
Business Rules:
BR-042
Other Information:
- Security: Access is restricted to authenticated users with the Customer role; ownership is enforced via session customer ID verification.
- Authorization: Customer initiates the reschedule request with proposed time and reason; Trainer retains approval authority.
- Data Integrity: The original session schedule (startTime, endTime) remains preserved while reschedule_time and reschedule_reason store the pending proposal.
- Notification: Dispatches an in-app notification to the assigned Trainer upon submission.
Assumptions:
1. All 1-on-1 personal training sessions adhere to OmniGym's 8 standard 90-minute time slot framework.
2. The gym facility operates on a unified schedule system without multi-branch discrepancies.
