# 3.16.2 Function: View Profile

## 3.16.2.1 Function Description
Interface: Web Customer Portal (/profile) & Web Management Portal (/admin/profile) (UC-16.2)

## 3.16.2.2 Screen Layout

Figure 3.16.2.1: User Profile Details Overview Interface

Profile Header Banner: Profile summary showing circular user avatar (with fallback initials placeholder), full name, verified email badge, account status badge ('Active'), and primary address.
Personal Information Card: Read-only summary displaying Full Name, Email, Contact Phone, Date of Birth (formatted DD/MM/YYYY), Gender, and Address.
Role-Specific Context Panel:
- Customer: Health and medical considerations ('Health Notes'), membership code ('customerCode'), and enrolled packages summary.
- Staff/Manager: Official staff code ('staffCode'), manager code ('managerCode'), and assigned operational shift.
- Trainer: Coaching specialization, years of coaching experience, narrative biography, and rolling rating score.
Navigation Controls: Tab toggle to access related settings ('Security & Password', 'Notifications', 'Membership Packages') and 'Edit Profile' button.
Loading State: Displays animated skeleton placeholders across profile cards while fetching user details.
Empty / Error State: Displays error screen with relogin button if session token is expired or user record is not found.

## 3.16.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating active session (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique account UUID. |
| email | Registered account email address. |
| phone | Registered contact telephone number. |
| fullName | Full legal name of the user. |
| avatarUrl | Secure cloud storage HTTPS URL of personal avatar (or null). |
| role | Primary account role identifier. |
| status | Operational account status ('ACTIVE' or 'LOCKED'). |
| createdAt | Account registration ISO 8601 timestamp. |
| customerCode | Unique customer membership code (for Customer). |
| staffCode | Unique employee code identifier (for Staff). |
| managerCode | Unique manager code identifier (for Manager). |
| gender | Gender specification (for Customer). |
| dob | Date of birth in YYYY-MM-DD format (for Customer). |
| address | Residential address recorded on file. |
| healthNotes | Medical history and fitness considerations (for Customer). |
| specialization | Coaching specialization fields (for Trainer). |
| experienceYears | Number of years of practical coaching experience (for Trainer). |
| bio | Narrative coaching biography and philosophy (for Trainer). |
| ratingAvg | Aggregate customer rating score on a 5.0 scale (for Trainer). |
| approvalStatus | Profile verification status (for Trainer). |
