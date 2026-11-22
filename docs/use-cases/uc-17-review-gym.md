ID and Name:
UC-17 Review Gym
Created By:
Trần Nhật Khang
Date Created:
2026-10-15
Primary Actor:
Customer
Secondary Actors:
None
Description:
Allows an authenticated Customer to submit a 1–5 star rating and qualitative review for the OmniGym facility and services. The system validates the member's eligibility through active or past package ownership and verified physical check-in history, screens comment text for profanity, calculates facility aggregate scores, and saves the review in the database.
Trigger:
Customer clicks the "Write a Review" button in the reviews section on the gym information screen (/gym-info).
Preconditions:
1. Customer has an active authenticated session in the system with the Customer role.
2. Customer account is in active status.
3. Customer owns at least one gym package with "ACTIVE" or "EXPIRED" status.
4. Customer has completed at least one verified physical check-in recorded in the system.
Postconditions:
1. A new gym review record is saved into the database with star rating, feedback comment, and submission timestamp.
2. Facility overall rating score and star distribution metrics are recalculated.
3. The review appears in the member reviews section, and the "Write a Review" button transitions to "Edit Your Review".
Normal Flow:
1. User opens the gym information screen.
2. User clicks the "Write a Review" button. (AF-02)
3. User selects a star rating and enters feedback in the comment field.
4. User clicks the "Submit Review" button. (AF-01, EX-01, EX-02, EX-03, EX-04, EX-05)
Alternative Flows:
- AF-01. Overwrite Existing Review:
Customer has previously submitted a gym review. System identifies the existing review record, updates the rating and comment fields with newly submitted values, saves the updated timestamp, closes the modal, and refreshes the feed.
- AF-02. Cancel Review Entry:
Customer decides not to submit a review and clicks the "Cancel" button or the "X" close icon. System closes the modal without saving data.
Exceptions:
- EX-01. Ineligible Account Status:
The customer account is suspended or not found. System rejects the submission and displays a forbidden access error message.
- EX-02. No Package Purchased:
The customer has never purchased a membership or training package. System rejects the review with an error message stating package ownership is required.
- EX-03. No Check-in History:
The customer has no completed physical check-ins recorded. System rejects the review with an error message stating at least one verified check-in is required before reviewing.
- EX-04. Profanity Detected:
The comment text contains restricted or offensive words. System rejects the submission with a content policy violation error.
- EX-05. Invalid Star Rating:
Star rating is missing or outside the range of 1 to 5. System displays a validation error message prompting the Customer to select a rating.
Priority:
Medium
Frequency of Use:
Low (As needed)
Business Rules:
BR-054, BR-087
Other Information:
- Security: Protected by JWT authentication and role authorization guards (Role.CUSTOMER).
- Anti-Spam: Strict validation requiring package purchase and physical gym check-in before permitting reviews.
Assumptions:
1. Customer has a device connected to the internet capable of submitting reviews.
2. The gym operates as a single standalone facility without branch divisions.
