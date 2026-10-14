**ID and Name:**  
UC-26 Process Reschedule Request For Customer

**Created By:**  

**Date Created:**  
2026-10-12

**Primary Actor:**  
Customer

**Secondary Actors:**  
Trainer

**Description:**  
Enables an authenticated Customer to review a reschedule proposal or response submitted by their assigned Personal Trainer for an existing workout session. Upon the Customer's review and confirmation, the system updates the reschedule request status and automatically synchronizes the new workout session schedule across both the Customer's calendar and the Trainer's schedule.

**Trigger:**  
Customer opens a pending reschedule notification or selects a reschedule request awaiting review from the schedule management view.

**Preconditions:**  
1\. Customer has an active, authenticated session with the `CUSTOMER` role.  
2\. A reschedule request associated with the Customer's workout session exists in the system with `PENDING` status.  
3\. The target workout session belongs to an active personal training package.

**Postconditions:**  
1\. The reschedule request status is updated to `APPROVED`.  
2\. The target workout session is updated with the agreed new start and end times.  
3\. The new session time is reflected on both the Customer's and Trainer's calendars.  
4\. An automated notification is sent to the assigned Trainer confirming the Customer's decision.

**Normal Flow:**  
1\. Customer accesses the notification center or schedule interface.  
2\. System retrieves and displays the pending reschedule request details, including the original session time, Trainer's proposed new date and time, and the stated reason.  
3\. Customer reviews the proposed reschedule details.  
4\. Customer selects the action to accept the proposed reschedule.  
5\. System validates that the proposed time slot remains available without schedule conflicts for either party.  
6\. System verifies that the target workout session has not exceeded the maximum allowed reschedule limit of 2 times (BR-042).  
7\. System updates the reschedule request status to `APPROVED`.  
8\. System updates the target workout session (`WorkoutSession`) with the new start time, new end time, and increments the reschedule count.  
9\. System synchronizes the updated session schedule across the Customer's calendar and the Trainer's working schedule.  
10\. System dispatches an automated confirmation notification to the assigned Trainer.  
11\. System displays a success message confirming the updated workout session schedule to the Customer.

**Alternative Flows:**  
AF-1. Reject Reschedule Proposal (Step 4): Customer rejects the proposed new time from the Trainer. System prompts for an optional rejection reason, records the rejection, updates the request status to `REJECTED`, retains the original workout session schedule, and notifies the Trainer.  
AF-2. Propose Alternative Time (Step 4): Customer does not accept the proposed time and selects another available time slot. System records the counter-proposal, updates the request, and dispatches a notification returning the request to the Trainer for review.

**Exceptions:**  
EX-01. Reschedule Request Not Found (Step 2): The reschedule request cannot be located in the database or has been deleted. System terminates the operation and displays an error message.  
EX-02. Request Already Processed (Step 4): The reschedule request has already been approved, rejected, or cancelled by another process. System prevents redundant modification and prompts the Customer to refresh the view.  
EX-03. Schedule Time Slot Conflict (Step 5): The proposed time slot conflicts with another scheduled session or registered day off for the Trainer or Customer. System displays a scheduling conflict error message and prompts the Customer to choose an alternative time or reject the request.  
EX-04. Reschedule Limit Exceeded (Step 6): The workout session has already reached the maximum allowed reschedule limit of 2 times (BR-042). System halts processing and displays an error message informing the Customer that the maximum reschedule limit for this session has been reached.

**Priority:**  
High

**Frequency of Use:**  
High (Daily)

**Business Rules:**  
- **BR-042 (Session Rescheduling):** Cho phép đổi lịch hẹn buổi tập tối đa trước 4 tiếng; mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần (Session rescheduling is permitted up to 4 hours prior to start time; max 2 reschedules allowed per booked session).

**Other Information:**  
- Security: Only the Customer who owns the target workout session is authorized to review and respond to the reschedule request.  
- Data Integrity: The update of the request status, workout session schedule, and calendar synchronization must execute atomically within a single database transaction.  
- Notification: System creates an in-app notification directed to the assigned Trainer upon the Customer's completion of the review.

**Assumptions:**  
1\. The assigned Trainer has previously submitted a proposed schedule change or responded to an existing session request.  
2\. The workout session duration remains consistent with the original booking duration.
