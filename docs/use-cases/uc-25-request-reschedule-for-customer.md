**ID and Name:**  
UC-25 Request Reschedule For Customer

**Created By:**  

**Date Created:**  
2026-10-12

**Primary Actor:**  
Customer

**Secondary Actors:**  
Trainer

**Description:**  
Enables an authenticated Customer to submit a formal request to change the scheduled time of an upcoming 1-on-1 personal training workout session due to unexpected personal circumstances. The system validates the session eligibility against the advance notice threshold, records the proposed new time along with the stated reason, and dispatches an alert notification to the assigned Trainer for review and approval.

**Trigger:**  
Customer navigates to their scheduled workout session details and selects the option to request a reschedule.

**Preconditions:**  
1\. Customer has an active, authenticated session with the `CUSTOMER` role.  
2\. The target workout session exists in the system, belongs to the authenticated Customer, and is currently in `SCHEDULED` status.  
3\. The assigned personal coaching package (`customer_packages`) is active and has valid remaining sessions.

**Postconditions:**  
1\. The reschedule request is successfully created and recorded in the system with `PENDING` status.  
2\. The proposed new workout date, time, and explanatory reason are saved with the request.  
3\. The assigned Trainer receives a notification regarding the Customer's reschedule request.  
4\. The original workout session remains in `SCHEDULED` status pending the Trainer's decision.

**Normal Flow:**  
1\. Customer accesses the workout schedule or calendar view.  
2\. System retrieves and displays the list of upcoming scheduled workout sessions associated with the Customer.  
3\. Customer selects a specific scheduled workout session to modify.  
4\. System displays the detailed information of the session, including session date, time window, and assigned Trainer.  
5\. Customer clicks the request reschedule button.  
6\. System displays the reschedule request form containing fields for proposed new date, proposed start time, and reason.  
7\. Customer enters the proposed date, proposed start time, and reason for the reschedule request, then submits the form.  
8\. System validates the submitted data and verifies that the request satisfies the minimum advance notice requirement before the scheduled session start time (BR-042).  
9\. System verifies that the target workout session has not exceeded the maximum allowed reschedule limit of 2 times (BR-042).  
10\. System records the reschedule request with `PENDING` status, linking it to the target workout session, Customer, and assigned Trainer.  
11\. System dispatches a notification to the assigned Trainer indicating that a reschedule request is awaiting review.  
12\. System displays a confirmation message informing the Customer that the reschedule request has been sent successfully.

**Alternative Flows:**  
AF-1. Cancel Reschedule Form (Step 7): Customer decides not to request a reschedule and cancels the form. System discards all unsaved input and returns the Customer to the workout session details view without altering any data.

**Exceptions:**  
EX-01. Session Not Found (Step 3): The selected workout session record cannot be located in the database or has been removed. System terminates the operation and displays an error message.  
EX-02. Ineligible Session Status (Step 5): The workout session is no longer in `SCHEDULED` status (e.g., already `COMPLETED`, `CANCELLED`, or undergoing another active reschedule request). System prevents form submission and displays an error message indicating the session cannot be rescheduled.  
EX-03. Late Reschedule Request (Step 8): The submission does not meet the minimum advance notice window of 4 hours prior to the scheduled session start time (BR-042). System rejects the submission and displays an error message notifying the Customer that rescheduling under 4 hours is prohibited and subject to late cancellation policy (BR-043).  
EX-04. Reschedule Limit Exceeded (Step 9): The target session has already been rescheduled 2 times (BR-042). System halts processing and displays an error message informing the Customer that the maximum reschedule limit for this session has been reached.  
EX-05. Invalid Proposed Time (Step 8): The Customer submits a proposed date or time in the past or outside the gym operating hours. System highlights the invalid field and prompts the Customer to select a valid time slot.  
EX-06. Missing Required Information (Step 7): Customer submits the form without providing the required proposed time or explanation reason. System halts processing, highlights the missing fields, and prompts the Customer to complete all required information.

**Priority:**  
High

**Frequency of Use:**  
High (Daily)

**Business Rules:**  
- **BR-042 (Session Rescheduling):** Cho phép đổi lịch hẹn buổi tập tối đa trước 4 tiếng; mỗi buổi hẹn chỉ được đổi lịch tối đa không quá 2 lần (Session rescheduling is permitted up to 4 hours prior to start time; max 2 reschedules allowed per booked session).  
- **BR-043 (Late Cancellation & Rescheduling Boundary):** Yêu cầu thay đổi hoặc hủy lịch hẹn dưới 4 tiếng trước giờ tập bị coi là vi phạm chính sách thời gian tối thiểu; việc hủy lịch dưới 4 tiếng bị coi là 'Hủy muộn' và bị trừ 1 buổi tập trong gói của hội viên (Cancellation under 4 hours before session is classified as 'Late Cancellation' and forfeits 1 session entitlement).

**Other Information:**  
- Security: Only the Customer who owns the target workout session is authorized to initiate a reschedule request for that session.  
- Data Integrity: The original workout session schedule remains unchanged until the assigned Trainer reviews and approves the request.  
- Notification: System creates an in-app notification directed to the assigned Trainer upon successful submission of the request.

**Assumptions:**  
1\. Customer has an active personal training arrangement with an assigned Trainer.  
2\. The assigned Trainer will process the reschedule request through UC-40.4 Process Reschedule Request For Trainer.
