# 3.121 Function: View Payment Statistics (UC-57.1)


## 3.121.1 Function Description

Interface:
A comprehensive financial intelligence and cash flow dashboard (/admin/payments/statistics) accessible to MANAGER, ADMIN, and SYSTEM_ADMIN roles. Positioned as a dedicated tab alongside the Transaction List (/admin/payments), this interface organizes revenue data into three synchronized sections: Top-level Financial KPI Cards (Gross Inflow, Net Cash Flow, Success Rate, Average Order Value, Cashless Adoption Ratio), Interactive Visual Charts (Continuous Cash Flow Area Trend, Revenue Breakdown by Package Type Donut Chart, Payment Method Distribution Pie Chart), and Top-Performing Packages Leaderboard.
Data Processing Overview:
Filter Initialization & Period Selection: The manager selects a preset reporting period (e.g., Last 30 Days, This Month, This Quarter) or a custom date range, with configurable intervals (Day, Week, Month).
Data Query & Retrieval: Client dispatches GET /api/payments/statistics. Backend resolves current date bounds and equivalent previous comparison period.
Database Querying via Prisma: Queries payment_transactions records matching filter conditions (status IN ['PAID', 'REFUNDED', 'PENDING']) joined with customer_packages and packages entities.
Financial Metrics Aggregation:
- Calculates Gross Revenue (sum of all PAID transactions) and Total Refunded (sum of REFUNDED transactions).
- Computes Net Cash Flow = Gross Revenue - Total Refunded.
- Computes Average Order Value (AOV) = Gross Revenue / Total Paid Transactions.
- Computes Cashless Ratio = (PayOS + VNPay revenue) / Gross Revenue * 100.
- Evaluates Period Growth Rate = ((Current Net - Previous Net) / Previous Net) * 100.
Continuous Timeline Trend Mapping: Fills all missing date intervals with zero values to maintain unbroken trend lines across Day, Week, or Month scales.
Categorical Segmentation: Segregates revenue streams into Membership Packages vs PT Training Packages and maps payment distribution across PayOS, VNPay, and Cash.
Top Package Ranking: Identifies and ranks packages by total revenue contribution.
Client Dashboard Rendering: Visualizes metrics through Recharts area and donut charts, dynamic growth pills, and financial data tables.

## 3.121.2 Screen Layout

Figure 3.122.1: Payment Statistics & Cash Flow Analytics Dashboard Layout (/admin/payments/statistics)
Screen Elements:
Header & Action Toolbar: Title 'Báo Cáo Tổng Doanh Thu & Dòng Tiền Phòng Tập', Refresh button (RefreshCw), and Print Report button (Printer).
Navigation Tabs: Fixed-order 2-tab control: Tab 1 'Danh Sách Giao Dịch' (/admin/payments) and Tab 2 'Báo Cáo Doanh Thu & Dòng Tiền' (/admin/payments/statistics).
Filter Bar: Period presets (Today, Last 7 Days, Last 30 Days, This Month, Last Month, This Quarter, This Year, Custom), Group By selector (Day, Week, Month), Package Type filter (All, Membership Packages, PT Packages), and Payment Method filter (All, PayOS QR, VNPay, Cash).
Summary KPI Cards:
- Gross Cash Inflow (Gross Revenue) with percentage comparison pill versus previous period.
- Net Cash Flow (Inflow - Outflow).
- Total Paid Transactions (Count) & Cashless Ratio (% Cashless).
- Average Order Value (AOV) & Transaction Conversion Rate (% Conversion Rate).
Visual Charts Grid:
- Main Cash Flow Trend: Area chart plotting Gross Inflow (Green) and Net Cash Flow (Emerald) over time.
- Donut Chart 1 (Revenue by Source): Percentage revenue share of Membership vs PT Packages.
- Donut Chart 2 (Payment Method Breakdown): Payment method revenue distribution (PayOS, VNPay, Cash).
Top Packages Ranking Table: Ranked list displaying Package Name, Category Badge, Unit Price, Subscriptions Count, Total Revenue Generated, and Contribution Share.

## 3.121.3 Function Details

Input Data

| Data Name | Description |
| :--- | :--- |
| Bearer Token | Valid JWT token of an authenticated MANAGER, ADMIN, or SYSTEM_ADMIN (Authorization header). |
| timeRange | Reporting preset enum: TODAY, LAST_7_DAYS, LAST_30_DAYS, THIS_MONTH, LAST_MONTH, THIS_QUARTER, THIS_YEAR, CUSTOM. Default: LAST_30_DAYS. |
| startDate | Custom start date string (YYYY-MM-DD or ISO 8601). Required when timeRange = CUSTOM. |
| endDate | Custom end date string (YYYY-MM-DD or ISO 8601). Required when timeRange = CUSTOM. |
| groupBy | Data aggregation interval enum: DAY, WEEK, MONTH. Automatically selected based on date duration if omitted. |
| packageType | Package classification filter: ALL, MEMBERSHIP, PT. Default: ALL. |
| paymentMethod | Payment channel filter: ALL, PAYOS, VNPAY, CASH. Default: ALL. |

Validation Rules
Authorization Constraint: Caller must possess the MANAGER, ADMIN, or SYSTEM_ADMIN role. Returns HTTP 403 Forbidden for unauthorized roles.
Custom Date Range Validation (EX-01, EX-02):
- When timeRange = CUSTOM, startDate must be supplied; otherwise throws 400 Bad Request.
- startDate must not exceed endDate (startDate <= endDate). Throws 400 Bad Request if startDate > endDate.
Automatic GroupBy Normalization: If groupBy is omitted, periods <= 31 days default to DAY; 32 to 90 days default to WEEK; > 90 days default to MONTH.
Zero Division Guard: When total transactions or revenue equal 0, all ratios (AOV, Cashless %, Conversion %) gracefully return 0 without runtime exceptions.
Output Data

| Data Name | Description |
| :--- | :--- |
| HTTP Status Code | 200 OK on success; 400 Bad Request on invalid parameters; 401 Unauthorized; 403 Forbidden. |
| timeRangeInfo | Resolved date boundaries for current and prior comparison periods, including active groupBy interval. |
| summary | Object containing grossRevenue, netCashFlow, totalRefunded, totalPaidTransactions, pendingTransactions, refundedTransactions, averageOrderValue, cashlessRatio, periodGrowthRate, and transactionGrowthRate. |
| trend | Array of continuous time series objects: { period, label, inflow, outflow, netFlow, transactionCount }. |
| revenueBySource | Array of revenue breakdown objects: { type, typeName, revenue, percentage, transactionCount }. |
| paymentMethodBreakdown | Array of payment method objects: { method, methodName, revenue, percentage, transactionCount }. |
| topPackages | Array of top packages: { packageId, packageName, packageType, price, subscriptionsCount, totalRevenue, percentage }. |
