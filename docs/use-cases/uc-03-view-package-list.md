**ID and Name:**  
UC-03 View Package List

**Created By:**  
MinhLKB

**Date Created:**  
2026-09-21

**Primary Actor:**  
Guest, Customer

**Secondary Actors:**  
None

**Description:**  
Allows guests and customers to browse all active membership packages offered by the gym. The system displays a catalog of available packages with summary details regarding duration, listed pricing, and ongoing promotional discounts. This provides users with transparent pricing options to consider prior to purchasing a membership.

**Trigger:**  
User accesses the membership packages section on the gym website or application.

**Preconditions:**  
1. The gym management system is operational and accessible.
2. Membership packages are created and set to active status by the gym administration.

**Postconditions:**  
1. The system displays the catalog of all active gym membership packages.

**Normal Flow:**  
1. User navigates to the membership package list page.
2. System retrieves all active membership packages with package name, duration in months or years, listed price, and applicable active promotions.
3. System displays the list of membership packages showing names, durations, prices, and promotional offers.
4. User browses and compares the available membership package options.

**Alternative Flows:**  
N/A

**Exceptions:**  
- EX-01. No Packages Available (Step 2): No active membership packages are found in the system. System displays an informational notice stating that no membership packages are currently on offer.
- EX-02. System Error (Step 2): The system fails to load package information due to a server or network failure. System displays an error notification requesting the user to reload the page.

**Priority:**  
High

**Frequency of Use:**  
High (Daily)

**Business Rules:**  
BR-001, BR-085

- **BR-001 (General Access):** Khách vãng lai có quyền xem công khai thông tin phòng gym, giờ mở cửa, tiện ích, danh mục gói tập và thông tin liên hệ mà không cần đăng nhập (System must allow public read-only access to gym facility information, packages, amenities, and contact details without authentication).
- **BR-085 (Pricing Standards & Minimum Floor):** Bảng giá gói tập niêm yết công khai phải tuân thủ chuẩn mực giá sàn và quy định của phòng gym (Package pricing displayed to the public must comply with system minimum price floors and gym pricing standards).

**Other Information:**  
- Security: Publicly accessible pricing catalog requiring no data encryption beyond standard HTTPS transport.
- Authorization: Available to both unauthenticated guests and registered customers.
- Data Integrity: Packages flagged as inactive or expired are excluded from public catalog retrieval.
- Notification: None.

**Assumptions:**  
1. The gym maintains a single unified catalog of membership packages.
2. Promotions displayed are automatically calculated against the listed base price.
