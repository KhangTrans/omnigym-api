# 3.46.2 Function: View My Reviews List (UC-46.2)

## 3.46.2.1 Function Description
- **Interface:** Web Trainer Portal - My Reviews Dashboard (`/trainer/reviews`) (UC-46.2)

---

## 3.46.2.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.46.2.1: Trainer My Reviews Dashboard & Reviews Management Table*

- **Quality Rating & Distribution Panel:** Left-hand summary card featuring overall rating score ('4.5 / 5.0') with gold stars, total review counter ('2 total reviews'), and star breakdown progress bars (5★ down to 1★) displaying review count per rating tier.
- **Search & Filter Toolbar:**
  - Search Input: Text input with placeholder 'Search by client, content...' for keyword filtering.
  - Reply Status Filter: Dropdown selector ('Reply Status: All', 'Unreplied', 'Replied').
  - Star Rating Filter: Dropdown selector ('Star Rating: All', '5 stars', '4 stars', etc.).
- **Reviews Data Table:** Responsive table presenting the following columns:
  - Client: Student initial avatar, full name, and customer code badge ('CUS-XXXX').
  - Rating: 5-star rating graphic with numerical score (e.g., '(5/5)').
  - Feedback Content: Review comment quote, enrolled package tag, and indented green official response preview.
  - Date: Formatted submission date (DD/MM/YYYY).
  - Reply Status: Status pill badge ('Replied' in emerald).
  - Action: Control buttons including 'Reply' for unanswered reviews, 'Edit Reply' for existing replies, and 'Details' to view the review.
- **Pagination & Counter Bar:** Summary counter ('Showing 2 of 2 records') alongside 'Previous', 'Page 1 of 1', and 'Next' navigation controls.
- **Loading State:** Displays skeleton rows across the reviews table during data retrieval.
- **Empty / Error State:** Displays empty state placeholder when no reviews match active filters, or error toast notification on network failure.

---

## 3.46.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| page | Current page number (Optional query parameter, positive integer, default 1). |
| limit | Number of records per page (Optional query parameter, integer 1 to 50, default 10). |
| rating | Star rating filter (Optional query parameter, integer 1 to 5). |
| replyStatus | Filter by reply status (Optional query parameter, enum: 'ALL', 'UNREPLIED', 'REPLIED', default 'ALL'). |
| search | Keyword search string matching customer name, code, or comment text (Optional query parameter, string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Truy xuất danh sách đánh giá của huấn luyện viên thành công."). |
| summary | Aggregate statistics summary object. |
| ratingAvg | Rolling 12-month average rating score, field of `summary`. |
| totalReviews | Lifetime total count of reviews received, field of `summary`. |
| twelveMonthsReviewCount | Number of reviews received within the past 12 months, field of `summary`. |
| unrepliedCount | Number of reviews awaiting trainer response, field of `summary`. |
| starDistribution | Array of star rating distribution objects, field of `summary`. |
| star | Rating value from 1 to 5, item field of `starDistribution`. |
| count | Review count in this star tier, item field of `starDistribution`. |
| percentage | Percentage proportion of reviews in this star tier, item field of `starDistribution`. |
| reviews | Array of trainer review records. |
| id | Unique UUID of the review record, item field of `reviews`. |
| clientName | Full name of the reviewing student, item field of `reviews`. |
| clientAvatar | Profile avatar URL of the student (or null), item field of `reviews`. |
| clientCode | Membership code identifier of the student, item field of `reviews`. |
| rating | Star rating score (integer 1 to 5), item field of `reviews`. |
| comment | Qualitative comment written by the member (or null), item field of `reviews`. |
| replyComment | Official response text written by the trainer (or null), item field of `reviews`. |
| hasReply | Boolean flag indicating whether review has an official reply, item field of `reviews`. |
| packageName | Name of the enrolled coaching package (or null), item field of `reviews`. |
| createdAt | ISO 8601 creation timestamp, item field of `reviews`. |
| formattedDate | Submission date formatted for client display (DD/MM/YYYY), item field of `reviews`. |
| pagination | Pagination metadata object. |
| page | Current page index, field of `pagination`. |
| limit | Number of items per page, field of `pagination`. |
| total | Total count of matching reviews, field of `pagination`. |
| totalPages | Total number of available pages, field of `pagination`. |
