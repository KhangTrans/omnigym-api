# 3.122 Function: View Total Revenue (UC-57.2)


## 3.122.1 Function Description

Interface:
An executive financial reporting interface embedded within the Administration Dashboard (/admin/dashboard) and accessible via /admin/payments/total-revenue. Dedicated to Gym Managers and Owners, this interface delivers high-level revenue intelligence, comparing actual revenue collection against prior business cycles (MoM / QoQ), breaking down income streams between Membership cards and Personal Trainer contracts, and evaluating overall center profitability.
Data Processing Overview:
Reporting Cycle Resolution: Manager chooses reporting period (Today, This Month, Last Month, This Quarter, This Year, or Custom).
API Request Execution: Client requests GET /api/payments/total-revenue.
Revenue Recognition Logic:
- Determines exact start and end timestamps for the selected period and immediate prior baseline period.
- Queries all successful (PAID) and refunded (REFUNDED) transactions.
- Separates sales income into Membership card subscriptions versus PT personal trainer contracts.
- Calculates Net Recognized Revenue = Gross Inflow - Total Refunds.
- Calculates Period-over-Period Growth Rate = ((Current Net - Previous Net) / Previous Net) * 100.
- Identifies Top 5 selling packages by revenue volume.
Executive Dashboard Visualizer: Renders revenue dials, stacked area trend comparison, and comparative performance indicators.

## 3.122.2 Screen Layout

Figure 3.123.1: Total Revenue Executive Report Screen Layout
Screen Elements:
Executive Summary Header: Displays Total Realized Revenue, Net Revenue, and Period Growth Indicator.
Source Comparison Dial: Dual-stream progress visualizer displaying Membership Revenue (VNĐ, % share) versus PT Contract Revenue (VNĐ, % share).
Revenue Timeline Stacked Area Chart: Visualizes revenue accumulation over days or weeks, stacked by package category.
Top Package Leaderboard: Top packages contributing to total revenue with progress bars and subscription counters.
Print Toolbar: Dedicated Print Report button triggering browser-optimized print preview.

## 3.122.3 Function Details

Input Data

| Data Name | Description |
| :--- | :--- |
| Bearer Token | Valid JWT token of an authenticated MANAGER, ADMIN, or SYSTEM_ADMIN. |
| timeRange | Reporting preset enum: TODAY, THIS_MONTH, LAST_MONTH, THIS_QUARTER, THIS_YEAR, CUSTOM. Default: THIS_MONTH. |
| startDate | Custom start date string (YYYY-MM-DD). Optional. |
| endDate | Custom end date string (YYYY-MM-DD). Optional. |

Validation Rules
Role Authentication: Restricted to MANAGER, ADMIN, and SYSTEM_ADMIN roles.
Date Consistency: startDate <= endDate when custom range is applied.
Financial Integrity: Gross revenue calculations strictly filter transactions with status === 'PAID'; refund deductions filter status === 'REFUNDED'.
Output Data

| Data Name | Description |
| :--- | :--- |
| HTTP Status Code | 200 OK on success; 400 Bad Request; 401 Unauthorized; 403 Forbidden. |
| timeRangeInfo | Metadata of the reporting period and comparison baseline timestamps. |
| summary | Complete revenue metrics: grossRevenue, netRevenue, totalRefunded, membershipRevenue, membershipPercentage, ptRevenue, ptPercentage, periodGrowthRate, averageOrderValue. |
| trend | Stacked timeline data points breaking down membership and PT revenue per interval. |
| topRevenuePackages | Leaderboard of top packages ranked by revenue generated. |
