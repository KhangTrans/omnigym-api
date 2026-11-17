# 3.10 Function: View Gym Reviews List

## 3.10.1 Function Description
Interface: Public Web Portal - Gym Reviews Catalog (/phong-gym) (UC-10)

## 3.10.2 Screen Layout

Figure 3.10.1: Public Gym Reviews Catalog & Rating Distribution Interface

Aggregate Rating Overview Card: Large average rating score (e.g., '4.9 / 5.0') with gold star icons, total community reviews count, star breakdown progress bars (5★ down to 1★), and 'Write a Review' CTA button.
Filter Toolbar: Interactive rating filter buttons ('All', '5 Stars', '4 Stars', '3 Stars', '2 Stars', '1 Star') allowing instant score filtering.
Review Cards List: Chronological cards displaying reviewer profile (avatar thumbnail, customer name, member tier badge), star rating, submission date, qualitative feedback comment, and indented official gym management reply box.
Pagination Navigation: Standard pagination bar with Previous, Next, and numeric page buttons.
Loading State: Displays skeleton review cards during page navigation or filter selection.
Empty / Error State: Displays empty graphic with 'No reviews found for this rating tier' when no feedback matches active filter.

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
| message | Human-readable confirmation message. |
| averageRating | Overall average rating score across all gym reviews. |
| totalReviews | Total count of all submitted gym reviews. |
| starDistribution | Breakdown array of rating statistics (star, count, percentage). |
| reviews | Array of review records (id, user, avatarUrl, rating, comment, reply, date, tier). |
| page | Current retrieved page index. |
| limit | Items per page limit. |
| total | Total matching reviews count for the current filter. |
| totalPages | Calculated total number of available pages. |
