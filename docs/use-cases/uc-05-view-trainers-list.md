**ID and Name:**  
UC-05 View Trainers List

**Created By:**  
MinhLKB

**Date Created:**  
2026-09-21

**Primary Actor:**  
Guest, Customer

**Secondary Actors:**  
None

**Description:**  
Allows guests and customers to view the list of personal trainers available at the gym. The system displays trainer profiles including avatars, professional specialties, and average rating scores to assist users in identifying suitable trainers. This enables prospective and current members to evaluate trainer capabilities before deciding to engage personal training services.

**Trigger:**  
The user navigates to the personal trainers section on the gym website or application.

**Preconditions:**  
1. The gym management system is operational and accessible.
2. Personal trainer profiles are registered and maintained in the system.

**Postconditions:**  
1. The system displays the list of personal trainers along with their public profile information.

**Normal Flow:**  
1. User navigates to the personal trainer list page.
2. System retrieves the list of active personal trainers along with their avatar, full name, professional specialties, and average rating score.
3. System displays the personal trainer list presenting each trainer's avatar, full name, professional specialties, and average rating score.
4. User reviews the information of the available personal trainers.

**Alternative Flows:**  
N/A

**Exceptions:**  
- EX-01. No Trainers Available (Step 2): The system finds no active personal trainers in the database. System displays an empty state notification indicating that no personal trainers are currently available.
- EX-02. System Error (Step 2): The system fails to retrieve trainer records due to a database connection failure or server error. System displays an error message informing the user to try again later.

**Priority:**  
High

**Frequency of Use:**  
High (Daily)

**Business Rules:**  
BR-009, BR-010

- **BR-009 (Trainer Directory Visibility):** Chỉ những Huấn luyện viên có trạng thái hoạt động (Active) và có chứng chỉ được phê duyệt mới được hiển thị trên danh mục tìm kiếm công khai (Only Trainers with active status and approved certifications are visible in public directory searches).
- **BR-010 (Trainer Search & Filter):** Bộ lọc tìm kiếm huấn luyện viên phải hỗ trợ sắp xếp theo điểm đánh giá, mức giá theo giờ, chuyên môn và khung giờ khả dụng (Trainer search filter results must support sorting by rating, hourly rate, specialty, and availability).

**Other Information:**  
- Security: Publicly accessible feature that does not disclose sensitive personal information such as trainer contact details or identity numbers.
- Authorization: No authentication is required; both unauthenticated guests and authenticated customers have access to view the trainer list.
- Data Integrity: Only personal trainers with an active status and verified profile are retrieved for public display.
- Notification: None.

**Assumptions:**  
1. The gym operates as a single facility with a single pool of personal trainers.
2. Only personal trainers whose profiles have been approved and activated are displayed to users.
3. Average rating scores are calculated based on verified reviews submitted by customers.
