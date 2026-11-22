# 3.52.4 Function: View Trainer Reviews List

## 3.52.4.1 Function Description
Interface: Web Management Portal - Trainer Reviews Console (/admin/blog-reviews) (UC-52.4)

## 3.52.4.2 Screen Layout

Figure 3.52.4.1: Staff Trainer Reviews & Performance Oversight Console

Tab Navigation Bar: Multi-tab navigation control ('Pending Articles', 'Gym Reviews', 'Trainer Reviews') with real-time numeric badges.
Trainer Performance Cards Grid: Horizontally scrollable row of summary cards displaying trainer avatars, coach names, 12-month quality ratings (e.g., '★ 4.9'), and total reviews counter (clicking any card filters reviews table by that trainer).
Search & Filter Controls: Keyword search box (trainer name, student name, or feedback text), trainer dropdown, star rating dropdown, and reply status dropdown ('All', 'Pending Reply', 'Replied').
Trainer Reviews Data Table: Data table with columns for Trainer Profile (avatar, name, rating), Student Profile (name, member code), Rating Score, Feedback Content (with package badge and reply preview), Submission Date, Status Badge, and Action ('Details' button).
Pagination Bar: Standard pagination footer with page buttons and rows per page selector.
Loading State: Displays skeleton rows during data loading and refresh operations.
Empty / Error State: Displays empty state placeholder when no records match filter criteria, or error banner with retry action on API error.

## 3.52.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| page | Page number for pagination (Optional, positive integer, default 1). |
| limit | Number of records per page (Optional, integer 1 to 50, default 10). |
| trainerId | UUID filter to retrieve reviews for a specific trainer (Optional, UUID format). |
| rating | Star rating filter (Optional, integer 1 to 5). |
| replyStatus | Filter by reply status (Optional, enum: 'ALL', 'UNREPLIED', 'REPLIED', default 'ALL'). |
| search | Keyword search string matching student name, code, trainer name, or review comment (Optional, string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| totalReviews | Total lifetime reviews across all personal trainers. |
| averageSystemRating | Global average quality rating score across all trainers. |
| totalTrainers | Total number of trainers registered in the system. |
| unrepliedCount | Total count of trainer reviews awaiting response. |
| trainersSummary | Array of per-trainer summary objects (trainerId, trainerName, ratingAvg, totalReviews, unrepliedCount). |
| reviews | Array of review records (id, trainer, client, packageName, rating, comment, replyComment, hasReply, status, createdAt, formattedDate). |
| page | Current page index. |
| limit | Number of items per page. |
| total | Total count of matching reviews. |
| totalPages | Total number of available pages. |
