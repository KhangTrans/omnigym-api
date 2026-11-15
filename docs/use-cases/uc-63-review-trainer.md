ID and Name:
UC-63 Review Trainer
Created By:
Trần Nhật Khang
Date Created:
2026-11-04
Primary Actor:
Customer
Secondary Actors:
Trainer
Description:
Allows an authenticated Customer who has completed at least one 1-on-1 personal training session with a Trainer to submit a 1–5 star rating and written review on the trainer's profile. The system validates review eligibility, runs automated profanity screening, enforces a single-review constraint, recalculates the trainer's rolling 12-month average rating, and publishes the review.
Trigger:
Customer clicks the "Write a Review" button in the "Member Reviews" section on the trainer profile screen (/trainers/[id]).
Preconditions:
1. Customer has an active authenticated session in the system with the Customer role.
2. Customer has completed at least one workout session with the target Trainer (completedSessions >= 1).
3. Customer has an active personal training package with this Trainer.
4. Customer has not yet submitted a review for this Trainer (single-review rule).
Postconditions:
1. New trainer review record is saved into the database with star rating, comment, customer ID, and trainer ID.
2. Trainer's rolling 12-month average rating (rating_avg) is recalculated and updated.
3. The review appears in the "Member Reviews" section, and the "Write a Review" button transitions to "Edit Your Review".
Normal Flow:
1. Customer navigates to the trainer profile screen (/trainers/[id]).
2. System displays trainer information, credentials, packages, and the "Member Reviews" section with an eligibility check.
3. Customer scrolls to the "Member Reviews" section and confirms eligibility.
4. Customer clicks the "Write a Review" button.
5. System opens the "Trainer Review" modal displaying interactive 1–5 star selector, optional comment textarea (maximum 500 characters), character counter, and policy notes.(AF-01)
6. Customer clicks on a star icon to choose a rating (1 to 5 stars) and enters feedback into the "Your Review" textarea.
7. Customer clicks the "Submit Review" button.
8. System validates that star rating is between 1 and 5, checks comment length (max 500 characters), screens for profanity, verifies minimum 1 completed session, confirms active package, and ensures no duplicate review exists.
9. System saves the review record, recalculates the trainer's 12-month average rating score, closes the modal, displays a success toast notification, and renders the new review in the list.
Alternative Flows:
- AF-01. Cancel Review Writing:
Customer decides not to submit a review and clicks the "Cancel" button or the "X" close icon. System closes the modal without saving data.
Exceptions:
- EX-01. Ineligible Customer (Step 4):
Customer has not completed any session with the trainer or does not have an active package. System displays an eligibility error message and hides or disables the review button.
- EX-02. Duplicate Review Exists (Step 4):
Customer has already submitted a review for this trainer. System displays an informative prompt directing the Customer to use the edit review feature (UC-65).
- EX-03. Profanity Detected (Step 8):
The comment content contains offensive or vulgar words. System rejects the submission with a content policy violation error.
- EX-04. Invalid Star Rating (Step 8):
Star rating is missing or outside the range of 1 to 5. System displays a validation error prompting the Customer to select a rating.
Priority:
High
Frequency of Use:
High (After completing training milestones)
Business Rules:
BR-054, BR-056
Other Information:
- Rating Algorithm: Weighted rolling 12-month arithmetic mean rounded to 1 decimal place.
- Content Moderation: Automated keyword filter.
Assumptions:
Trainer profile exists and is published in the system.
