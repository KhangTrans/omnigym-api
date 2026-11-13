ID and Name:
UC-64 Update Gym Review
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
1. Customer navigates to the gym information and reviews screen (/gym-info).
2. System displays gym facility overview, photos, overall score, and the customer's published review card with action buttons.
3. Customer clicks the "Edit Your Review" button on their review card.
4. System opens the "Edit Gym Review" modal pre-populated with current star rating and comment text, displaying remaining edit attempts and character counter.(AF-01)
5. Customer modifies the star rating (1–5 stars) and edits the feedback comment in the textarea.
6. Customer clicks the "Update Review" button.
7. System validates star rating (1–5), verifies comment length (max 500 characters), screens for profanity, verifies ownership, confirms active membership package, and ensures edit count is under 2.
8. System updates the review record with new values, increments edit_count, recalculates gym overall metrics, closes the modal, displays a success toast notification, and refreshes the review display with an "(Edited)" badge.
Alternative Flows:
- AF-01. Cancel Review Update:
Customer decides not to save changes and clicks the "Cancel" button or the "X" close icon. System closes the modal and discards modifications.
Exceptions:
- EX-01. Review Not Found (Step 3):
The gym review record does not exist or does not belong to the Customer. System terminates the request and displays an error message.
- EX-02. Edit Limit Exceeded (Step 3):
The review has already been edited 2 times in the current package cycle. System disables the edit button and displays an error notification stating the edit quota has been reached.
- EX-03. Package Expired (Step 7):
The customer's membership package has expired. System rejects the modification and displays an error notification.
- EX-04. Profanity Detected (Step 7):
The revised comment text contains prohibited language. System rejects the submission and displays a moderation error alert.
- EX-05. Invalid Rating Value (Step 7):
The star rating is missing or out of bounds (not 1–5). System displays a validation error message.
Priority:
Medium
Frequency of Use:
Low (Occasional revisions)
Business Rules:
BR-054, BR-057
Other Information:
- Audit Trail: Immutable logging of previous rating and revision count.
- Quota: Counter resets to 1 upon membership package renewal.
Assumptions:
Customer has an active membership package and an existing gym review.
