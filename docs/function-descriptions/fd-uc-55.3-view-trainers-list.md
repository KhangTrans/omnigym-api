# 3.55.3 Function: View Trainers List (UC-55.3)

## 3.55.3.1 Function Description
- **Interface:** Trainer Management Directory Screen (/admin/trainers) (UC-55.3) A centralized personal trainer directory and verification management screen integrated within the Administration Portal (/admin/trainers) for Manager and Admin roles in the OmniGym platform.

## 3.55.3.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 55.3.1: Trainer Management Directory Screen*

- **Header Action Bar:** Directory title ("Personal Trainer Directory"), descriptive subtitle, "Schedule & Shifts" link button (/admin/schedule), and "Refresh" data button.
- **Manager Navigation Tabs:** Tab selector for Manager role with "Trainer Directory" tab and "Verify Pending Certificates" tab with pending counter badge.
- **Top 3 Trainers Podium:** Podium banner showcasing the top 3 highest-rated personal trainers of the month with trainer avatar, rank badge, and quick detail click.
- **Toolbar & Filter Bar:** Search input field ("Search by trainer name, email, phone number, or specialization..."), Tier dropdown filter (All Tiers, Master, Senior, Junior), and Approval Status dropdown (All, Approved, Pending, Rejected).
- **Trainer Directory Data Table:** Data table rendering Coach (Avatar initials/photo, Full Name, Email, Phone), Specialization, Experience (years), Rating (average star score out of 5), Profile Status badge (Approved, Pending, Rejected), and Actions ("Details" button).
- **Loading State:** Centered spinning loader icon while fetching trainer directory records.
- **Empty / Error State:** Empty box illustration with "No trainer profiles found" when no records match filter query.

## 3.55.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager or Admin session (Required). |
| Page | Target pagination page number (Optional, integer >= 1, default 1). |
| Limit | Number of trainer records per page (Optional, integer 1 - 100, default 10). |
| Search | Keyword matching trainer name, email, phone, or specialization (Optional, string max 100 characters). |
| Tier | Filter by trainer tier (Optional, enum: JUNIOR, SENIOR, MASTER). |
| Status | Filter by profile verification status (Optional, enum: APPROVED, PENDING, REJECTED). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Data | Array of trainer profile summary records. |
| Id | Unique trainer account identifier (UUID v4), item field of `Data`. |
| FullName | Coach full legal name, item field of `Data`. |
| Email | Coach corporate login email address, item field of `Data`. |
| Phone | Direct contact phone number, item field of `Data`. |
| AvatarUrl | Profile picture CDN URL, item field of `Data`. |
| Specialization | Primary fitness training specialization, item field of `Data`. |
| ExperienceYears | Years of verified coaching experience, item field of `Data`. |
| RatingAvg | Average client rating score (1.0 to 5.0), item field of `Data`. |
| ApprovalStatus | Profile verification status (APPROVED, PENDING, REJECTED), item field of `Data`. |
| VerifiedCertificatesCount | Count of approved professional certifications, item field of `Data`. |
| Meta | Pagination metadata object. |
| Total | Total number of trainers matching query, field of `Meta`. |
| Page | Current page number, field of `Meta`. |
| Limit | Number of records per page, field of `Meta`. |
| TotalPages | Total available pagination pages, field of `Meta`. |
