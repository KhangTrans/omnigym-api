# 3.47.4 Function: View Training Progress & Metrics (UC-47.4)

## 3.47.4.1 Function Description
- **Interface:** Trainer Client Progress Dashboard Workspace (/trainer/customers/[id]) (UC-47.4) A student athletic progress dashboard integrated within the Personal Trainer Portal (/trainer/customers/[id]) for the Trainer role in the OmniGym platform.

## 3.47.4.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 47.4.1: Student Athletic Progress Dashboard*

- **Client Navigation Header:** Client profile banner with student avatar, Full Name, customer code, active package badge, and back link.
- **Athletic KPI Metric Tiles:** Four metric overview tiles displaying Total Completed Sessions, Total Training Volume (kg per BR-037), Progressive Overload Rate (%), and One-Rep Max (1RM) Milestones count.
- **Progressive Overload Volume Curve:** Interactive line chart tracking historical session-by-session training volume (kg) and estimated caloric expenditure over time.
- **1RM Personal Record Milestones:** Tracked strength PR cards displaying highest calculated 1RM for core movements (Bench Press, Squat, Deadlift).
- **Biometric Transformation Timeline:** Historical body metrics chart and InBody scan log comparison (Weight kg, Body Fat %, Muscle Mass kg).
- **Loading State:** Skeleton metric tiles and shimmering chart placeholders while loading student performance data.
- **Empty / Error State:** Clean placeholder illustration informing trainer when student has not completed any training sessions.

## 3.47.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| CustomerId | Target client UUID identifier passed as URL path parameter (Required, UUID v4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| CustomerId | Student UUID identifier. |
| CustomerName | Student full legal name. |
| TotalSessions | Total completed personal training sessions count. |
| TotalVolumeKg | Total accumulated training volume in kg (Sets x Reps x Weight). |
| MetricsHistory | Array of student biometric scan records. |
| WeightKg | Measured weight in kg, item field of `MetricsHistory`. |
| BodyFatPct | Measured body fat percentage, item field of `MetricsHistory`. |
| MuscleMassKg | Measured skeletal muscle mass, item field of `MetricsHistory`. |
| MeasuredAt | Measurement date in ISO 8601, item field of `MetricsHistory`. |
