**ID and Name:**  
UC-08 View List Articles & Fitness

**Created By:**  
MinhLKB

**Date Created:**  
2026-10-27

**Primary Actor:**  
Guest, Customer

**Secondary Actors:**  
None

**Description:**  
Allows unauthenticated guests and registered customers to browse and search the gym's published fitness and wellness articles. The system displays articles categorized by topic (nutrition, workout techniques, recovery, mindset) with cover thumbnails, titles, authors, and publication dates.

**Trigger:**  
The user navigates to the knowledge and blog section on the gym website.

**Preconditions:**  
1. The gym web portal is operational and accessible.
2. Published fitness articles exist in the system database.

**Postconditions:**  
1. The system renders the catalog of published articles filtered according to user criteria.

**Normal Flow:**  
1. **User** accesses the fitness knowledge catalog page.
2. **System** queries the database for all articles marked with a published status.
3. **System** organizes the retrieved articles by category (Nutrition, Workout, Recovery, Mindset) and orders them by publication date descending.
4. **System** displays the articles grid featuring cover images, category tags, titles, author names, estimated read time, and publish dates.
5. **User** browses through the articles list and reviews summary cards.

**Alternative Flows:**  
- **AF-1. Filter Articles by Category (Step 4):**  
User clicks a specific category filter pill (e.g., "Nutrition"). System filters the displayed articles to show only items matching the selected topic.
- **AF-2. Search Articles by Keyword (Step 4):**  
User enters search keywords in the search input field. System performs case-insensitive matching across article titles and summary descriptions and renders matching items.

**Exceptions:**  
- **EX-01. No Articles Available (Step 2):**  
The system finds no published articles in the database matching the criteria. System displays a friendly empty state message indicating that no articles are currently available.
- **EX-02. Database Retrieval Error (Step 2):**  
The system encounters a database connection error. System displays an error notice prompting the user to reload the page.

**Priority:**  
Medium

**Frequency of Use:**  
High (Daily)

**Business Rules:**

**Other Information:**  
- Security: Publicly viewable content; no sensitive member or financial data is exposed.
- Authorization: Public access without authentication; accessible to both unauthenticated guests and customers.
- Data Integrity: Only articles reviewed and approved for publication are exposed to public visitors.
- Notification: None.

**Assumptions:**  
1. Articles are written and managed by gym staff and approved by management.
2. Content is hosted on high-availability web storage.
