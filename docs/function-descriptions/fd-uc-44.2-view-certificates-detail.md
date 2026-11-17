# 3.44.2 Function: View Certificates Detail

## 3.44.2.1 Function Description
Interface: Web Trainer Portal - Certificate Detail Modal (/trainer/profile) (UC-44.2)

## 3.44.2.2 Screen Layout

Figure 3.44.2.1: Trainer Certificate & Credential Detail Modal

Header & Dismiss Button: Modal title 'Certificate & Credential Details' with shield icon and close button ('X').
Document Preview Panel (Left): High-resolution document viewer displaying full scan with aspect ratio preservation, 'Enlarge' Lightbox button, and 'Open Original' external link.
Certificate Metadata Panel (Right):
- Certificate Title: Prominently displayed qualification name.
- Issuing Organization: Accredited governing body name.
- Issue Date & Validity: Clear display of issuance date and expiration date (or 'Permanent').
- Verification Status Card: Detailed colored status panel ('Approved' with verified badge and reviewer name, 'Pending' awaiting manager adjudication, or 'Rejected' with feedback).
Modal Footer: Secondary 'Close' button to dismiss dialog.
Loading State: Displays skeleton preview container and text placeholders while fetching certificate details.
Empty / Error State: Displays error alert modal if certificate record is not found or does not belong to the trainer.

## 3.44.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the certificate in URL path (Required, UUIDv4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the certificate record. |
| name | Title of the professional credential. |
| issuer | Name of issuing accredited organization. |
| certificateUrl | Secure cloud storage HTTPS URL of the certificate scan. |
| issueDate | Official issuance date in YYYY-MM-DD format. |
| expiryDate | Expiration date of the certificate (or null if permanent). |
| status | Review status ('PENDING', 'APPROVED', 'REJECTED'). |
| reviewedBy | Full name of the Manager who evaluated the certificate (if adjudicated). |
