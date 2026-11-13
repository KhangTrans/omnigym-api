ID and Name:
UC-65 Update Trainer Review
Created By:
Trần Nhật Khang
Date Created:
2026-11-04
Primary Actor:
Customer
Secondary Actors:
Trainer
Description:
Allows an authenticated Customer to update their existing review for an assigned Personal Trainer. The customer can adjust their 1–5 star rating and comment text. The system verifies that the customer's personal training package is active, enforces a maximum edit limit of 2 revisions per package cycle, screens for profanity, recalculates the trainer's rolling 12-month average rating, and updates the review with an "(Edited)" indicator.
Trigger:
Customer clicks the "Edit Your Review" button on the trainer profile screen (/trainers/[id]).
Preconditions:
1. Customer has an active authenticated session in the system with the Customer role.
2. Customer has an existing review record for this Trainer in the database.
3. Customer has an active personal training package with this Trainer and completed at least 1 session.
4. The review has been edited fewer than 2 times in the current package cycle (edit_count < 2).
Postconditions:
1. Updated star rating, comment, incremented edit_count, and updated_at timestamp are saved to the review record.
2. Trainer's rolling 12-month average rating is recalculated and updated in the database.
3. The review appears with an "(Edited)" indicator on the trainer profile.
4. An audit log entry is recorded with previous and new ratings.
Normal Flow:
1. Customer navigates to the trainer profile screen (/trainers/[id]).
2. System displays trainer information and the "Member Reviews" section showing the customer's previously submitted review card.
3. Customer clicks the "Edit Your Review" button on their review card.
4. System opens the "Edit Trainer Review" modal pre-populated with current star rating and comment, displaying remaining edit quota and character counter.(AF-01)
5. Customer adjusts the star rating (1–5 stars) and edits the review comment in the textarea.
6. Customer clicks the "Update Review" button.
7. System validates star rating (1–5), checks comment length (max 500 characters), screens for profanity, verifies ownership, confirms active package, and checks that edit count is under 2.
8. System updates the review record, increments edit_count, recalculates the trainer's rolling 12-month rating, closes the modal, displays a success toast notification, and refreshes the review display with an "(Edited)" badge.
Alternative Flows:
- AF-01. Cancel Trainer Review Edit:
Customer decides not to save changes and clicks the "Cancel" button or the "X" close icon. System closes the modal without saving data.
Exceptions:
- EX-01. Review Not Found (Step 3):
The review record does not exist or does not belong to the authenticated Customer. System terminates the request and displays an error message.
- EX-02. Edit Limit Exceeded (Step 3):
The review has already been edited 2 times in the current package cycle. System disables the edit trigger and displays an error notification stating the maximum edit limit has been reached.
- EX-03. Package Expired (Step 7):
The customer's training package with this trainer has expired. System rejects the update and displays an error notification.
- EX-04. Profanity Detected (Step 7):
The modified comment contains vulgar or blacklisted keywords. System rejects submission with a content policy violation error.
- EX-05. Invalid Star Rating (Step 7):
The star rating is missing or invalid. System displays a validation error message.
Priority:
Medium
Frequency of Use:
Low (Occasional revisions)
Business Rules:
BR-054, BR-056, BR-057
Other Information:
- Audit Trail: Immutable logging of trainer review modifications.
- Real-time: Recalculates trainer rolling rating average upon save.
Assumptions:
Customer has an active training contract with the trainer.
