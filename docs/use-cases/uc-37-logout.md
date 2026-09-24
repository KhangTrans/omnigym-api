**ID and Name:**  
UC-37 Logout

**Created By:**  
KhangTD

**Date Created:**  
2026-09-22

**Primary Actor:**  
Customer, Trainer, Staff, Manager, Admin

**Secondary Actors:**  
None

**Description:**  
Terminates the active user authentication session, revokes access tokens, clears local client security state, and redirects the user to the public landing page.

**Trigger:**  
User clicks the logout button from the navigation menu.

**Preconditions:**  
1. User has an active authenticated session.

**Postconditions:**  
1. User session and tokens are invalidated on server and client.
2. User is returned to unauthenticated Guest state.

**Normal Flow:**  
1. User selects the logout action from the application menu.
2. System prompts user for logout confirmation.
3. User confirms logout request.
4. System identifies current session token and revokes it on backend session registry.
5. System instructs client to clear stored authentication tokens and cached credentials.
6. System terminates active session context.
7. System redirects user interface to the public login screen.

**Alternative Flows:**  
- AF-1. Direct Logout Without Confirmation (Step 2): User client performs immediate logout without prompting confirmation dialog.

**Exceptions:**  
- EX-01. Session Already Expired (Step 4): Session token is already invalid or expired on server. System purges local client state and redirects to login interface.

**Priority:**  
High

**Frequency of Use:**  
High (Daily)

**Business Rules:**  
BR-006

**Other Information:**  
- Security: Server-side token invalidation ensures revoked tokens cannot be reused.

**Assumptions:**  
1. Logout affects only the client device initiating the request unless global revocation is specified.
