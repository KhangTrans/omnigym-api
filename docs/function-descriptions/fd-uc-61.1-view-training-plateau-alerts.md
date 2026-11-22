# 3.61.1 Function: View Training Plateau Alerts (UC-61.1)

## 3.61.1.1 Function Description

**Interface:** Trainer Web Portal Page, Client Progress (`/trainer/progress`) (UC-61.1)

## 3.61.1.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 61.1: Training Plateau Alerts*

**Section Header:** Displays the Training Plateau Alerts title and its three-week analysis description.

**Status Tabs:** The Pending and Resolved tabs filter the returned alerts and display their respective counts when greater than zero.

**Alert Cards:** Each card displays the customer name, exercise name, muscle group, status or consecutive-week indicator, and weekly volume values. Pending cards also display average RPE and a Resolve button; resolved cards show the resolution date and guidance when available.

**Empty / Loading State:** The section is hidden while initial data is unavailable and when there are no alerts or counts. If the selected tab has no alerts while the section is visible, an empty-state message is displayed. The section does not render a dedicated loading indicator or fetch-error message.

## 3.61.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| status | Alert status filter (Optional, enum: `ACTIVE`, `RESOLVED`, `ALL`; default: `ACTIVE`). The current Trainer interface requests `ALL` and filters tabs locally. |

### Output Data

| Data Name | Description |
| :--- | :--- |
| alerts | Array of training plateau alert objects. |
| id | Alert UUID, item field of `alerts`. |
| customerId | Customer UUID, item field of `alerts`. |
| customerName | Customer display name, item field of `alerts`. |
| customerCode | Optional customer code, item field of `alerts`. |
| customerAvatar | Optional customer avatar URL or null, item field of `alerts`. |
| trainerId | Optional assigned Trainer UUID or null, item field of `alerts`. |
| trainerName | Optional Trainer display name or null, item field of `alerts`. |
| exerciseId | Exercise UUID, item field of `alerts`. |
| exerciseName | Exercise name, item field of `alerts`. |
| muscleGroup | Primary muscle group, item field of `alerts`. |
| triggeredAt | Alert detection timestamp in ISO 8601 format, item field of `alerts`. |
| consecutiveWeeks | Number of consecutive weeks recorded, item field of `alerts`. |
| avgRpe | Optional average trainer-reported RPE or null, item field of `alerts`. |
| customerFatigueLevel | Optional customer fatigue level or null, item field of `alerts`; the current mapper returns null. |
| customerSorenessLevel | Optional customer soreness level or null, item field of `alerts`; the current mapper returns null. |
| alertStatus | Alert status, item field of `alerts`. |
| adjustmentNote | Optional Trainer guidance or null, item field of `alerts`. |
| resolvedAt | Optional resolution timestamp in ISO 8601 format or null, item field of `alerts`. |
| stagnantVolume | Recorded volume at detection in kilograms, item field of `alerts`. |
| estimated1rm | Recorded estimated one-repetition maximum in kilograms, item field of `alerts`. |
| weeklyMetrics | Array of weekly performance metric objects, item field of `alerts`. |
| weekLabel | Week label, item field of `weeklyMetrics`. |
| startDate | Week start timestamp in ISO 8601 format, item field of `weeklyMetrics`. |
| volumeKg | Weekly training volume in kilograms, item field of `weeklyMetrics`. |
| estimated1rmKg | Weekly estimated one-repetition maximum in kilograms, item field of `weeklyMetrics`. |
| topSet | Optional description of the highest estimated one-repetition maximum set, item field of `weeklyMetrics`. |
| detectedCause | Suggested plateau cause, item field of `alerts`. |
| systemRecommendation | Suggested intervention guidance, item field of `alerts`. |
| activeCount | Number of returned valid ACTIVE and ACKNOWLEDGED alerts. |
| resolvedCount | Number of returned valid RESOLVED alerts. |
