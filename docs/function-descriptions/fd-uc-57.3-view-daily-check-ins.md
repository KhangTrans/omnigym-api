# 3.123 Function: View Daily Check-ins (UC-57.3)


## 3.123.1 Function Description

Interface:
A real-time attendance density and facility capacity tracking screen (/admin/check-in/statistics) designed for MANAGER, ADMIN, and STAFF supervisors. Organizes member facility traffic into 24-hour hourly density charts, calculates peak visitation hours, monitors active gym floor capacity utilization, and presents comparative attendance trends across days and weeks.
Data Processing Overview:
Filter Setup: User selects time preset (Today, Last 7 Days, This Month) and optional check-in method filter.
Endpoint Query: Client invokes GET /api/check-in/statistics.
Hourly Bucketing & Peak Analysis:
- Queries check_in_history records with status = 'SUCCESS' within the selected timeframe.
- Buckets check-in events into 24 one-hour intervals (00:00 to 23:00).
- Identifies the Peak Hour (peakHour) having the highest check-in frequency.
- Classifies traffic density levels (LOW, MODERATE, HIGH, PEAK) based on center capacity thresholds.
- Computes period-over-period attendance growth rate and average daily attendance volume.
Visual Dashboard Presentation: Displays today's attendance summary cards, 24-hour density bar chart with threshold markers, and peak hour alert banner.

## 3.123.2 Screen Layout

Figure 3.124.1: Member Traffic Density & Facility Load Monitoring Screen (/admin/check-in/statistics)
Screen Elements:
Attendance Overview Banner: Cards for Total Check-ins Today, Unique Members, Attendance Growth Rate, and Peak Operating Hour.
Peak Hour Advisory Banner: Contextual alert highlighting peak time (e.g. '17:00 - 18:00 (48 visits)') to guide staff shift assignments.
24-Hour Traffic Density Bar Chart: Interactive hourly bar chart representing attendance across all 24 hours of the day, color-coded by density level.
Check-In Method Breakdown: Percentage distribution pills across QR Code, Facial Recognition, RFID Card, and Manual Staff Check-In.
Multi-Day Attendance Trend: Line chart showing daily attendance volume over the selected date range.

## 3.123.3 Function Details

Input Data

| Data Name | Description |
| :--- | :--- |
| Bearer Token | Valid JWT token of authenticated MANAGER, ADMIN, or STAFF. |
| timeRange | Reporting preset enum: TODAY, LAST_7_DAYS, LAST_30_DAYS, THIS_MONTH, CUSTOM. Default: TODAY. |
| startDate | Custom start date string (YYYY-MM-DD). Optional. |
| endDate | Custom end date string (YYYY-MM-DD). Optional. |
| method | Check-in method filter: ALL, QR_CODE, FACE_RECOGNITION, RFID_CARD, MANUAL_STAFF. Default: ALL. |

Validation Rules
Authorization Constraint: Accessible to MANAGER, ADMIN, and STAFF roles.
Hourly Dimension Integrity: The system guarantees that all 24 hours (0h - 23h) are returned in the response array, preventing chart rendering defects during off-hours.
Empty Period Handling: If no check-ins occurred, returns zeroed counts and density level 'LOW' without errors.
Output Data

| Data Name | Description |
| :--- | :--- |
| HTTP Status Code | 200 OK on success; 400 Bad Request; 401/403. |
| summary | Object containing totalCheckIns, uniqueMembers, growthRate, and averageDailyCheckIns. |
| hourlyDistribution | Array of 24 hourly objects: { hour, formattedHour, checkInCount, percentage, densityLevel }. |
| peakHour | Peak hour object: { hour, formattedHour, checkInCount, percentage, densityLevel }. |
| dailyTrend | Array of daily attendance points: { date, count, uniqueMembers }. |
