# 3.52.1 Function: View Gym Reviews List (UC-52.1)

## 3.52.1.1 Function Description
- **Interface:** Web Management Portal - Gym Reviews Management Console (`/admin/reviews`) (UC-52.1)

---

## 3.52.1.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.52.1.1: Staff Review Moderation & Gym Reviews Management Table*

- **Review Moderation Header:** Section title 'Review Moderation' with book open icon, descriptive subtitle, and manual 'Refresh' button.
- **Moderation Tab Selector:** Toggle controls between 'Gym Reviews (X)' and 'Trainer Reviews (X)' with live count badges.
- **Search & Filter Toolbar:**
  - Search Input: Text input with placeholder 'Search member name, feedback...' and clear button.
  - Rating Filter Pill Group: Rating buttons ('All', '5★', '4★', '3★', '2★', '1★') allowing immediate rating-level filtering.
- **Gym Reviews Data Table:** Responsive table presenting the following columns:
  - MEMBER: Reviewer initial avatar, member full name, and customer code badge.
  - REVIEW DATE: Formatted submission or update date (DD/MM/YYYY) with calendar icon.
  - RATING: 5-star rating graphic alongside numerical score (e.g., '(5/5)').
  - FEEDBACK (FACILITIES / CLEANLINESS): Qualitative member feedback text and indented green official staff response preview.
  - STATUS: Review reply status pill ('REPLIED' in emerald or 'PENDING REPLY' in amber).
  - ACTIONS: Action buttons including 'Details' (opens full review modal) and contextual response control ('Reply' for pending reviews or 'Edit Reply' for existing responses).
- **Loading State:** Skeleton table rows during asynchronous data fetching.
- **Empty / Error State:** Empty state message when no reviews match active search or rating criteria, accompanied by error toast on failure.

---

## 3.52.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| page | Page number for pagination (Optional query parameter, positive integer, default 1). |
| limit | Number of review records per page (Optional query parameter, integer 1 to 100, default 20). |
| rating | Star rating filter criterion (Optional query parameter, integer 1 to 5). |
| search | Free-text search keyword matching member name, code, or comment (Optional query parameter, string). |
| startDate | Filter reviews created from this date (Optional query parameter, format YYYY-MM-DD). |
| endDate | Filter reviews created up to this date (Optional query parameter, format YYYY-MM-DD). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Gym reviews retrieved successfully."). |
| summary | Aggregate statistics summary object. |
| totalReviews | Total count of all recorded gym reviews across the facility, field of `summary`. |
| averageRating | Overall average rating score across the facility, field of `summary`. |
| unrepliedCount | Number of reviews currently awaiting staff response, field of `summary`. |
| reviews | Array of gym review items. |
| id | Unique UUID of the review record, item field of `reviews`. |
| memberName | Full name of the reviewing member, item field of `reviews`. |
| customerCode | Membership code identifier of the customer, item field of `reviews`. |
| memberPhone | Contact phone number of the member, item field of `reviews`. |
| memberEmail | Contact email address of the member, item field of `reviews`. |
| memberAvatar | Profile avatar URL of the member (or null), item field of `reviews`. |
| targetType | Target entity type label ('Phòng gym'), item field of `reviews`. |
| targetName | Facility target name ('OmniGym Fitness Center'), item field of `reviews`. |
| rating | Numerical star rating score given by customer (1 to 5), item field of `reviews`. |
| comment | Qualitative feedback comment written by member, item field of `reviews`. |
| replyText | Official reply comment written by gym support staff (or null), item field of `reviews`. |
| status | Current response state ('Replied' or 'Pending Reply'), item field of `reviews`. |
| editCount | Number of times the review has been edited, item field of `reviews`. |
| isEdited | Boolean flag indicating whether the review has been edited, item field of `reviews`. |
| createdAt | ISO 8601 creation timestamp, item field of `reviews`. |
| updatedAt | ISO 8601 last modification timestamp (or null), item field of `reviews`. |
| formattedDate | Date string formatted for display (DD/MM/YYYY), item field of `reviews`. |
| pagination | Pagination metadata object. |
| page | Current page index, field of `pagination`. |
| limit | Items per page limit, field of `pagination`. |
| total | Total count of reviews matching active filters, field of `pagination`. |
| totalPages | Calculated total available pages, field of `pagination`. |
