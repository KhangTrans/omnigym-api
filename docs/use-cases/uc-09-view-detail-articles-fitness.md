**ID and Name:**  
UC-09 View Detail Articles & Fitness

**Created By:**  
MinhLKB

**Date Created:**  
2026-10-27

**Primary Actor:**  
Guest, Customer

**Secondary Actors:**  
None

**Description:**  
Allows guests and registered customers to view the full content of a selected fitness article. The system loads formatted instructional text, exercise demonstration imagery, technical guidance, and author credentials.

**Trigger:**  
The user clicks on an article card or navigates to an article URL.

**Preconditions:**  
1. The user is browsing the article list or following a direct article link.
2. The target article exists in the database and is in a published status.

**Postconditions:**  
1. The system renders the complete article page and increments the article's total view count.

**Normal Flow:**  
1. **User** selects an article title or thumbnail from the catalog.
2. **System** receives the article identifier or URL slug.
3. **System** retrieves the full article record, author information, and media attachments from the database.
4. **System** verifies that the article status is published.
5. **System** increments the article's cumulative view counter by one.
6. **System** renders the complete article view including category banner, publication date, author bio, structured headings, body paragraphs, and illustrative images.
7. **User** reads the detailed fitness guidance.

**Alternative Flows:**  
- **AF-1. Navigate to Related Articles (Step 7):**  
User clicks on a related article card displayed at the bottom of the page. System transitions directly to the selected related article's detail view.
- **AF-2. Return to Article Roster (Step 7):**  
User clicks the back navigation link. System returns the user to the article catalog page.

**Exceptions:**  
- **EX-01. Article Not Found or Unpublished (Step 3):**  
The requested article slug does not exist or the article is currently in draft/archived status. System displays a 404 page not found message with a button to return to the knowledge catalog.

**Priority:**  
Medium

**Frequency of Use:**  
High (Daily)

**Business Rules:**

**Other Information:**  
- Security: Publicly accessible content; draft or soft-deleted articles remain hidden from public users.
- Authorization: Open to all users without authentication.
- Data Integrity: View counter increments are handled safely without locking read access.
- Notification: None.

**Assumptions:**  
1. All media resources referenced in articles are hosted on secure, high-speed storage.
