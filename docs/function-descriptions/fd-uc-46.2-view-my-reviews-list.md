# 3.46.2 Function: View My Reviews List

## 3.46.2.1 Function Description
Interface: Web Trainer Portal - My Reviews Dashboard (/trainer/reviews) (UC-46.2)

## 3.46.2.2 Screen Layout

Figure 3.46.2.1: Trainer My Reviews Dashboard & Performance Metric Overview

Quality Rating & Lifetime Statistics Panel:
- Overall 12-Month Quality Score with prominent star rating badge (e.g., '★ 4.9').
- Total lifetime reviews counter and unreplied reviews badge.
- Star distribution breakdown (horizontal progress bars for 5★ down to 1★ with percentages and counts).
Search & Filter Toolbar: Keyword search input (by student name, code, or comment text), rating filter dropdown ('All Ratings', '5 Stars', etc.), and reply status filter ('All', 'Pending Reply', 'Replied').
Reviews Data Table: Columns displaying Client Profile (avatar, full name, customer code), Star Rating, Feedback Comment (with package tag and reply preview), Submission Date, Status Badge ('Replied' / 'Pending Reply'), and Action ('Details' / 'Reply' button).
Pagination Bar: Standard pagination controls (current page, total records, and page navigation buttons).
Loading State: Displays skeleton table rows during asynchronous data fetching.
Empty / Error State: Displays centered empty graphic when no reviews match search filters, or error toast on network failure.

## 3.46.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| page | Current page number (Optional, positive integer, default 1). |
| limit | Number of records per page (Optional, integer 1 to 50, default 10). |
| rating | Star rating filter (Optional, integer 1 to 5). |
| replyStatus | Filter by reply status (Optional, enum: 'ALL', 'UNREPLIED', 'REPLIED', default 'ALL'). |
| search | Keyword search string matching customer name, code, or comment text (Optional, string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| ratingAvg | Rolling 12-month average rating score. |
| totalReviews | Lifetime total number of reviews received. |
| twelveMonthsReviewCount | Number of reviews received within the past 12 months. |
| unrepliedCount | Number of reviews awaiting trainer response. |
| starDistribution | Array of star count breakdown objects (star, count, percentage). |
| reviews | Array of review records (id, clientName, clientAvatar, clientCode, rating, comment, replyComment, hasReply, packageName, createdAt, formattedDate). |
| page | Current page index. |
| limit | Number of items per page. |
| total | Total count of matching reviews. |
| totalPages | Total number of available pages. |
