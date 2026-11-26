# 3.55.2 Function: Verify Trainer Certificates

## 3.55.2.1 Function Description
Interface: Web Management Portal - Certificate Verification Modal (/admin/trainers) (UC-55.2)

---

## 3.55.2.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.55.2.1: Manager PT Certificate Verification Modal*

- **Modal Header & Trainer Summary:** Modal title 'PT Certificate Verification' with award badge icon, candidate trainer full name, contact email, and close button ('X').
- **Certificate Metadata Summary Card:** Two-column card container presenting Certificate Name, Issuing Organization, Issue Date (DD/MM/YYYY), and Expiry Date (or 'Lifetime').
- **Attached Certificate File Panel:** File container displaying attached file name alongside a 'View Original Document' external link.
- **Scanned Document Viewer:** Document preview container rendering high-resolution certificate image with aspect ratio preservation.
- **Rejection Reason Textarea:** Conditional multiline input field ('Rejection Reason (required)') appearing when rejection mode is activated to capture explanation feedback.
- **Action Buttons:**
  - Standard Mode: 'Close' button to dismiss dialog, 'Reject' button (soft red outline) to enter rejection mode, and 'Approve' primary button (emerald green) with checkmark icon to approve credential.
  - Rejection Mode: 'Close' button and 'Confirm Rejection' destructive button (solid red) to finalize decision.
- **Loading State:** Spinning loader indicator and disabled state on action buttons during submission.
- **Empty / Error State:** Inline error banner displaying validation alerts (such as missing rejection reason) or failure notifications.

---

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
