# 3.3 Function: Login with Credentials (UC-13.1)


## 3.3.1 Function Description

Interface:
A centralized, secured web authentication interface for all system roles (Customer, Trainer, Staff, Manager, Admin) within the Authentication module of the OmniGym platform. The interface provides standard credential-based sign-in inputs (Email and Password), a password visibility toggle, a "Remember Me" preference checkbox, direct navigation to password recovery (/forgot-password), and an alternative one-tap Google OAuth2 sign-in option.
Data Processing Overview:
Client-side Form Capture: The user inputs their registered email and password. The frontend performs preliminary format validations (non-empty fields, valid email syntax, minimum password length) before initiating the authentication request.
Credential Authentication (Backend & Database): The client submits the payload via POST /api/auth/login. The backend executes NestJS ValidationPipe against LoginDto and queries the database for the user record matching the given email:
If the email does not exist or the account is locked/inactive, an UnauthorizedException (401) is returned.
If the user exists, the submitted password is verified against the stored salted hash using bcrypt.compare.
Token Issuance & Role-based Redirection: Upon successful password verification:
The backend generates a secure JWT RSA Access Token (short-lived) and a Refresh Token (persisted in Redis Cache with a 7-day TTL).
The client stores the authentication state and tokens in the local application context (AuthProvider).
The user is automatically redirected to the corresponding portal based on their assigned system role:
Admin / Staff/Manager: Redirected to /admin/dashboard.
Trainer: Redirected to /trainer/dashboard.
Customer: Redirected to / (Homepage / Member Portal).

## 3.3.2 Screen Layout

Figure 3.3.1: Login with Credentials Screen
Figure 3.3.1: Login with Credentials Screen Layout (Insert the screenshot of your OmniGym login screen at /login here)
Screen Elements:
Auth Switch Tabs: Tab bar allowing users to quickly toggle between Login and Register.
Social Login Options: One-click OAuth login button for Google Identity Services (GIS).
Email Input Field: Text field with email icon and validation placeholder (email@gmail.com).
Password Input Field: Password field with an interactive eye icon (Eye / EyeOff) to toggle plain-text visibility.
Remember Me Checkbox: Checkbox allowing the browser to retain authentication preferences.
Forgot Password Link: Quick navigation link leading to the account recovery workflow (/forgot-password).
Submit Button: Primary action button ("Đăng Nhập" / "Sign In") featuring an asynchronous loading spinner.
Promotional Banner: Bottom footer banner offering promotional trials and redirecting guest users to registration.

## 3.3.3 Function Details

Input Data

| Data Name | Description |
| :--- | :--- |
| Email | The registered email address associated with the user account. |
| Password | The secret plain-text password entered by the user to authenticate. |
| Remember Me | Optional flag indicating whether the session should be retained on the local client. |

Validation Rules
Email:
Must not be empty.
Must conform to standard RFC 5322 email syntax (e.g., user@domain.com).
Password:
Must not be empty.
Must be at least 6 characters in length.
Account Status & Credential Verification:
The account status in the database must be ACTIVE (not locked or suspended).
The plain-text password must match the hashed password stored in the database (bcrypt).
In case of mismatched credentials, the system returns a generic error ("Invalid email or password") to prevent user enumeration attacks.
Output Data

| Data Name | Description |
| :--- | :--- |
| HTTP Status Code | 200 OK on successful authentication; 400 Bad Request on malformed inputs; 401 Unauthorized on invalid credentials or inactive accounts. |
| Message | Status or error message returned from the server (e.g., "Đăng nhập thất bại. Vui lòng kiểm tra lại email và mật khẩu"). |
| Access Token | A signed JWT RSA token containing user claims (sub, email, role) for authenticating API requests. |
| Refresh Token | A long-lived cryptographic token stored in Redis used to renew expired access tokens. |
| User Profile Object | Authenticated user profile data, including id, email, fullName, role (CUSTOMER, TRAINER, STAFF, ADMIN), and avatarUrl. |
| Target Route | The redirection path determined by user role: /admin/dashboard, /trainer/dashboard, or /. |
