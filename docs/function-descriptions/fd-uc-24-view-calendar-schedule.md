# 3.24 Function: View Calendar Schedule (UC-24)

## 3.24.1 Function Description
- **Interface:** Customer Visual Training Calendar (/workout) (UC-24) A comprehensive visual workout timetable screen integrated within the Customer Portal (/workout) for the Customer role in the OmniGym platform.

## 3.24.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 24.1: View Calendar Schedule Screen*

- **Calendar Navigation Header:** Current month and year, date interval text, navigation buttons ("Previous Week", "Next Week", "Today"), and View Mode pills (1 Week, 2 Weeks, Month).
- **Member Training KPI Row:** Four metric cards showing Completed Sessions this month, Upcoming Booked Sessions, Remaining PT Package Sessions, and Assigned Coach Name.
- **Weekly Schedule Grid:** 7-column calendar grid (Monday to Sunday) highlighting Today with emerald border, containing session cards with Slot Times, Trainer Avatar, Plan Title, Status Badges, and Advance Notice Compliance badges.
- **Session Detail Modal:** Clickable session cards trigger the session modal displaying exercise routine breakdown (Sets, Reps, Weight, Rest).
- **Loading State:** Shimmering calendar grid cells while retrieving schedule data.
- **Empty / Error State:** Clean empty day state with icon informing member of no scheduled sessions on selected days.

## 3.24.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| StartDate | Query window start date in ISO format YYYY-MM-DD (Optional, date string). |
| EndDate | Query window end date in ISO format YYYY-MM-DD (Optional, date string). |
| ViewMode | Calendar viewing interval mode (Optional, enum: 1week, 2weeks, 4weeks, default 1week). |
| CpkgId | Specific active PT package UUID filter (Optional, UUID v4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Customer | Member basic identification object. |
| Id | Customer UUID identifier, field of `Customer`. |
| FullName | Member full legal name, field of `Customer`. |
| CustomerCode | Unique member operational code, field of `Customer`. |
| PtPackage | Active personal training package summary object. |
| CpkgId | Package contract UUID identifier, field of `PtPackage`. |
| PackageName | Package commercial title, field of `PtPackage`. |
| TotalSessions | Total coaching sessions in package, field of `PtPackage`. |
| RemainingSessions | Remaining available coaching sessions, field of `PtPackage`. |
| Sessions | Array of scheduled workout session objects. |
| Id | Session unique identifier (UUID v4), item field of `Sessions`. |
| Date | Scheduled workout date in YYYY-MM-DD, item field of `Sessions`. |
| StartTime | Scheduled slot start time (HH:mm), item field of `Sessions`. |
| EndTime | Scheduled slot end time (HH:mm), item field of `Sessions`. |
| SlotNumber | Standardized gym slot index (Slot 1 to 8), item field of `Sessions`. |
| TrainerName | Assigned coach full legal name, item field of `Sessions`. |
| Status | Operational session status (SCHEDULED, COMPLETED, RESCHEDULED), item field of `Sessions`. |
| IsAdvanceBookingCompliant | Compliance flag for BR-040 (booking >= 12h in advance), item field of `Sessions`. |
