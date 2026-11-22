# 3.14.2 Function: Set Member Availability (UC-14.2)

## 3.14.2.1 Function Description
- **Interface:** Member Weekly Availability Workspace Screen (/profile) (UC-14.2) A fixed weekly availability configuration screen integrated within the Customer Profile Portal (/profile) for the Customer role in the OmniGym platform.

## 3.14.2.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 14.2.1: Member Weekly Availability Screen*

- **Header & Policy Banner:** Title ("Weekly Availability Schedule"), policy note explaining fixed recurring availability, and lock warning banner if member has an active PT contract (schedule locked per BR-110).
- **Quick Action Controls:** Header toolbar with "Select All Slots" button for day, "Clear Day" button, and "Apply to All Days" copy button.
- **Weekly Availability Grid:** 7-column timetable (Monday through Sunday) containing standard gym slots (Slot 1: 05:00-06:30 through Slot 8: 20:30-22:00) with interactive toggles highlighting selected free slots in emerald.
- **Initial Assessment Gatekeeper Modal:** Dialog prompting member to complete mandatory health survey before configuring availability if not yet submitted.
- **Loading State:** Shimmering slot grid while retrieving saved member availabilities.
- **Empty / Error State:** Clean initial state indicating no free slots selected with prompt to click slots.

## 3.14.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| Slots | Array of recurring weekly available slot objects (Required, non-empty array). |
| DayOfWeek | Day index (2 = Monday, ..., 8 = Sunday), item field of `Slots` (Required, integer 2 - 8). |
| StartTime | Slot opening time in HH:mm, item field of `Slots` (Required, string format "05:00"). |
| EndTime | Slot closing time in HH:mm, item field of `Slots` (Required, string format "06:30"). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| CustomerId | Customer UUID identifier. |
| IsLocked | Boolean flag indicating whether editing is locked under an active PT contract (BR-110). |
| Slots | Array of persisted weekly availability slots. |
| Id | Availability slot UUID, item field of `Slots`. |
| DayOfWeek | Day of week (2 to 8), item field of `Slots`. |
| StartTime | Standard slot start time, item field of `Slots`. |
| EndTime | Standard slot end time, item field of `Slots`. |
