# 3.6 Function: Forgot/Reset Password (UC-02)


## 3.6.1 Function Description

Interface:
A dedicated self-service credential recovery interface accessible to all system roles (Customer, Trainer, Staff, Admin) at route /forgot-password. The workflow is organized into a seamless 3-stage interactive state machine:
Email Identification Stage (EMAIL): Form prompting the user to submit their registered email to request a reset code.
OTP Verification & Password Reset Stage (RESET): Form requiring the 6-digit OTP received via email, the new password with password visibility toggles, a real-time password strength meter, and confirmation password inputs. Includes a 60-second cooldown timer for resending OTP codes.
Success Confirmation Stage (SUCCESS): Visual success screen confirming credential update and offering direct navigation to /login.
Data Processing Overview:
Reset Request & OTP Generation:
The user enters their email and submits POST /api/auth/forgot-password.
The backend (AuthService) queries the database to ensure the email exists.
If found, a cryptographically secure 6-digit numeric OTP is generated and cached in Redis with a 5-minute time-to-live (TTL = 300s).
An email containing the OTP is dispatched via MailService. The UI advances to the RESET step and initializes a 60-second resend cooldown timer.
OTP Validation & Password Overwrite:
The user inputs the 6-digit OTP, new password, and confirmation password, then submits POST /api/auth/reset-password.
The backend verifies the OTP against Redis. If expired or mismatched, a 400 Bad Request exception is thrown.
Upon valid OTP matching, the new password is encrypted using bcrypt.hash and updated in the users table.
The OTP key is immediately deleted from Redis to prevent replay attacks.
The client transitions to the SUCCESS state, prompting the user to log in with their updated credentials.

## 3.6.2 Screen Layout

Figure 3.6.1: Email Entry Screen
Figure 3.6.2: OTP + New Password Screen
Figure 3.6.1 & 3.6.2: Forgot/Reset Password Multi-Step Screen Layout (Insert the screenshots showing Step 1: Email entry, Step 2: OTP + New Password form, and Step 3: Success dialog)
Screen Elements:
Status Icon & Title Header: Adaptive header displaying dynamic icons (KeyRound, ShieldCheck, CheckCircle2) and instructional headers according to the active step.
Email Input Field: Email address input with a mail icon and real-time syntax checking.
OTP Input Field: 6-digit numeric input with digit validation.
New Password & Confirm Fields: Input fields with eye icons (Eye / EyeOff) to toggle plain-text visibility.
Password Strength Bar: Dynamic color-coded complexity indicator (Weak in red, Fair in yellow, Strong in emerald green) tracking character count and variety.
Resend OTP Action: Interactive link guarded by a 60-second countdown timer ("Gửi lại sau 60s").
Action Buttons: Multi-state buttons ("Gửi mã xác thực", "Đặt lại mật khẩu", "Đăng nhập ngay") with animated request loading spinners.

## 3.6.3 Function Details

Input Data

| Data Name | Description |
| :--- | :--- |
| Email | The registered email address of the account requesting credential recovery. |
| OTP Code | The 6-digit verification code received by the user via email. |
| New Password | The new secret password replacing the forgotten password (minimum 6 characters). |
| Confirm Password | The re-entered new password to confirm keystroke accuracy. |

Validation Rules
Email Validation:
Must not be empty.
Must strictly conform to standard RFC 5322 email syntax.
Must exist in the database (unregistered emails trigger an error notification).
OTP Verification:
Must be exactly 6 numeric digits (Length(6, 6)).
Must match the unexpired value stored in Redis associated with the user's email.
Must be submitted within the 5-minute validity window (TTL).
New Password Validation:
Must not be empty.
Must contain at least 6 characters.
confirmPassword must match newPassword identically before submission.
Output Data

| Data Name | Description |
| :--- | :--- |
| HTTP Status Code | 200 OK on successful OTP dispatch or password reset; 400 Bad Request on invalid email, wrong/expired OTP, or validation failures. |
| Message | Response feedback string (e.g., "Mã xác thực OTP đã được gửi đến email của bạn" or "Đặt lại mật khẩu thành công!"). |
| UI State Transition |  |
| Navigation Route | Provides direct action button guiding the user back to the /login route upon successful reset. |
