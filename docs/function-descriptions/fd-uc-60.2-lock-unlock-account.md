# 3.60.2 Function: Lock/Unlock Account (UC-60.2)

## 3.60.2.1 Function Description
- **Interface:** Customer Status Confirmation Modal Dialog (/admin/customers) (UC-60.2) An account access moderation modal dialog integrated within the Administration Portal (/admin/customers) for Manager and Admin roles in the OmniGym platform.

## 3.60.2.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 60.2.1: Customer Status Confirmation Modal*

- **Modal Header Bar:** Dialog title ("Lock Customer Account?" with red lock icon, or "Unlock Customer Account?" with emerald unlock icon) and close "X" button.
- **Customer Identity Card:** Customer avatar/initials, Full Name, Customer Code, and Email address.
- **Status Impact Explanation:** Descriptive warning explaining that locking the account will revoke all active JWT tokens and prevent login until unlocked per BR-076.
- **Lock Reason Input (Lock Mode Only):** Input field ("Reason for locking (saved to system records)" with placeholder "e.g., Violation of gym floor regulations...") max 255 characters.
- **Modal Footer Action Buttons:** Footer action controls with secondary "Cancel" button and primary confirmation button ("Lock Account" in rose styling, or "Unlock Account" in emerald styling) with loading spinner.
- **Loading State:** Disabled action buttons with loading spinner during status persistence and token revocation.
- **Empty / Error State:** Error toast alert if database modification fails or network error occurs.

## 3.60.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager or Admin session (Required). |
| Id | Target user UUID identifier passed as URL path parameter (Required, UUID v4). |
| Status | Target operational status (Required, enum: ACTIVE, LOCKED). |
| Reason | Mandatory audit justification when locking (Required if status is LOCKED, string max 255 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| UserId | Target user UUID identifier. |
| Status | Updated operational account status (ACTIVE, LOCKED). |
| LockReason | Persisted suspension justification note. |
