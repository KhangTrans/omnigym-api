# 3.41.3 Function: Create Lesson Plan (UC-41.3)

## 3.41.3.1 Function Description
- **Interface:** Trainer Workout Plan Builder Screen (/trainer/lesson-plans/create) (UC-41.3) A full-page workout plan authoring interface integrated within the Trainer Portal (/trainer/lesson-plans/create) for the Trainer role in the OmniGym platform.

## 3.41.3.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 41.3.1: Create Workout Plan Builder Screen*

- **Overview Configuration Panel:** Target Muscle Group pills (Chest, Back, Legs, Shoulders, Arms, Core, Full Body), "Workout Plan Name *" input field, and "Fitness Goal *" text input field.
- **Workout Routine Editor (Left Column):** Container listing added routine exercises showing exercise order number, name, origin badge (System/Custom), target muscle group, Move Up/Down buttons, Remove button, and set-by-set input rows (Set number, Reps, Weight kg, Rest seconds, Add Set button).
- **Exercise Library Catalog (Right Column):** Search input ("Search exercise name..."), muscle group filter chips, origin filter selector (All, System, Custom), and exercise list items with "Add" or "Added" action buttons.
- **Bottom Action Bar:** Left "Back to List" navigation button (/trainer/lesson-plans) and right primary "Save Workout Plan" submission button with loading spinner indicator.
- **Loading State:** Disabled action buttons with loading spinner during curriculum validation and persistence.
- **Empty / Error State:** Inline validation error toasts if required fields (Plan Name, Goal) or exercises are missing.

## 3.41.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| PlanName | Title of the workout plan (Required, string 2 - 100 characters). |
| Goal | Targeted fitness goal (Required, string max 100 characters). |
| MuscleGroup | Primary muscle focus (Optional, string max 50 characters). |
| DurationWeeks | Program length in weeks (Optional, integer 1 - 52, default 4). |
| DaysPerWeek | Prescribed weekly training frequency (Optional, integer 1 - 7, default 3). |
| CustomerId | Assigned client UUID identifier (Optional, UUID v4 format). |
| Status | Initial publishing status (Optional, enum: DRAFT, ACTIVE, default ACTIVE). |
| Details | Array of prescribed exercise movement configurations (Required, non-empty array). |
| ExerciseId | Target exercise movement UUID, item field of `Details` (Required, UUID v4). |
| DayOfWeek | Scheduled day of week (2 = Monday ... 8 = Sunday), item field of `Details` (Required, integer 2 - 8). |
| OrderIndex | Execution sequence order, item field of `Details` (Required, integer >= 1). |
| Sets | Target completed sets, item field of `Details` (Required, integer 1 - 20). |
| Reps | Target repetitions per set, item field of `Details` (Required, string format "10-12"). |
| Weight | Prescribed weight load in kg, item field of `Details` (Optional, number >= 0). |
| RestSeconds | Prescribed rest pause between sets, item field of `Details` (Optional, integer 0 - 600, default 60). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 201). |
| Message | Success confirmation message string. |
| Id | Newly created workout plan identifier (UUID v4). |
| PlanName | Title of the workout curriculum. |
| Goal | Targeted fitness goal. |
| DurationWeeks | Total program duration in weeks. |
| DaysPerWeek | Weekly training frequency. |
| Status | Operational curriculum status (ACTIVE). |
| Version | Initial version sequence number (integer 1). |
| CreatedAt | Creation timestamp in ISO 8601. |
