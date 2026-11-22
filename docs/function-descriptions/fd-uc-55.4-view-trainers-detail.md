# 3.55.4 Function: View Trainers Detail (UC-55.4)

## 3.55.4.1 Function Description
- **Interface:** Trainer Profile Detail Modal Dialog (/admin/trainers) (UC-55.4) A comprehensive personal trainer profile inspection modal dialog integrated within the Administration Portal (/admin/trainers) for Manager and Admin roles in the OmniGym platform.

## 3.55.4.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 55.4.1: Trainer Profile Detail Modal*

- **Modal Header Bar:** Trainer Avatar, Full Name, Tier badge (Master, Senior, Junior), Profile status badge (Approved, Pending, Rejected), Specialization, Corporate Email, Phone, and modal close "X" button.
- **Trainer KPI Metric Cards:** Four metric overview tiles displaying Rating Score (with total review count), Active Clients count, Total Completed Sessions, and Experience (years).
- **Professional Bio Panel:** Quotes callout panel presenting trainer biographical summary and fitness philosophy.
- **Identity Verification Card:** National Citizen Identity (CCCD/CMND) number and interactive preview thumbnails for Front and Back identity card photos with zoom-in modal support.
- **Certifications & Degrees Card:** List of professional coaching certificates rendering Certificate Name, Issuer, Issue Date, Expiration Date, and Verified status badge.
- **Schedule Shortcut Card:** Direct link navigation button ("View Coaching Schedule") linking to trainer schedule timetable.
- **Modal Footer Action Buttons:** Footer action buttons with "Close" button, and for pending profiles: "Approve Profile" and "Reject Profile" action controls.
- **Loading State:** Centered spinning loader icon while retrieving detailed coach records.
- **Empty / Error State:** Error alert dialog if target trainer ID does not exist in the database.

## 3.55.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager or Admin session (Required). |
| Id | Target trainer UUID identifier passed as URL path parameter (Required, UUID v4). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Id | Unique trainer account identifier (UUID v4). |
| FullName | Coach full legal name. |
| Email | Coach corporate login email address. |
| Phone | Direct contact phone number. |
| AvatarUrl | Profile picture CDN image URL. |
| Specialization | Primary fitness training specialization. |
| ExperienceYears | Years of verified coaching experience. |
| TrainerTier | Professional coaching tier (JUNIOR, SENIOR, MASTER). |
| Bio | Trainer professional biography statement. |
| ApprovalStatus | Profile verification status (APPROVED, PENDING, REJECTED). |
| RatingAvg | Average client star rating score. |
| ReviewCount | Total number of customer reviews received. |
| CompletedSessions | Total completed personal training sessions. |
| ActiveClients | Count of currently active coaching clients. |
| JoinedDate | Account registration date formatted in ISO 8601. |
| Certificates | Array of professional certificate objects. |
| Id | Certificate unique UUID, item field of `Certificates`. |
| Name | Certificate qualification title, item field of `Certificates`. |
| Issuer | Accredited issuing fitness organization, item field of `Certificates`. |
| IssueDate | Date certificate was granted, item field of `Certificates`. |
| ExpiryDate | Certificate expiration date if applicable, item field of `Certificates`. |
| Status | Certificate verification status, item field of `Certificates`. |
