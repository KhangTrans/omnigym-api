# 3.34 Function: View Training Progress & Metrics (UC-34)

## 3.34.1 Function Description
- **Interface:** Member Body Metrics & Progress Workspace (/body-metrics) (UC-34) A physical transformation tracking dashboard integrated within the Customer Portal (/body-metrics) for the Customer role in the OmniGym platform.

## 3.34.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 34.1: Body Metrics & Progress Dashboard*

- **Header & Action Bar:** Dashboard title ("Body Metrics & Progress"), subtitle description, and "Refresh" data button.
- **Plateau Alert Callout Banner:** Alert banner (highlighted when strength/weight plateau is detected) providing training volume adjustment tips.
- **Assigned Coach Profile Card:** Personal Trainer card displaying coach avatar, Full Name, specialization, and direct contact options.
- **Biometric Overview Metric Cards:** Four KPI summary cards showing Current Weight (kg), Body Fat Percentage (%), Skeletal Muscle Mass (kg), and BMI with delta change indicators.
- **Transformation Timeline Charts:** Interactive multi-line chart tracking Weight, Body Fat %, and Muscle Mass progress over historical measurement dates.
- **Scan History Data Table:** Historical measurement table detailing Scan Date, Weight (kg), Body Fat (%), Muscle Mass (kg), BMI, and evaluation notes.
- **Loading State:** Skeleton cards and placeholder charts while fetching biometric records.
- **Empty / Error State:** Empty state card when member has no recorded InBody scan entries.

## 3.34.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Customer | Member basic identification object. |
| Id | Customer UUID identifier, field of `Customer`. |
| FullName | Member full legal name, field of `Customer`. |
| AssignedTrainer | Assigned personal trainer profile object. |
| Id | Coach UUID identifier, field of `AssignedTrainer`. |
| FullName | Coach legal full name, field of `AssignedTrainer`. |
| AvatarUrl | Coach avatar image URL, field of `AssignedTrainer`. |
| LatestMetrics | Most recent body metrics snapshot object. |
| WeightKg | Current measured body weight in kg, field of `LatestMetrics`. |
| BodyFatPct | Current body fat percentage, field of `LatestMetrics`. |
| MuscleMassKg | Current skeletal muscle mass in kg, field of `LatestMetrics`. |
| Bmi | Current Body Mass Index score, field of `LatestMetrics`. |
| MetricsHistory | Array of historical biometric scan records. |
| Id | Scan record unique UUID, item field of `MetricsHistory`. |
| WeightKg | Recorded weight in kg, item field of `MetricsHistory`. |
| BodyFatPct | Recorded body fat percentage, item field of `MetricsHistory`. |
| MuscleMassKg | Recorded muscle mass in kg, item field of `MetricsHistory`. |
| Bmi | Calculated BMI value, item field of `MetricsHistory`. |
| MeasuredAt | Measurement timestamp in ISO 8601, item field of `MetricsHistory`. |
