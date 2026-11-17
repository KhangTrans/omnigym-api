# 3.55.1 Function: Process Trainer Profile

## 3.55.1.1 Function Description
Interface: Web Management Portal - Trainer Detail Modal (/admin/trainers) (UC-55.1)

## 3.55.1.2 Screen Layout

Figure 3.55.1.1: Manager Trainer Profile Review & Approval Modal

Applicant Summary Header: Modal title 'Trainer Application Review' with applicant avatar, full name, email, phone, applied date, and status badge ('Pending').
Comprehensive Profile Inspection Panels:
- Personal & Contact Details: Full Name, Email, Phone, Experience Years, Specialization.
- eKYC Citizen Identification: National citizen ID number alongside high-resolution preview frames for front and back ID card images.
- Biography & Qualifications: Coaching philosophy narrative and list of attached professional certificates with preview links.
Modal Action Controls (Pending Status Only):
- 'Approve Profile' Button: Emerald green button with checkmark icon opening approval confirmation dialog.
- 'Reject Profile' Button: Red outlined button with close icon opening rejection reason dialog.
- 'Close' Button: Secondary button to dismiss modal.
Approve Confirmation Dialog: Modal detailing automated actions (account activation to 'ACTIVE', credential approval, and welcome email dispatch) with 'Confirm Approval' primary button.
Reject Reason Dialog: Dialog requiring mandatory explanation rationale textarea ('Rejection Reason') with 'Confirm Rejection' destructive button.
Loading State: Displays spinner icon and disabled state on action buttons during submission.
Empty / Error State: Displays error alert banner if trainer profile is not found, or toast if application is already processed.

## 3.55.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager session (Required). |
| id | Unique UUID of the Trainer under evaluation in URL path (Required, UUIDv4 format). |
| status | Review decision (Required, enum string: 'APPROVED' or 'REJECTED'). |
| reason | Formal explanation rationale for rejection (Required if status is 'REJECTED', string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| success | Boolean execution flag confirming adjudication success (true). |
| trainerId | Unique UUID of the evaluated Trainer. |
| approvalStatus | New profile approval state ('APPROVED' or 'REJECTED'). |
| reason | Stored rejection reason (if rejected, or null). |
