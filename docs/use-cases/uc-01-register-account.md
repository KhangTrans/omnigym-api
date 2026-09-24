**ID and Name:**  
UC-01 Register Account

**Created By:**  
KhangTD

**Date Created:**  
2026-09-21

**Primary Actor:**  
Guest

**Secondary Actors:**  
Email

**Description:**  
Allows a Guest to register a new Customer account within the gym management system by submitting personal credentials. The system validates uniqueness, enforces secure password policies, stores encrypted credentials, and activates the new account.

**Trigger:**  
Guest navigates to the registration page and submits the completed account registration form.

**Preconditions:**  
1. Guest does not have an active session in the system.
2. Registration service is online and accessible.

**Postconditions:**  
1. A new Customer account record is created in the database.
2. Guest is transitioned to a registered Customer state.
3. System logs the account creation event.

**Normal Flow:**  
1. Guest accesses the account registration interface.
2. System displays the registration form requesting full name, email address, phone number, and password.
3. Guest enters the required registration details and submits the form.
4. System validates that all mandatory fields are provided and properly formatted.
5. System checks that the provided email address and phone number are unique in the database.
6. System verifies that the submitted password satisfies complexity requirements.
7. System generates an account verification code and dispatches it to the provided email address.
8. System prompts the Guest to enter the verification code.
9. Guest enters and submits the verification code.
10. System validates the verification code and activates the account.
11. System creates the customer profile record and displays a successful registration confirmation message.

**Alternative Flows:**  
- AF-1. Resend Verification Code (Step 8): Guest requests a new verification code. System invalidates the previous code, generates a fresh verification code, and transmits it to the user.

**Exceptions:**  
- EX-01. Duplicate Email or Phone Number (Step 5): The submitted email or phone number already exists in the system. System terminates registration and prompts the user to log in or use alternative credentials.
- EX-02. Invalid Password Format (Step 6): The password does not meet complexity standards. System rejects the submission and highlights specific criteria not satisfied.
- EX-03. Invalid or Expired Verification Code (Step 10): The verification code entered is incorrect or has expired. System notifies the Guest and prompts for re-entry.

**Priority:**  
High

**Frequency of Use:**  
High (Daily)

**Business Rules:**  
BR-002, BR-003, BR-004

**Other Information:**  
- Security: Passwords must be hashed using a strong one-way hashing algorithm before persistent storage.
- Data Integrity: Email and phone number records must be unique across all system users.

**Assumptions:**  
1. Registration is restricted to Customer role; Trainer applicants submit through a separate onboarding flow.
2. The gym operates as a single standalone facility.
