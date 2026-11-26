# 3.52.4 Function: View Trainer Reviews List (UC-52.4)

## 3.52.4.1 Function Description
- **Interface:** Web Management Portal - Trainer Reviews Console (`/admin/reviews`) (UC-52.4)

---

## 3.52.4.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.52.4.1: Staff Trainer Reviews & Performance Oversight Console*

- **Review Moderation Header:** Section title 'Review Moderation' with book open icon, descriptive subtitle, and manual 'Refresh' button.
- **Moderation Tab Selector:** Toggle controls between 'Gym Reviews (X)' and 'Trainer Reviews (X)' with live count badges.
- **Trainer Coaching Quality & Rating Summary Section:**
  - Section Header: Title 'Trainer Coaching Quality & Rating Summary', subtitle 'Rolling 12-month average performance scores', and global system average rating score ('X.X / 5.0 (System Avg)').
  - Trainer Performance Cards Grid: Multi-column responsive grid of coach cards displaying trainer portrait avatar, full coach name, coaching specialization text, 12-month quality star rating score (e.g., '★ 5.0'), and total reviews counter. Clicking any card toggles an immediate filter on the reviews table for that specific trainer.
- **Search & Filter Toolbar:**
  - Keyword Search Box: Input field with placeholder 'Search by trainer, customer, feedback...' and clear button.
  - Trainer Filter Dropdown: Select dropdown with options 'All Trainers' and individual coaches with their average rating.
  - Star Rating Filter Dropdown: Select dropdown with options 'All Ratings', '5 Stars', '4 Stars', '3 Stars', '2 Stars', '1 Star'.
  - Reply Status Filter Dropdown: Select dropdown with options 'All Status', 'Replied', 'Pending Reply'.
- **Trainer Reviews Data Table:** Responsive table presenting the following columns:
  - TRAINER: Coach profile avatar, coach full name, and average rating badge.
  - CUSTOMER: Customer initial avatar, full name, and customer code.
  - RATING: Visual 5-star rating graphic and numerical score (e.g., '(5/5)').
  - FEEDBACK CONTENT: Qualitative feedback text with linked PT package badge (e.g., 'PT Discovery Pack (3 Sessions)') and indented green official trainer response preview.
  - DATE: Formatted submission date (DD/MM/YYYY).
  - STATUS: Reply status pill ('REPLIED' in emerald or 'PENDING REPLY' in amber).
  - ACTION: Action button 'Details' (opens full trainer review detail modal).
- **Loading State:** A loading message and spinner appear in the table while reviews are being fetched.
- **Empty / Error State:** An empty state message appears when no records match the filters. A list-loading failure is logged to the console.

---

## 3.52.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| page | Current page index for pagination (Optional query parameter, integer >= 1, default 1). |
| limit | Number of review records per page (Optional query parameter, integer 1 to 50, default 10). |
| trainerId | UUID filter to retrieve reviews for a specific coach (Optional query parameter, UUID format). |
| rating | Star rating filter criterion (Optional query parameter, integer 1 to 5). |
| replyStatus | Filter by reply status (Optional query parameter, enum: 'ALL', 'UNREPLIED', 'REPLIED', default 'ALL'). |
| search | Keyword search string matching customer name, code, trainer name, or review comment (Optional query parameter, string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message returned by the API. |
| summary | Aggregate statistics and trainer quality summary object. |
| totalReviews | Total count of all recorded trainer reviews across the system, field of `summary`. |
| averageSystemRating | Global average quality rating score across all trainers, field of `summary`. |
| totalTrainers | Total count of coaches registered in the facility, field of `summary`. |
| unrepliedCount | Number of trainer reviews currently awaiting coach reply, field of `summary`. |
| trainersSummary | Array of per-trainer performance summary items, field of `summary`. |
| trainerId | Unique UUID identifier of the coach, item field of `trainersSummary`. |
| trainerName | Full name of the coach, item field of `trainersSummary`. |
| trainerAvatar | Profile avatar URL of the coach (or null), item field of `trainersSummary`. |
| specialty | Coaching specialization or primary training domains, item field of `trainersSummary`. |
| ratingAvg | Rolling 12-month average quality rating score, item field of `trainersSummary`. |
| totalReviews | Total lifetime reviews received by this coach, item field of `trainersSummary`. |
| twelveMonthsReviewsCount | Total count of reviews received within the rolling 12-month window, item field of `trainersSummary`. |
| unrepliedCount | Number of reviews awaiting reply for this coach, item field of `trainersSummary`. |
| reviews | Array of trainer review records. |
| id | Unique UUID identifier of the review item, item field of `reviews`. |
| trainer | Evaluated trainer profile object, item field of `reviews`. |
| id | Unique UUID identifier of the coach, field of `trainer`. |
| fullName | Full name of the coach, field of `trainer`. |
| avatarUrl | Profile avatar URL of the coach (or null), field of `trainer`. |
| ratingAvg | Rolling average coaching rating score, field of `trainer`. |
| client | Reviewing customer profile object, item field of `reviews`. |
| id | Unique UUID identifier of the customer, field of `client`. |
| fullName | Full name of the reviewing customer, field of `client`. |
| customerCode | Membership code identifier of the customer, field of `client`. |
| avatarUrl | Profile avatar URL of the customer (or null), field of `client`. |
| phone | Contact phone number of the customer (or null), field of `client`. |
| email | Contact email address of the customer (or null), field of `client`. |
| packageName | Name of the personal training package associated with the review (or null), item field of `reviews`. |
| rating | Numerical star rating score given by customer (1 to 5), item field of `reviews`. |
| comment | Qualitative feedback comment written by customer, item field of `reviews`. |
| replyComment | Official response comment written by the coach (or null), item field of `reviews`. |
| hasReply | Boolean flag indicating whether the review has been answered, item field of `reviews`. |
| status | Current reply lifecycle state ('Replied' or 'Pending Reply'), item field of `reviews`. |
| createdAt | ISO 8601 creation timestamp, item field of `reviews`. |
| formattedDate | Localized submission date string (DD/MM/YYYY), item field of `reviews`. |
| pagination | Pagination metadata object. |
| page | Current page index, field of `pagination`. |
| limit | Items per page limit, field of `pagination`. |
| total | Total count of reviews matching active filters, field of `pagination`. |
| totalPages | Calculated total available pages, field of `pagination`. |
