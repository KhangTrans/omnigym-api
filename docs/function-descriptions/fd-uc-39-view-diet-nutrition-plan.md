# 3.39 Function: View Diet & Nutrition Plan (UC-39)

## 3.39.1 Function Description
- **Interface:** Customer Diet & Nutrition Regimen Screen (/nutrition-plan) (UC-39) A personalized nutrition regimen display screen integrated within the Customer Portal (/nutrition-plan) for the Customer role in the OmniGym platform.

## 3.39.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 39.1: Diet & Nutrition Regimen Screen*

- **Page Header Bar:** Header title ("Diet & Nutrition Regimen"), subtitle description, and "Refresh" data button.
- **Unassigned State Card:** Callout banner when member has not booked a trainer, featuring "Book Personal Trainer" navigation button (/trainers).
- **Pending Preparation Card:** Status card ("Your Nutrition Plan is Being Prepared") when personal trainer has not yet published an active plan, with "View Past Plans" button if history exists.
- **Active Plan Overview Card:** Active Plan badge, Published date, Plan Title, and "Plan History" modal button.
- **Personal Trainer Profile Card:** Assigned coach avatar, Full Name, specialization, and "Prescribed by Personal Trainer" badge.
- **KPI Energy Summary Cards:** Two metric cards displaying "Target Calories" (kcal/day) and "Daily Meals" (meals/day count).
- **Trainer Guidelines Card:** Coach special dietary directives, hydration tips, and supplement guidelines callout.
- **Daily Meal Breakdown Grid:** Card grid rendering scheduled meals with Meal Name badge (Breakfast, Lunch, Dinner...), Caloric content (kcal), and Food ingredients list.
- **Nutrition Plan History Modal:** Modal dialog reviewing past archived diet plans with list view, meal breakdown details, and close button.
- **Loading State:** Centered spinning loader icon while retrieving nutrition plan records.
- **Empty / Error State:** Unassigned or empty callout banner when member has not booked a trainer or when active plan is missing.

## 3.39.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Id | Active nutrition plan UUID identifier. |
| PlanName | Title of the dietary plan. |
| DailyCalories | Target daily caloric intake in kcal. |
| Status | Operational status of the plan (ACTIVE). |
| CreatedAt | Plan publication timestamp formatted in ISO 8601. |
| Notes | Coach dietary guidelines and advice notes. |
| Trainer | Assigned coach profile object. |
| Id | Coach UUID identifier, field of `Trainer`. |
| FullName | Coach full legal name, field of `Trainer`. |
| Specialization | Primary coaching specialization, field of `Trainer`. |
| Meals | Array of scheduled daily meals. |
| Name | Scheduled meal label (e.g. Breakfast), item field of `Meals`. |
| Calories | Caloric content in kcal, item field of `Meals`. |
| Items | Prescribed food menu ingredients, item field of `Meals`. |
