ID and Name: UC-17 Review Gym

Created By:

Date Created: 2026-10-15

Primary Actor: Customer

Secondary Actors: None

Description: Allows a Customer to submit a star rating and qualitative evaluation of the gym facility and services. The system validates the member's eligibility through package ownership and check-in history, screens the text for profanity, and permanently stores the review in the database.

Trigger: Customer clicks the review submission action on the gym information page or review modal.

Preconditions:

1. Customer is authenticated in the system with an active session.
2. Customer owns at least one gym package recorded in `customer_packages` with status `ACTIVE` or `EXPIRED`.
3. Customer has successfully completed at least one verified physical check-in recorded in `check_in_logs`.

Postconditions:

1. A new gym review record is created in `gym_reviews` with the provided rating and sanitized feedback, or the customer's existing review is updated.
2. The system associates the review record with the customer's identifier `cus_id` and timestamp `created_at`.
3. A successful submission confirmation is displayed to the Customer.

Normal Flow:

1. Customer opens the gym information page and navigates to the review section.
2. Customer clicks the review submission button.
3. System opens the review dialog displaying the rating selector and comment input field.
4. Customer selects a star rating value between 1 and 5 and inputs detailed qualitative feedback.
5. Customer submits the review form.
6. System verifies the JWT authentication token and validates that the authenticated role is `CUSTOMER`.
7. System checks the database to verify that the customer account is in `ACTIVE` status.
8. System queries `customer_packages` to confirm that the customer has purchased a gym package.
9. System queries `check_in_logs` to confirm that the customer has completed at least one check-in with `SUCCESS` status.
10. System evaluates the review comment against the automated profanity and inappropriate content filter.
11. System saves the review record into `gym_reviews`.
12. System returns a successful creation response with status `201 Created`.
13. System displays a confirmation notification to the Customer and closes the dialog.

Alternative Flows:

AF-1. Update Existing Gym Review (Step 11): Customer has previously submitted a gym review. System identifies the existing `gym_reviews` record by `cus_id`, updates the rating and comment fields with the new values, updates `created_at` timestamp, and completes the operation.

Exceptions:

EX-01. Customer Account Not Found or Inactive (Step 7): The customer identifier does not correspond to an existing record or the associated account is suspended. System denies the request and returns status `403 Forbidden` with an error message indicating account restriction.
EX-02. No Purchased Gym Package (Step 8): The customer has not purchased any gym package or the package record does not exist. System terminates the operation and returns status `400 Bad Request` informing the customer that an active or past gym package is required.
EX-03. Ineligible Check-in History (Step 9): The customer has zero successful check-in logs in `check_in_logs`. System rejects the review and returns status `400 Bad Request` stating that at least one completed physical check-in is required before reviewing.
EX-04. Profanity Detected in Content (Step 10): The comment text contains offensive words, slurs, or restricted language. System halts the submission and returns status `400 Bad Request` notifying the customer of community guidelines violation.
EX-05. Invalid Input Rating (Step 5): The rating value is missing, not an integer, or outside the range of 1 to 5 stars. System terminates the request and returns status `400 Bad Request` via validation pipe.

Priority: Medium

Frequency of Use: Occasional (Low)

Business Rules:

Other Information:

- Security: The review submission endpoint `POST /api/gym-info/reviews` is protected by `JwtAuthGuard` and `RolesGuard`.
- Authorization: Access is strictly restricted to accounts with the `CUSTOMER` role.
- Data Integrity: Each customer review maps directly to `cus_id` referencing the `customers` table with cascade delete handling.

Assumptions:

1. Customer interacts through a web or mobile browser capable of submitting JSON payloads over HTTPS.
2. The gym operates as a single standalone fitness facility without multi-branch routing.
