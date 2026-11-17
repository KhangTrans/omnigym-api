ID and Name:
UC-10 View Gym Reviews List
Created By:
Trần Nhật Khang
Date Created:
2026-10-15
Primary Actor:
Guest, Customer
Secondary Actors:
None
Description:
Allows Guests and Customers to view the public catalog of member reviews and ratings for the gym facility. The system calculates aggregate rating scores, compiles the star distribution breakdown, supports filtering by star level, and presents chronological member evaluations with reviewer information and official staff replies.
Trigger:
Actor clicks the "Reviews" tab on the gym information screen (/gym-info).
Preconditions:
1. The gym information page is accessible over the network.
2. Gym review records exist in the system database.
Postconditions:
1. Overall average rating score, total review count, and star distribution breakdown are rendered on the screen.
2. Chronological list of verified member gym reviews matching selected criteria is displayed to the Actor.
Normal Flow:
1. Actor navigates to the gym information screen (/gym-info).
2. Actor clicks the "Reviews" tab on the gym information navigation bar.
3. System queries the database to retrieve review records, aggregate rating metrics, and star distribution counts.(AF-01)
4. System computes the average rating score, calculates percentage shares for each star rating (1 to 5 stars), and tallies the total reviews.
5. System renders the rating summary overview card, interactive rating filter chips ("All", "5 Stars" to "1 Star"), and paginated review cards with customer name, avatar, star rating, feedback comment, submission date, and staff replies.
6. Actor clicks on pagination controls (e.g., "Next Page" button) to browse additional reviews.
7. System loads and renders the corresponding page of member reviews.
Alternative Flows:
- AF-01. Filter Reviews by Star Rating:
Actor clicks on a specific star rating filter chip (e.g., "5 Stars"). System filters the review list to show only reviews matching the selected rating tier while preserving the overall rating summary metrics.
Exceptions:
- EX-01. Data Retrieval Failure (Step 3):
An internal server or database error occurs while loading review records. System displays an error notification with a retry button.
Priority:
Medium
Frequency of Use:
High (Public catalog browsing)
Business Rules:
BR-001, BR-087
Other Information:
- Public Access: The endpoint is publicly accessible without requiring authentication or authorization headers.
- Data Presentation: Dynamically calculated star distribution percentages and chronological sorting.
Assumptions:
1. Actor accesses the system via a standard web browser.
2. The gym operates as a single standalone facility without branch divisions.
