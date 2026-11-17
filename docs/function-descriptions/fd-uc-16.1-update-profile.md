# 3.16.1 Function: Update Profile

## 3.16.1.1 Function Description
Interface: Web Customer Portal (/profile) & Web Management Portal (/admin/profile) (UC-16.1)

## 3.16.1.2 Screen Layout

Figure 3.16.1.1: Personal Profile Edit & Update Screen

Header & Avatar Management: Profile banner displaying current avatar preview, camera upload button supporting image selection (JPG, PNG, WEBP <= 5MB), and verified email pill.
Personal Information Form: Input fields for Full Name, Phone Number (with Vietnamese mobile format validation), Date of Birth (date picker), Gender (select dropdown), and Address.
Role-Specific Fields:
- Customer: Medical history, physical limitations, and workout preferences textarea ('Health Notes').
- Trainer: Primary coaching focus ('Specialization') and coaching background/philosophy textarea ('Bio').
- Staff/Manager: Read-only identification badges ('Staff Code', 'Manager Code') and duty contact telephone.
Action Buttons: Secondary 'Cancel' button to discard unsaved edits and primary 'Save Changes' button (emerald background) with loading spinner during submission.
Loading State: Displays spinner icon inside 'Save Changes' button and disables inputs during upload and database update.
Empty / Error State: Displays inline error alert or toast if phone number is duplicated, avatar file size exceeds 5MB, or required fields are missing.

## 3.16.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating active session (Required). |
| fullName | Full legal name of the user (Optional, string up to 100 characters). |
| phone | Contact phone number (Optional, valid Vietnamese mobile phone format). |
| dob | Date of birth in YYYY-MM-DD format (Optional, for Customer role). |
| gender | Gender identifier (Optional, enum: 'MALE' or 'FEMALE', for Customer role). |
| address | Residential or mailing address (Optional, string up to 255 characters). |
| avatarUrl | Base64 Data URI or pre-uploaded Cloudinary HTTPS URL of new avatar (Optional). |
| healthNotes | Medical history, injuries, and fitness considerations (Optional, for Customer role). |
| specialization | Coaching specialization areas (Optional, string up to 100 characters, for Trainer role). |
| bio | Narrative coaching biography and philosophy (Optional, string, for Trainer role). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique account UUID. |
| email | Registered account email address. |
| phone | Updated contact telephone number. |
| fullName | Updated full name of the user. |
| avatarUrl | Secure cloud storage HTTPS URL of updated avatar. |
| role | Primary account role identifier. |
| status | Operational account status ('ACTIVE'). |
| customerCode | Unique membership code identifier (for Customer). |
| staffCode | Unique employee code identifier (for Staff). |
| managerCode | Unique manager code identifier (for Manager). |
| gender | Updated gender specification (for Customer). |
| dob | Updated date of birth (for Customer). |
| address | Updated residential address. |
| healthNotes | Updated health considerations (for Customer). |
| specialization | Updated coaching specialization (for Trainer). |
| bio | Updated narrative biography (for Trainer). |
| updatedAt | ISO 8601 timestamp of profile modification. |
