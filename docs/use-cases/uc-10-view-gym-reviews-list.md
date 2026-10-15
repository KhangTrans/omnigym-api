ID and Name: UC-10 View Gym Reviews List

Created By:

Date Created: 2026-10-15

Primary Actor: Guest, Customer

Secondary Actors: None

Description: Allows Guests and Customers to inspect the public catalog of member reviews and qualitative ratings for the gym facility. The system calculates aggregate rating scores, compiles the star distribution breakdown, supports filtering by star level, and presents chronological member evaluations.

Trigger: Actor accesses the gym information page and navigates to the reviews section.

Preconditions:

1. The gym information page is accessible over the network.
2. The gym entity exists in the system database.

Postconditions:

1. The overall average rating score, total review count, and star distribution metrics are retrieved and displayed.
2. The chronological list of verified public gym reviews matching the filter criteria is presented to the Actor.

Normal Flow:

1. Actor accesses the gym information page and selects the reviews tab.
2. System receives the request to retrieve gym reviews with default pagination parameters.
3. System queries `gym_reviews` to retrieve the total count and ratings of all records.
4. System computes the aggregate rating average and calculates the distribution percentage for each star level from 1 to 5.
5. System queries `gym_reviews` joining with `customers` and `accounts` to retrieve the latest review records.
6. System formats the review cards including member name, avatar, rating score, qualitative comment, staff response, and submission date.
7. System displays the review summary metrics and chronological review cards to the Actor.

Alternative Flows:

AF-1. Filter Reviews by Star Rating (Step 2): Actor selects a specific star rating filter (1 to 5 stars). System appends the rating criteria to the database query, retrieves matching records, and updates the displayed review cards while preserving overall summary statistics.

Exceptions:

EX-01. Database Connection Failure (Step 3): The database service is unreachable or encounters an execution error. System returns status `500 Internal Server Error` and displays a connection failure message on the interface.

Priority: Medium

Frequency of Use: Continuous (Very High)

Business Rules:

Other Information:

- Security: The review listing endpoint `GET /api/gym-info/reviews` is public and accessible without authentication headers.
- Data Integrity: Reviews are dynamically fetched from `gym_reviews` and linked with member profiles via `cus_id`.

Assumptions:

1. Actor uses a standard web browser capable of rendering HTML5, CSS3, and JavaScript.
2. The gym operates as a single standalone facility without branch partitioning.
