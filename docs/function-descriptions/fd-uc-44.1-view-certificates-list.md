# 3.44.1 Function: View Certificates List

## 3.44.1.1 Function Description
Interface: Web Trainer Portal - Certificates Section (/trainer/profile) (UC-44.1)

## 3.44.1.2 Screen Layout

Figure 3.44.1.1: Trainer Professional Certificates & Credentials List

Section Header & Counter: Title 'Professional Certificates & Credentials' displaying total certificate count badge and '+ Upload Certificate' primary action button.
Certificate Cards Grid: Responsive grid displaying uploaded qualification cards, each featuring:
- Scaled certificate thumbnail preview with hover zoom overlay and magnifying glass icon for Lightbox view.
- Bold certificate title (e.g., 'NASM Certified Personal Trainer').
- Verification status pill ('Approved' in emerald, 'Pending' in amber, or 'Rejected' in red).
- Action buttons ('View Details' modal trigger and 'Delete' icon button).
Loading State: Displays skeleton cards while fetching certificate list from the database.
Empty / Error State: Displays empty state placeholder with certificate badge illustration, 'No certificates in profile yet' text, and upload prompt.

## 3.44.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the certificate record. |
| name | Title of the professional credential. |
| issuer | Name of accredited issuing authority. |
| certificateUrl | Secure cloud storage HTTPS URL of the certificate document. |
| issueDate | Official issuance date in YYYY-MM-DD format. |
| expiryDate | Expiration date of the certificate (or null if permanent). |
| status | Current review status ('PENDING', 'APPROVED', 'REJECTED'). |
