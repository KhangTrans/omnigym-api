# 3.43.2 Function: View Trainer Profile

## 3.43.2.1 Function Description
Interface: Web Trainer Portal - Profile Overview (/trainer/profile) (UC-43.2)

## 3.43.2.2 Screen Layout

Figure 3.43.2.1: Trainer Professional Profile Overview Screen

Approval Status Banner: Conditional guidance banner displayed when trainer profile is in 'Pending Review' or 'Rejected' state.
Trainer Identity & Metric Card: Trainer avatar, full legal name, specialization title, star rating score ('5.0 / 5.0'), verification status pill ('Verified' in emerald), 'Edit Profile' button, and highlighted stat boxes ('Completed Sessions' and 'Active Clients').
Citizen ID Inspection Frame: National citizen identification number display with preview frames for front and back identity card scans.
Contact & Background Grid: Grid displaying email, phone number, experience years, profile submission date, and active packages count.
Biography & Philosophy Section: Multi-line narrative container presenting trainer's background, training philosophy, and achievements.
Professional Credentials List: Summary section presenting accredited certificates with verification status badges (UC-44.1).
Loading State: Displays skeleton cards across identity, statistics, and certificate sections during profile retrieval.
Empty / Error State: Displays error alert modal if trainer record is not found or if session authentication fails.

## 3.43.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the Trainer. |
| fullName | Full legal name of the Trainer. |
| email | Contact email address. |
| phone | Contact phone number of the Trainer. |
| avatarUrl | Secure cloud storage HTTPS URL of profile avatar (or null). |
| identityNumber | National citizen identification number (or null). |
| identityCardFront | Cloud storage URL of the front ID card image (or null). |
| identityCardBack | Cloud storage URL of the back ID card image (or null). |
| specialization | Primary training specialization fields. |
| experienceYears | Number of years of practical coaching experience. |
| bio | Narrative coaching biography and philosophy. |
| approvalStatus | Profile verification status ('PENDING', 'APPROVED', 'REJECTED'). |
| ratingAvg | Aggregate customer rating score on a 5.0 scale. |
| completedSessions | Total count of successfully completed coaching sessions. |
| activeClients | Number of trainees with currently active PT contracts. |
| joinedDate | Timestamp when the Trainer account was provisioned in the system. |
