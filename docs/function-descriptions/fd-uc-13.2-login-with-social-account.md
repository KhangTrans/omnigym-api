# 3.4 Function: Login by Google (UC-13.2)


## 3.4.1 Function Description

Interface:
A modern single sign-on (SSO) authentication interface utilizing Google Identity Services (GIS) and OAuth 2.0. Users interact with the prominent "Google" sign-in button located on both the Login and Registration screens, which launches a standard Google authentication popup window or GIS One-Tap prompt without requiring manual password entry.
Data Processing Overview:
Identity Provider Authentication (Client & Google GIS): The user clicks the Google authentication button. The browser prompts the user to select an authorized Google account via the OAuth2 token client / GIS SDK. Upon authorization, Google generates and returns a cryptographically signed Google ID Token (idToken / credential).
Token Verification (Backend & Google API): The frontend dispatches the ID Token to the OmniGym backend via POST /api/auth/google. The backend validates the token's cryptographic signature, expiration time, and audience claim (client_id) against Google's public key endpoint using google-auth-library (OAuth2Client):
If the token is forged, expired, or invalid, a 401 Unauthorized exception is thrown.
If valid, the user identity claims (email, name, picture) are securely extracted from the payload.
Account Provisioning & Session Generation:
Existing User: The system looks up the account by email. If the account is already registered and in ACTIVE status, the system proceeds directly to session generation.
First-Time User (Auto-Registration): If the email does not exist in the database, the system automatically provisions a new User record (role CUSTOMER, status ACTIVE) and initializes an associated Customer profile record populated with their Google display name and profile picture.
Token Issuance: The backend generates an OmniGym JWT RSA Access Token and a Refresh Token (cached in Redis with a 7-day TTL), returning them to the client to establish the session.
Role-based Redirection: The frontend stores the authentication state and routes the user according to their system role (/admin/dashboard, /trainer/dashboard, or /).

## 3.4.2 Screen Layout

Figure 3.4.1: Login by Google Screen
Figure 3.x: Login by Google OAuth Interaction and Popup Layout (Insert the screenshot of the Google button on the login screen along with the Google Account Chooser popup dialog)
Screen Elements:
Google SSO Action Button: Styled button containing the official Google multi-color SVG icon and the label "Google".
Loading Indicator: Active spinner replacing the label with "Đang xử lý..." ("Processing...") while verifying the token with the server.
External Consent Popup: Google-hosted modal/popup window prompting account selection, permission consent, and biometric/passkey verification.
Error Alert Box: Inline notification alert displaying any OAuth communication or validation failures.

## 3.4.3 Function Details

Input Data

| Data Name | Description |
| :--- | :--- |
| Google ID Token | The cryptographically signed JSON Web Token (JWT) issued directly by Google Identity Services containing verified user identity claims. |

Validation Rules
Google ID Token Integrity:
Must not be empty or null.
Must be a valid JWT string issued by Google (iss matches https://accounts.google.com).
The audience claim (aud) must strictly match OmniGym's registered Google Client ID (NEXT_PUBLIC_GOOGLE_CLIENT_ID).
The token must not be expired (exp timestamp check).
Account Eligibility:
If the user already exists in the system, their account status must be ACTIVE (not suspended or banned).
If the user is new, the account is automatically provisioned under the CUSTOMER role.
Output Data

| Data Name | Description |
| :--- | :--- |
| HTTP Status Code | 200 OK on successful authentication; 400 Bad Request if token is missing; 401 Unauthorized if token signature or validity fails. |
| Message | Human-readable response message indicating success or specific failure reason. |
| Access Token | A signed OmniGym JWT RSA token utilized for authenticating subsequent HTTP requests across the application. |
| Refresh Token | Cryptographic refresh token saved in Redis (TTL = 7 days) used for transparent token refreshes. |
| User Profile Object | Authenticated user profile data, including id, email, fullName, avatarUrl, and role (CUSTOMER, TRAINER, STAFF, MANAGER, ADMIN). |
| Target Route | The redirection destination based on the user's role: /admin/dashboard (Admin/Staff), /trainer/dashboard (Trainer), or / (Customer). |
