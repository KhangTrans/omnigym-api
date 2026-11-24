# 3.61.2 Function: Resolve Training Plateau Alert (UC-61.2)

## 3.61.2.1 Function Description

**Interface:** Trainer Web Portal Modal, Training Plateau Intervention (`/trainer/progress`) (UC-61.2)

## 3.61.2.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 61.2: Training Plateau Intervention*

**Modal Header:** Displays the intervention title, customer name, and exercise name.

**Quick Action Templates:** Deload Week and Exercise Variation buttons populate the guidance field with suggested text.

**Client Guidance & Action Plan:** Text area containing the Trainer's intervention instructions; guidance is required when confirming a resolution.

**Sports Science Recommendation:** Displays the system-generated recommendation for the selected alert.

**Open Client Profile:** Opens the customer's profile to allow separate workout-plan changes.

**Dismiss and Confirm Buttons:** Dismiss marks the alert as dismissed; Confirm submits the guidance and resolves the alert. Both buttons are disabled while a request is being submitted, and Confirm displays a spinner during a resolve request.

**Close Control:** Closes the modal without submitting an action.

**Error State:** A toast displays validation or request errors; the modal remains open after a failed request.

## 3.61.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Plateau alert identifier in the URL path (Required, UUID). |
| action | Alert action (Required, enum: `ACKNOWLEDGE`, `RESOLVE`, `DISMISS`); the current modal submits `RESOLVE` or `DISMISS`. |
| adjustmentNote | Trainer guidance (Required for `RESOLVE`, string, 10–1,000 characters); the current modal trims the value and omits it for `DISMISS`. |

### Output Data

| Data Name | Description |
| :--- | :--- |
| id | Alert UUID. |
| customerId | Customer UUID. |
| customerName | Customer display name. |
| customerCode | Optional customer code. |
| customerAvatar | Optional customer avatar URL or null. |
| trainerId | Optional assigned Trainer UUID or null. |
| trainerName | Optional Trainer display name or null. |
| exerciseId | Exercise UUID. |
| exerciseName | Exercise name. |
| muscleGroup | Primary muscle group. |
| triggeredAt | Alert detection timestamp in ISO 8601 format. |
| consecutiveWeeks | Number of consecutive weeks recorded. |
| avgRpe | Optional average trainer-reported RPE or null. |
| customerFatigueLevel | Optional customer fatigue level or null; the current mapper returns null. |
| customerSorenessLevel | Optional customer soreness level or null; the current mapper returns null. |
| alertStatus | Updated alert status. |
| adjustmentNote | Optional Trainer guidance or null. |
| resolvedAt | Optional resolution or dismissal timestamp in ISO 8601 format or null. |
| stagnantVolume | Recorded volume at detection in kilograms. |
| estimated1rm | Recorded estimated one-repetition maximum in kilograms. |
| weeklyMetrics | Array of weekly performance metric objects. |
| weekLabel | Week label, item field of `weeklyMetrics`. |
| startDate | Week start timestamp in ISO 8601 format, item field of `weeklyMetrics`. |
| volumeKg | Weekly training volume in kilograms, item field of `weeklyMetrics`. |
| estimated1rmKg | Weekly estimated one-repetition maximum in kilograms, item field of `weeklyMetrics`. |
| topSet | Optional description of the highest estimated one-repetition maximum set, item field of `weeklyMetrics`. |
| detectedCause | Suggested plateau cause. |
| systemRecommendation | Suggested intervention guidance. |
