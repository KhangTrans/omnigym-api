ID and Name:
UC-21 Update Gym Review
Created By:
Trần Nhật Khang
Date Created:
2026-11-04
Primary Actor:
Customer
Secondary Actors:
None
Description:
Allows an authenticated Customer to modify their existing facility review for OmniGym. The customer can update their 1–5 star rating and comment text. The system enforces an edit quota of maximum 2 revisions per active membership package cycle, screens for profanity, increments the revision counter, recalculates facility rating metrics, and logs the change in the audit trail.
Trigger:
Customer clicks the "Edit Your Review" button on the gym information and reviews screen (/gym-info).
Preconditions:
1. Customer has an active authenticated session in the system with the Customer role.
2. Customer has an existing gym review record in the database.
3. Customer has an active membership package cycle.
4. The review has been edited fewer than 2 times in the current package cycle (edit_count < 2).
Postconditions:
1. Updated rating, comment, incremented edit_count, and updated_at timestamp are saved to the review record.
2. Facility overall rating score and star distribution are recalculated.
3. The review displays an "(Edited)" badge on the public gym review feed.
4. An audit log entry is written for administrative accountability.
Normal Flow:
1. User opens the gym information and reviews screen.
2. User clicks the "Edit Your Review" button. (AF-01, EX-01, EX-02)
3. User changes the star rating and enters feedback in the comment field.
4. User clicks the "Save Changes" button. (EX-03, EX-04, EX-05)
Alternative Flows:
- AF-01. Cancel Review Update:
Customer decides not to save changes and clicks the "Cancel" button or the "X" close icon. System closes the modal and discards modifications.
Exceptions:
- EX-01. Review Not Found:
The gym review record does not exist or does not belong to the Customer. System terminates the request and displays an error message.
- EX-02. Edit Limit Exceeded:
The review has already been edited 2 times in the current package cycle. System disables the edit button and displays an error notification stating the edit quota has been reached.
- EX-03. Package Expired:
The customer's membership package has expired. System rejects the modification and displays an error notification.
- EX-04. Profanity Detected:
The revised comment text contains prohibited language. System rejects the submission and displays a moderation error alert.
- EX-05. Invalid Rating Value:
The star rating is missing or out of bounds (not 1–5). System displays a validation error message.
Priority:
Medium
Frequency of Use:
Low (Occasional revisions)
Business Rules:
BR-054, BR-055, BR-072, BR-087
Other Information:
- Audit Trail: Immutable logging of previous rating and revision count.
- Quota: Counter resets to 1 upon membership package renewal.
Assumptions:
Customer has an active membership package and an existing gym review.
