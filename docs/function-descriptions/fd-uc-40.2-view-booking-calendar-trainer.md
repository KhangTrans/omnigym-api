# 3.40.2 Function: View Booking Calendar Trainer (UC-40.2)

## 3.40.2.1 Function Description
- **Interface:** Trainer Booking Calendar Timetable Screen (/trainer/calendar) (UC-40.2) A visual timetable schedule screen integrated within the Personal Trainer Portal (/trainer/calendar) for the Trainer role in the OmniGym platform.

## 3.40.2.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 40.2.1: Trainer Booking Calendar Timetable Screen*

- **Calendar Navigation Header:** Time navigation buttons ("Previous", "Next", "Today"), current interval text (Week / Month), view switcher pills ("Week", "Month"), and "Refresh" data button.
- **Filter Toolbar Bar:** Status filter dropdown (All Statuses, Scheduled, Completed, Cancelled) and Search input matching client name.
- **Timetable Grid Matrix:** 7-column calendar matrix (Monday to Sunday) structured by gym standard slots (Slot 1: 05:00-06:30 to Slot 8: 20:30-22:00) displaying booked session cards.
- **Session Card Elements:** Booked session cards rendering Client Name, Avatar, Slot Time, Status badge, and Exercise count badge.
- **Session Detail Modal Dialog:** Clicking any session card triggers SessionDetailModal displaying client details, booked curriculum, exercise routine, and quick actions ("View Lesson Plan", "Video Demo").
- **Loading State:** Skeleton grid overlay while loading timetable records.
- **Empty / Error State:** Empty day indicators showing no booked sessions scheduled.

## 3.40.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| StartDate | Query interval start date in YYYY-MM-DD (Required, date string). |
| EndDate | Query interval end date in YYYY-MM-DD (Required, date string). |
| Status | Session operational status filter (Optional, enum: ALL, SCHEDULED, COMPLETED, CANCELLED). |
| Search | Keyword matching client name (Optional, string max 100 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Sessions | Array of personal training session records. |
| Id | Session unique UUID identifier, item field of `Sessions`. |
| PlanName | Title of assigned workout plan, item field of `Sessions`. |
| Date | Scheduled session date (YYYY-MM-DD), item field of `Sessions`. |
| StartTime | Slot opening time (HH:mm), item field of `Sessions`. |
| EndTime | Slot closing time (HH:mm), item field of `Sessions`. |
| SlotNumber | Standard slot index (1 to 8), item field of `Sessions`. |
| Status | Operational session status (SCHEDULED, COMPLETED, CANCELLED), item field of `Sessions`. |
| Customer | Assigned student profile object, item field of `Sessions`. |
| Id | Customer UUID identifier, field of `Customer`. |
| FullName | Student full legal name, field of `Customer`. |
| AvatarUrl | Student avatar CDN URL, field of `Customer`. |
| Exercises | Array of prescribed session exercises, item field of `Sessions`. |
