# 3.41.1 Function: View Lesson Plan List (UC-41.1)

## 3.41.1.1 Function Description
- **Interface:** Trainer Workout Plans Workspace (/trainer/lesson-plans) (UC-41.1) A centralized training curriculum catalog screen integrated within the Personal Trainer Portal (/trainer/lesson-plans) for the Trainer role in the OmniGym platform.

## 3.41.1.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 41.1.1: Workout Plans Directory Screen*

- **Page Header Bar:** Workspace title ("Workout Plans"), subtitle description, "Refresh" button, and primary "Create New Plan" button (/trainer/lesson-plans/create).
- **Plans Data Table:** Structured table rendering Plan Name (Title, days/week badge, status badge: active/draft/archived), Client (Avatar, Full Name, Customer Code), Exercises count badge, Training Goal, and Last Updated date.
- **Row Action Buttons:** Action icon buttons on each row: "View plan details" (Eye icon linking to /trainer/lesson-plans/$id) and "Edit workout plan" (Pencil icon linking to /trainer/lesson-plans/$id/edit).
- **Table Pagination Controls:** Page size selector, total record counter, and Previous/Next pagination controls.
- **Loading State:** Skeleton table rows with shimmering animation while retrieving workout plan records.
- **Empty / Error State:** Centered empty state with dumbbell illustration and "No workout plans found" message.

## 3.41.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| Page | Pagination page number (Optional, integer >= 1, default 1). |
| Limit | Number of plan records returned per page (Optional, integer 1 - 100, default 10). |
| Search | Keyword matching plan name or goal (Optional, string max 100 characters). |
| Status | Operational plan status filter (Optional, enum: DRAFT, ACTIVE, ARCHIVED). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Data | Array of workout plan summary records. |
| Id | Unique workout plan identifier (UUID v4), item field of `Data`. |
| PlanName | Title of the workout curriculum, item field of `Data`. |
| Goal | Targeted fitness goal, item field of `Data`. |
| DurationWeeks | Total program duration in weeks, item field of `Data`. |
| DaysPerWeek | Prescribed training frequency in days per week, item field of `Data`. |
| TotalExercises | Total count of exercise movements prescribed, item field of `Data`. |
| Status | Operational curriculum status (DRAFT, ACTIVE, ARCHIVED), item field of `Data`. |
| Version | Current plan version number, item field of `Data`. |
| UpdatedAt | Plan last modified timestamp in ISO 8601, item field of `Data`. |
| Customer | Assigned client profile basic object, item field of `Data`. |
| Id | Client UUID identifier, field of `Customer`. |
| FullName | Client legal full name, field of `Customer`. |
| CustomerCode | Unique member operational code, field of `Customer`. |
| AvatarUrl | Client avatar CDN image URL, field of `Customer`. |
| Meta | Pagination metadata object. |
| Total | Total number of workout plans matching query, field of `Meta`. |
| Page | Current page number, field of `Meta`. |
| Limit | Number of records per page, field of `Meta`. |
| TotalPages | Total available pagination pages, field of `Meta`. |
