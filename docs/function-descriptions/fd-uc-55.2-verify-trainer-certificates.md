# 3.55.2 Function: Verify Trainer Certificates

## 3.55.2.1 Function Description
Interface: Web Management Portal - Verify Certificates Queue (/admin/trainers) (UC-55.2)

## 3.55.2.2 Screen Layout

Figure 3.55.2.1: Manager Certificate Verification Interface & Decision Modal

Queue Header & Refresh Toolbar: Page section title 'Pending Certificates Queue' with pending counter badge, instruction subtitle, and manual 'Refresh' button.
Pending Credentials Table: Columns displaying Personal Trainer (avatar, full name, email), Certificate Title, Issuing Organization, Issue / Expiry Date, Status Badge ('Pending' in soft amber), and Action ('Verify' button).
Verification Modal Dialog: Modal displaying candidate profile, certificate metadata summary card, scanned document preview with full-resolution external link, and decision action controls.
Rejection Reason Textarea: Mandatory multiline input area appearing when rejection is initiated to capture feedback for the trainer.
Action Buttons: 'Approve' primary button (emerald green), 'Reject' button (soft red outline), and 'Confirm Rejection' destructive button with reason validation.
Loading State: Displays skeleton rows during queue loading and button spinner during verification submission.
Empty / Error State: Displays empty queue illustration when no certificates await review, or error toast if target certificate is already processed.

## 3.55.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager session (Required). |
| id | Unique UUID of the certificate record in URL path (Required, UUIDv4 format). |
| status | Evaluation decision (Required, enum string: 'APPROVED' or 'REJECTED'). |
| reason | Explanatory rejection feedback (Required if status is 'REJECTED', string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| success | Boolean execution flag confirming adjudication success (true). |
| certificateId | Unique UUID of the evaluated certificate. |
| status | Updated certificate status ('APPROVED' or 'REJECTED'). |
