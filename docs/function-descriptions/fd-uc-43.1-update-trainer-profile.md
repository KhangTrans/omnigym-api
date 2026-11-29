# 3.43.1 Function: Update Trainer Profile

## 3.43.1.1 Function Description
Interface: Web Trainer Portal - Edit Profile Page (/trainer/profile/edit) (UC-43.1)

## 3.43.1.2 Screen Layout

Figure 3.43.1.1: Trainer Edit Professional Profile Screen

Header & Navigation: Breadcrumb link returning to '/trainer/profile' and page title 'Edit Professional Profile'.
Avatar & Identity Verification Panel:
- Portrait Avatar Uploader: Interactive photo frame supporting drag-and-drop or image upload (JPG, PNG, WEBP <= 5MB).
- Citizen ID (CCCD) Inspection Frame: Read-only preview boxes for front and back ID card photos with advisory notice stating national identity details are verified via eKYC and locked.
Personal & Professional Form:
- Full Legal Name text input (required, max 100 characters).
- Contact Phone text input (required, standard 10-digit mobile format).
- Experience Years disabled field displaying verified coaching years.
- Coaching Specialization text input (e.g., 'Weight Loss, Hypertrophy, Calisthenics').
Biography & Coaching Philosophy Textarea: Multi-line text field allowing trainer to describe personal background, methodology, and accomplishments.
Action Buttons: Secondary 'Cancel' button to discard edits and primary 'Save Changes' button (emerald styling) with inline loading spinner.
Loading State: Displays spinner icon and disabled state on 'Save Changes' button during image upload and database persistence.
Empty / Error State: Displays toast or inline error banner if phone number is duplicated, avatar file size exceeds limit, or required fields are omitted.

## 3.43.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| fullName | Full legal name of the Trainer (Required, string up to 100 characters). |
| phone | Contact phone number (Required, valid Vietnamese mobile phone format). |
| avatarUrl | Cloud image URL or Base64 Data URI string of newly uploaded avatar photo (Optional). |
| specialization | Primary coaching focus and specialization fields (Optional, string up to 100 characters). |
| bio | Narrative personal background, coaching philosophy, and achievements (Optional, string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the Trainer. |
| fullName | Updated full legal name of the Trainer. |
| email | Registered account email address. |
| phone | Updated contact telephone number. |
| avatarUrl | Secure cloud storage HTTPS URL of updated avatar. |
| specialization | Updated coaching specialization fields. |
| experienceYears | Number of years of practical coaching experience. |
| bio | Updated narrative coaching biography. |
| ratingAvg | Aggregate customer rating score on a 5.0 scale. |
| completedSessions | Total count of completed coaching sessions. |
| activeClients | Number of trainees currently under active coaching. |
| approvalStatus | Current profile verification status. Saving profile changes preserves this status. A Trainer with a rejected application can resubmit it from the profile overview. |
| updatedAt | ISO 8601 timestamp of profile modification. |
