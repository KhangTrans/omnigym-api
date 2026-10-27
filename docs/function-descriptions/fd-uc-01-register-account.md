# 3.2 Function: Register Account (UC-01)


## 3.2.1 Function Description

Interface:
A modern, responsive web registration interface for customers within the Authentication module of the OmniGym system. The registration flow consists of two consecutive stages:
Registration Form: An input form for capturing customer profile details (Full Name, Email Address, Phone Number, Password), an integrated one-click registration option via Google OAuth2 (GIS), and an agreement checkbox for terms and conditions.
OTP Verification Screen: A dedicated 6-digit verification interface featuring auto-focus input fields, a 60-second countdown timer for resending OTP, and an option to return and modify contact details.
Data Processing Overview:
Client-side Pre-validation: The user enters the required information and accepts the terms of service. The client validates input formats (email syntax, password length, and Vietnamese phone number format) before dispatching the payload.
Account Pre-check & OTP Generation: When submitted (POST /api/auth/register), the backend checks if the email or phone number is already registered in the database. If unique, the system generates a secure 6-digit OTP, stores it in Redis Cache with an expiration time-to-live (TTL), and sends an activation email to the user.
Verification & Account Provisioning: The user inputs the 6-digit OTP code (POST /api/auth/verify-otp). The backend matches the code against Redis:
Upon successful verification, the password is encrypted using the bcrypt hashing algorithm.
A new User record is created with the default role of CUSTOMER and status ACTIVE.
A corresponding Customer profile record is initialized.
The consumed OTP is invalidated and purged from Redis.
The user is notified of successful activation and automatically redirected to the /login page.

## 3.2.2 Screen Layout

Figure 3.2.1: Register Account Screen
Figure 3.2.2: Verify Email Screen
Figure 3.2.1 & 3.2.2: Customer Registration and OTP Verification Screen Layout
(Insert the screenshots of your OmniGym registration form and OTP verification modal here)
Screen Elements:
Role Badge: Displays the target account scope: "Customer Account".
Social Authentication Button: Provides one-click authentication through Google Identity Services (GIS).
Input Fields: Text fields for Full Name, Email, Phone Number, and Password (with an eye toggle icon to switch password visibility).
Terms Agreement Checkbox: Mandatory agreement confirming acceptance of OmniGym's Terms of Service and Privacy Policy.
OTP Input Grid: Six individual digit inputs with auto-advance and backspace navigation support.
Submit & Action Buttons: Dynamic action buttons ("Register Now" for step 1, "Verify & Complete" for step 2) with integrated loading spinners during asynchronous network requests.

## 3.2.3 Function Details

Input Data

| Data Name | Description |
| :--- | :--- |
| Email | The user's unique email address, used for receiving OTP verification codes and account authentication. |
| Password | The secret credentials chosen by the user to protect the account (minimum 6 characters). |
| Phone Number | A valid mobile phone number compliant with Vietnamese carrier prefixes. |
| Full Name | The full legal name of the registering customer (2 to 100 characters). |
| Terms Agreement | Confirmation that the user has read and accepted the Terms of Service and Privacy Policy (true). |
| OTP Code | The 6-digit one-time password dispatched to the user's registered email address. |

Validation Rules
Email:
Must not be empty.
Must adhere to standard RFC 5322 email syntax (e.g., user@domain.com).
Must be unique within the OmniGym system (not previously registered).
Password:
Must not be empty.
Must be at least 6 characters in length.
Phone Number:
Must not be empty.
Must match the official Vietnamese phone number regular expression:
^(0|\+84)[3|5|7|8|9][0-9]{8}$ (10 digits starting with valid mobile carrier prefixes).
Terms of Service:
Must be checked before submitting the registration form.
OTP Verification Code:
Must consist of exactly 6 numeric digits.
Must strictly match the active code cached in Redis associated with the user's email.
Must be submitted within its valid time window (TTL) before expiration.
The resend action is throttled by a 60-second cooldown period.
Output Data

| Data Name | Description |
| :--- | :--- |
| HTTP Status Code | HTTP response code: 201 Created / 200 OK on success, or 400 Bad Request / 409 Conflict on validation/duplicate errors. |
| Message | A descriptive status message returned from the server (e.g., "OTP has been sent to your email", "Account activated successfully!", or an appropriate error prompt). |
| User Profile Summary | Basic metadata of the newly registered account (id, email, role = CUSTOMER, status = ACTIVE). |
| Navigation Event | Automatic screen transition: from the initial form to the OTP screen, then to the /login page upon successful activation. |
