**ID and Name:**  
UC-02 Forgot/Reset Password

**Created By:**  
KhangTD

**Date Created:**  
2026-09-21

**Primary Actor:**  
Guest, Customer, Trainer, Staff, Manager, Admin

**Secondary Actors:**  
Email

**Description:**  
Provides a secure self-service password recovery mechanism for users who have forgotten their login credentials. The system verifies the user's registered identity via a time-limited one-time token and allows the creation of a new secure password.

**Trigger:**  
User selects the password recovery option on the login page.

**Preconditions:**  
1. The user has an existing, active account registered in the gym management system.
2. The user has access to the registered email address.

**Postconditions:**  
1. The user's account password hash is updated in the database.
2. All active sessions and issued tokens across devices are revoked.
3. The reset token is permanently invalidated.

**Normal Flow:**  
1. User navigates to the forgot password page.
2. System displays a form requesting the registered email address.
3. User enters the registered email address and submits the request.
4. System verifies the existence and active status of the account matching the email address.
5. System generates a secure, time-limited, single-use password reset token.
6. System delivers the reset instructions containing the secure token to the user's registered email address.
7. System displays a confirmation screen advising the user to check their email.
8. User accesses the reset link containing the token.
9. System validates the token integrity, single-use status, and expiration window.
10. System displays the password reset form.
11. User enters a new password, confirms it, and submits the form.
12. System verifies that the new password meets complexity rules and differs from recent historical passwords.
13. System updates the account with the new password hash.
14. System invalidates the reset token and revokes existing authentication sessions.
15. System displays a password reset success message and redirects to the login page.

**Alternative Flows:**  
- AF-01.Direct OTP Input (Step 8): User remains on the verification screen, enters the 6-digit code received via email, and proceeds to step 10 upon successful validation.

**Exceptions:**  
- EX-01. Account Not Found (Step 4): The submitted email address does not exist in the database. System displays a generic dispatch notification to avoid account enumeration attacks.
- EX-02. Expired or Invalid Token (Step 9): The token has expired or has already been consumed. System rejects the request and displays an invalid token notice.
- EX-03. Password Matches Previous Passwords (Step 12): The new password matches historical passwords disallowed by policy. System prompts the user to select a distinct password.

**Priority:**  
High

**Frequency of Use:**  
Medium (Weekly)

**Business Rules:**  
BR-002, BR-007

**Other Information:**  
- Security: Reset tokens must expire within 15 minutes and become invalid immediately upon first use.
- Data Integrity: Password history records must be updated upon successful completion.

**Assumptions:**  
1. System has an operational email delivery channel for outbound transactional messages.
