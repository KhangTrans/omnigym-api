# 3.52.1 Function: View Gym Reviews List

## 3.52.1.1 Function Description
Interface: Web Management Portal - Gym Reviews Management Console (/admin/blog-reviews) (UC-52.1)

## 3.52.1.2 Screen Layout

Figure 52.1.1: Staff Gym Reviews & Moderation Console

Tab Navigation Bar: Multi-tab navigation control ('Articles & News', 'Gym Reviews', 'Trainer Reviews') with real-time numeric badges.
KPI Summary Cards Row: Four summary metric tiles showing Total Reviews, Average Facility Score (e.g., '★ 4.9'), Unreplied Reviews count (amber highlight), and Total Responded.
Search & Filter Toolbar: Search input box (by customer name, code, or comment text), star rating dropdown ('All Ratings', '5 Stars', etc.), and date range pickers (Start Date, End Date).
Reviews Data Table: Columns displaying Customer Profile (avatar, full name, customer code, phone), Star Rating badge, Comment Preview (with tooltip on hover), Submission Date, Response Status Badge ('Replied' in emerald, 'Pending Reply' in amber), and Action ('Details' button).
Pagination Bar: Standard pagination footer with page buttons and rows per page selector.
Loading State: Displays skeleton table rows during asynchronous data fetching and filter re-evaluations.
Empty / Error State: Displays empty graphic when no reviews match active filter criteria, or error banner with retry option on API error.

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
| message | Human-readable confirmation message. |
| totalReviews | Total count of all recorded gym reviews. |
| averageRating | Overall average rating score across the facility. |
| unrepliedCount | Number of reviews currently awaiting staff response. |
| reviews | Array of review records (id, memberName, customerCode, memberPhone, memberEmail, memberAvatar, rating, comment, replyText, status, createdAt, formattedDate). |
| page | Current page index. |
| limit | Items per page limit. |
| total | Total count of reviews matching active filters. |
| totalPages | Calculated total available pages. |
