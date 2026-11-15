# 3.48.5 Function: Create Diet & Nutrition Plan (UC-48.5)

## 3.48.5.1 Function Description
- **Interface:** Trainer Client Nutrition Plan Workspace (/trainer/customers/[id]/nutrition-plan) (UC-48.5) A dedicated dietary plan authoring workspace integrated within the Trainer Portal (/trainer/customers/[id]/nutrition-plan) for the Trainer role in the OmniGym platform.

## 3.48.5.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 48.5.1: Create Nutrition Plan Workspace*

- **Active Plan Overview Banner:** Summary banner (when an active plan exists) displaying Current Plan Title, Daily Calories (kcal), Scheduled Meals counter, and active status indicator.
- **Member Assessment Reference Panel:** Client biometric & dietary assessment cards: Fitness Goal & Target Weight, Current Metrics (Weight, Height, BMI), Diet & Meal Frequency, Food Allergies warning callout, and Digestive Conditions.
- **Plan Targets Panel (Column 1):** Form inputs for "Diet Plan Name *", "Daily Caloric Target (kcal) *", and summary indicator matching planned meals calories against target calories.
- **Daily Meal Breakdown Panel (Column 2):** Header with "+ Add Meal" button, Real-time Caloric Matching Bar (total scheduled kcal vs target kcal with match badge), and meal cards with Meal Name input, Calories input, Food menu items textarea, and Remove button.
- **Archived Plan History Panel:** Collapsible history list showing past archived dietary plans with timestamp, calories, meal breakdown, and trainer guidelines.
- **Action Submission Button:** Bottom submit button with "Save & Activate Nutrition Plan" (Send icon) with loading spinner during processing.
- **Loading State:** Skeleton cards while loading client profile and existing nutrition history.
- **Empty / Error State:** Validation toast alerts if plan name is empty, daily calories are zero, or scheduled meals are empty.

## 3.48.5.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| CustomerId | Target client UUID identifier passed as URL path parameter (Required, UUID v4 format). |
| PlanName | Title of dietary regimen (Required, string 2 - 100 characters). |
| DailyCalories | Target daily energy intake in kcal (Required, integer 500 - 8000). |
| Meals | Array of scheduled meal objects (Required, non-empty array). |
| Name | Scheduled meal name (e.g., Breakfast), item field of `Meals` (Required, string max 50 characters). |
| Calories | Estimated caloric content of the meal in kcal, item field of `Meals` (Optional, number >= 0). |
| Items | Prescribed food items and ingredients, item field of `Meals` (Required, string max 500 characters). |
| Notes | Coach dietary instructions and hydration guidelines (Optional, string max 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 201). |
| Message | Success confirmation message string. |
| Id | Created nutrition plan UUID identifier. |
| CustomerId | Client UUID identifier. |
| PlanName | Title of the dietary plan. |
| DailyCalories | Target daily caloric intake in kcal. |
| Status | Operational status of the plan (ACTIVE per BR-047). |
| CreatedAt | Plan creation timestamp in ISO 8601. |
