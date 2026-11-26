# 3.10 Function: View Gym Reviews List (UC-10)

## 3.10.1 Function Description
- **Interface:** Public Web Portal - Gym Reviews Catalog (`/gym-info`) (UC-10)

---

## 3.10.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.10.1: Public Gym Reviews Catalog & Rating Distribution Interface*

- **Member Reviews & Experiences Header:** Section title with gold star badge and introductory subtitle.
- **Write Your Review CTA Button:** High-contrast emerald action button allowing eligible members to open the gym review submission dialog.
- **Aggregate Rating Overview Card:** Prominent display of overall average rating score ('4.9'), 5-star rating graphic, verified review count ('7 verified reviews'), and star breakdown progress bars (5 stars down to 1 star with percentage labels).
- **Rating Filter Toolbar:** Filter button group ('All (7)', '5 stars (6)', '4 stars (1)', '3 stars (0)', '2 stars (0)', '1 star (0)') enabling instant score-based filtering.
- **Review Cards Grid:** Chronological grid of review cards presenting member avatar badge, reviewer name, membership tag ('Hội viên OmniGym'), star rating, submitted feedback comment, indented official staff reply box ('OmniGym Customer Support Staff:'), and timestamp.
- **Loading State:** Skeleton review cards during data fetching or filter transitions.
- **Empty / Error State:** Empty state message displaying 'No reviews found for this rating tier' when no feedback matches active filter.

---

## 3.10.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| page | Page number for pagination (Optional query parameter, positive integer, default 1). |
| limit | Number of review cards per page (Optional query parameter, integer 1 to 50, default 10). |
| rating | Star rating filter criterion (Optional query parameter, integer 1 to 5). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Gym reviews retrieved successfully."). |
| summary | Aggregate rating summary object. |
| averageRating | Overall average rating score across all gym reviews, field of `summary`. |
| totalReviews | Total count of all submitted gym reviews, field of `summary`. |
| starDistribution | Array of rating distribution objects, field of `summary`. |
| star | Star category label (e.g., '5 sao'), item field of `starDistribution`. |
| count | Total count of reviews in this star tier, item field of `starDistribution`. |
| pct | Percentage proportion of reviews in this star tier, item field of `starDistribution`. |
| reviews | Array of gym review items. |
| id | Unique UUID of the review record, item field of `reviews`. |
| customerId | Unique UUID of the reviewing customer, item field of `reviews`. |
| customerCode | Membership code identifier of the customer (or null), item field of `reviews`. |
| user | Full name of the reviewing member, item field of `reviews`. |
| avatarUrl | Profile picture URL of the reviewing member (or null), item field of `reviews`. |
| rating | Numerical star rating score given by customer (1 to 5), item field of `reviews`. |
| comment | Qualitative feedback comment written by member, item field of `reviews`. |
| reply | Official reply comment from gym support staff (or null), item field of `reviews`. |
| date | Formatted date string (DD/MM/YYYY), item field of `reviews`. |
| createdAt | ISO 8601 creation timestamp of the review, item field of `reviews`. |
| updatedAt | ISO 8601 last update timestamp of the review (or null), item field of `reviews`. |
| editCount | Number of times the review has been edited, item field of `reviews`. |
| isEdited | Boolean flag indicating whether the review has been edited, item field of `reviews`. |
| tier | Display tier label of the member, item field of `reviews`. |
| pagination | Pagination metadata object. |
| page | Current retrieved page index, field of `pagination`. |
| limit | Items per page limit, field of `pagination`. |
| total | Total matching reviews count for the active filter, field of `pagination`. |
| totalPages | Calculated total number of available pages, field of `pagination`. |
