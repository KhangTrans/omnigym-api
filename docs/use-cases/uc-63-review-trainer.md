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
1. User opens the trainer profile screen.
2. User clicks the "Write a Review" button in the "Member Reviews" section. (AF-01, EX-01, EX-02)
3. User selects a star rating and enters feedback in the "Your Review" field.
4. User clicks the "Submit Review" button. (EX-03, EX-04)
Alternative Flows:
- AF-01. Cancel Review Writing:
Customer decides not to submit a review and clicks the "Cancel" button or the "X" close icon. System closes the modal without saving data.
Exceptions:
- EX-01. Ineligible Customer:
Customer has not completed any session with the trainer or does not have an active package. System displays an eligibility error message and hides or disables the review button.
- EX-02. Duplicate Review Exists:
Customer has already submitted a review for this trainer. System displays an informative prompt directing the Customer to use the edit review feature (UC-65).
- EX-03. Profanity Detected:
The comment content contains offensive or vulgar words. System rejects the submission with a content policy violation error.
- EX-04. Invalid Star Rating:
Star rating is missing or outside the range of 1 to 5. System displays a validation error prompting the Customer to select a rating.
Priority:
High
Frequency of Use:
High (After completing training milestones)
Business Rules:
BR-054, BR-055, BR-056, BR-087
Other Information:
- Rating Algorithm: Weighted rolling 12-month arithmetic mean rounded to 1 decimal place.
- Content Moderation: Automated keyword filter.
Assumptions:
Trainer profile exists and is published in the system.
