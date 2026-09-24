**ID and Name:**  
UC-15 Change Password

**Created By:**  
KhangTD

**Date Created:**  
2026 -09-21

**Primary Actor:**  
Customer, Trainer, Staff, Manager, Admin

**Secondary Actors:**  
None

**Description:**  
Allows an authenticated user across any role to update their account password by verifying their current password and providing a compliant replacement password.

**Trigger:**  
User accesses security settings and requests a password change.

**Preconditions:**  
1. User has an active, authenticated session.
2. User account is active and unrestricted.

**Postconditions:**  
1. User password hash is updated in the database.
2. Active sessions on other devices are invalidated.

**Normal Flow:**  
1. User accesses the account security settings view.
2. System displays fields for current password, new password, and new password confirmation.
3. User enters current password along with the desired new password and submits the form.
4. System verifies that all required password fields are provided.
5. System verifies the current password against the stored password hash.
6. System checks that the new password satisfies complexity rules.
7. System verifies that the new password does not match recent historical passwords.
8. System encrypts the new password and updates the database record.
9. System invalidates other concurrent sessions for the account.
10. System displays a confirmation notification indicating the password was updated successfully.

**Alternative Flows:**  
N/A

**Exceptions:**  
- EX-01. Incorrect Current Password (Step 5): The current password provided does not match stored credentials. System rejects update and prompts user to re-enter current password.
- EX-02. Password Complexity Violation (Step 6): The new password does not meet complexity standards. System rejects the submission with validation feedback.
- EX-03. Password Matches History (Step 7): The new password is identical to one of the user's recent historical passwords. System prompts user to choose a different password.

**Priority:**  
Medium

**Frequency of Use:**  
Occasional (Low)

**Business Rules:**  
BR-003, BR-008

**Other Information:**  
- Security: New password cannot match any of the previous historical passwords enforced by policy.

**Assumptions:**  
1. User knows their current active password.
