# 3.44.4 Function: Upload Certificates

## 3.44.4.1 Function Description
Interface: Web Trainer Portal - Upload Certificate Modal (/trainer/profile) (UC-44.4)

## 3.44.4.2 Screen Layout

Figure 3.44.4.1: Upload Professional Certificate Modal

Header & Instructions: Modal title 'Upload Professional Certificate' with upload cloud icon, guidance subtitle regarding accreditation standards, and close button ('X').
File Dropzone & OCR Pre-Check: Drag-and-drop container accepting image scans (PNG, JPG) or PDF files (max 5MB) with thumbnail preview and real-time OCR quality indicator.
Certificate Information Form: Text inputs for Certificate Name (e.g., 'Certified Personal Trainer - NASM'), Issuing Organization, Issue Date picker (restricted to today or past dates), and optional Expiry Date picker.
Accreditation Notice Callout: Informational banner reminding trainers that newly submitted certificates will enter 'PENDING' status awaiting Manager verification.
Action Buttons: Secondary 'Cancel' button to dismiss dialog and primary 'Submit Certificate' button (emerald styling) to upload and save the credential.
Loading State: Displays spinner icon and disabled state on 'Submit Certificate' button ('Processing...') during upload and OCR scanning.
Empty / Error State: Displays inline error alert or toast if mandatory fields are missing, dates are chronologically invalid, or file size exceeds limit.

## 3.44.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| name | Professional certificate title (Required, string up to 150 characters). |
| issuer | Accredited issuing organization name (Required, string up to 150 characters). |
| certificateUrl | Base64 Data URI or pre-uploaded Cloudinary HTTPS URL of certificate document (Required). |
| issueDate | Official date of issuance in YYYY-MM-DD format (Required, cannot be future date). |
| expiryDate | Expiration date of certificate in YYYY-MM-DD format (Optional, must be after issue date). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (201 Created). |
| message | Human-readable confirmation message. |
| id | Unique UUID assigned to the newly created certificate record. |
| name | Stored title of the certificate. |
| issuer | Issuing organization name. |
| certificateUrl | Secure cloud storage HTTPS URL of the certificate document. |
| issueDate | Official date of issuance. |
| expiryDate | Expiration date of certificate (or null if permanent). |
| status | Initial review status ('PENDING'). |
