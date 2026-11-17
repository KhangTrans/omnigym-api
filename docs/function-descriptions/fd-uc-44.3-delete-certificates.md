# 3.44.3 Function: Delete Certificates

## 3.44.3.1 Function Description
Interface: Web Trainer Portal - Trainer Profile & Certificates Management (/trainer/profile) (UC-44.3)

## 3.44.3.2 Screen Layout

Figure 3.44.3.1: Delete Certificate Confirmation Dialog

Header & Warning Alert: Dialog title 'Confirm Certificate Deletion' with warning icon, destructive subtitle, and close button ('X').
Target Certificate Summary Box: Highlighted container displaying certificate name, issuing organization, and verification status.
Verified Credential Callout: Conditional alert banner warning that deleting an approved certificate revokes its verified badge and updates the public profile (minimum 1 approved certificate required for active trainers).
Action Buttons: Secondary 'Cancel' button to preserve the certificate and primary 'Delete Certificate' button (destructive red styling) to confirm deletion.
Loading State: Displays spinner icon ('Loader2') and disabled state on action button ('Deleting...') during deletion.
Empty / Error State: Displays error toast notification if the certificate is not found, does not belong to the trainer, or if attempting to delete the trainer's sole verified certificate.

## 3.44.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the certificate record to delete in URL path (Required, UUIDv4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| success | Boolean execution flag confirming successful removal (true). |
| certificateId | Unique UUID of the deleted certificate. |
