# 3.41.4 Function: Update Lesson Plans (UC-41.4)

## 3.41.4.1 Function Description
- **Interface:** Trainer Workout Plan Edit Screen (/trainer/lesson-plans/[id]/edit) (UC-41.4) An exercise routine modification interface integrated within the Trainer Portal (/trainer/lesson-plans/[id]/edit) for the Trainer role in the OmniGym platform.

## 3.41.4.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 41.4.1: Edit Workout Plan Screen*

- **Overview Configuration Panel:** Target Muscle Group pills, pre-filled "Workout Plan Name *" input field, and pre-filled "Fitness Goal *" input field.
- **Workout Routine Editor (Left Column):** List of existing plan exercises with order number, movement title, origin tag, Move Up/Down buttons, Remove button, and set rows with editable Reps, Weight kg, and Rest seconds.
- **Exercise Library Catalog (Right Column):** Search bar, muscle group selector, origin filter pills (All, System, Custom), and exercise library items with "+ Add" button.
- **Bottom Action Bar:** Left "Back to List" navigation button and right primary "Update Workout Plan" submission button with loading spinner.
- **Loading State:** Skeleton cards loading existing plan configuration and exercise library.
- **Empty / Error State:** Validation toast notification if plan name is cleared or exercise routine is emptied.

## 3.41.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| Id | Target workout plan UUID identifier passed as URL path parameter (Required, UUID v4). |
| PlanName | Updated title of the workout plan (Required, string 2 - 100 characters). |
| Goal | Updated fitness goal (Required, string max 100 characters). |
| MuscleGroup | Primary muscle group focus (Optional, string max 50 characters). |
| Details | Array of updated exercise configurations (Required, non-empty array). |
| ExerciseId | Exercise movement UUID, item field of `Details` (Required, UUID v4). |
| DayOfWeek | Scheduled day of week (2 to 8), item field of `Details` (Required, integer 2 - 8). |
| OrderIndex | Execution order index, item field of `Details` (Required, integer >= 1). |
| Sets | Prescribed target sets, item field of `Details` (Required, integer 1 - 20). |
| Reps | Prescribed repetitions per set, item field of `Details` (Required, string format "10-12"). |
| Weight | Prescribed weight in kg, item field of `Details` (Optional, number >= 0). |
| RestSeconds | Rest interval in seconds, item field of `Details` (Optional, integer 0 - 600). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Id | Updated workout plan identifier (UUID v4). |
| PlanName | Updated title of the workout plan. |
| Goal | Updated fitness goal. |
| Version | Incremented version sequence number (e.g., 2 per BR-046). |
| UpdatedAt | Modification timestamp in ISO 8601. |
