# 3.124 Function: View Top Trainers (UC-57.4)


## 3.124.1 Function Description

Interface:
A specialized performance evaluation and podium ranking screen (/admin/trainers - Top Trainers Podium section) and Executive Dashboard widget. Designed for MANAGER and ADMIN to identify, evaluate, and reward the highest-performing Personal Trainers based on a multi-dimensional performance score combining completed teaching hours, package sales revenue, and customer feedback ratings.
Data Processing Overview:
Evaluation Parameter Selection: Manager selects evaluation timeframe (This Month, Last Month, This Quarter, This Year) and ranking limit (default: 5 or 10).
API Invocation: Client invokes GET /api/trainers/admin/top-trainers.
Multi-Metric Aggregation Logic:
- Queries all approved trainers (status = 'APPROVED') from the trainers table.
- For each trainer, calculates completed training hours from bookings (status = 'COMPLETED').
- Calculates PT revenue generated from linked customer_packages sales.
- Queries average rating and total review counts from trainer_reviews.
- Calculates normalized Overall Performance Score: OPS = (Hours * 0.4) + (Revenue * 0.4) + (Rating * 0.2).
- Ranks trainers in descending order of OPS and assigns rankings (#1, #2, #3...).
Podium & Table Presentation: Renders Top 3 Podium (Gold #1, Silver #2, Bronze #3) with avatar cards, and detailed performance table.

## 3.124.2 Screen Layout

Figure 3.125.1: Top Performing Personal Trainers Podium & Leaderboard Layout (/admin/trainers)
Screen Elements:
Leaderboard Header: Title 'Bảng Xếp Hạng Huấn Luyện Viên Xuất Sắc', Period Selector dropdown, and Refresh button.
Top 3 Podium Showcase:
- 1st Place (Gold Pedestal): Center elevated card, trainer avatar, crown badge, full name, specialties, teaching hours, PT revenue, and star rating.
- 2nd Place (Silver Pedestal): Left card with silver medal badge.
- 3rd Place (Bronze Pedestal): Right card with bronze medal badge.
Aggregate Metric Cards: Total Active PTs, Total Teaching Hours, Total PT Revenue Generated, Average PT Rating.
Ranked Performance Table: Full list with Rank, Trainer Avatar, Name, Specialties, Completed Hours, Revenue Generated, Rating, Reviews Count, and 'View Profile' action button.

## 3.124.3 Function Details

Input Data

| Data Name | Description |
| :--- | :--- |
| Bearer Token | Valid JWT token of authenticated MANAGER or ADMIN. |
| timeRange | Evaluation period enum: THIS_MONTH, LAST_MONTH, THIS_QUARTER, THIS_YEAR, CUSTOM. Default: THIS_MONTH. |
| startDate | Custom start date string (YYYY-MM-DD). Optional. |
| endDate | Custom end date string (YYYY-MM-DD). Optional. |
| limit | Number of top trainers to retrieve (integer, 1 - 50). Default: 5. |

Validation Rules
Role Authorization: Restricted to MANAGER and ADMIN roles.
Trainer Status Constraint: Only trainers with status === 'APPROVED' are included in ranking calculations.
Review Threshold: Trainers with 0 reviews display default 5.0 base rating or N/A with 0 review count.
Output Data

| Data Name | Description |
| :--- | :--- |
| HTTP Status Code | 200 OK on success; 400 Bad Request; 401/403. |
| summary | Object containing totalActiveTrainers, totalTeachingHours, totalPtRevenue, averageRating. |
| podium | Array of top 3 trainer objects: { rank, trainerId, fullName, avatarUrl, specialties, teachingHours, ptRevenue, averageRating, totalReviews, score }. |
| trainers | Array of all ranked trainer objects matching the requested limit. |
