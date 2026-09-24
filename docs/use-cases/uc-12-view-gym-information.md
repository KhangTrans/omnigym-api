**ID and Name:**  
UC-12 View Gym Information

**Created By:**  
KhangTD

**Date Created:**  
2026-09-21

**Primary Actor:**  
Guest, Customer

**Secondary Actors:**  
None

**Description:**  
Displays official general information regarding the gym facility, including street address, operational schedule, contact channels, available amenities, and facility photo gallery.

**Trigger:**  
User accesses the gym information or contact section on the public portal.

**Preconditions:**  
1. Gym information is published in the system.

**Postconditions:**  
1. Facility details, opening hours, and contact information are displayed.

**Normal Flow:**  
1. User navigates to the gym information view.
2. System queries the persistent configuration for the gym facility profile.
3. System retrieves gym name, address, operating hours, hotline, support email, and facility descriptions.
4. System displays the compiled facility profile and amenities overview.
5. User reviews the location, operating schedule, and facility details.

**Alternative Flows:**  
N/A

**Exceptions:**  
- EX-01. Gym Information Unconfigured (Step 2): Facility profile has not been populated by Administrator. System displays default maintenance information.

**Priority:**  
Low

**Frequency of Use:**  
High (Daily)

**Business Rules:**  
BR-001

**Other Information:**  
- Authorization: Public read-only access is permitted without authentication.

**Assumptions:**  
1. System represents a single, independent gym venue.
