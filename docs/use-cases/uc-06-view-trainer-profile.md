**ID and Name:**  
UC-06 View Trainer Profile

**Created By:**  
MinhLKB

**Date Created:**  
2026-09-21

**Primary Actor:**  
Guest, Customer

**Secondary Actors:**  
None

**Description:**  
Allows guests and customers to view the comprehensive profile page of a specific personal trainer. The system displays detailed professional background, biography, verified certifications, customer reviews, and available personal training packages offered by the trainer. This helps users make an informed decision when selecting a trainer for their fitness journey.

**Trigger:**  
User selects a specific personal trainer from the trainer list to view detailed profile information.

**Preconditions:**  
1. The gym management system is operational and accessible.
2. The selected personal trainer profile exists and is published in the system.

**Postconditions:**  
1. The system displays the detailed public profile of the selected personal trainer.

**Normal Flow:**  
1. User selects a specific personal trainer from the trainer list.
2. System retrieves the full profile details including biography, work experience, verified professional certificates, client reviews, and assigned personal training packages.
3. System displays the trainer's comprehensive profile page showing all retrieved credentials and packages.
4. User reviews the trainer's biography, credentials, past client ratings, and service packages.

**Alternative Flows:**  
N/A

**Exceptions:**  
- EX-01. Trainer Profile Not Found (Step 2): The requested trainer profile does not exist or has been deactivated. System terminates the request and displays a notification indicating that the trainer profile is unavailable.
- EX-02. System Error (Step 2): The system encounters a database connection error or server timeout while retrieving profile data. System displays an error message prompting the user to try again later.

**Priority:**  
High

**Frequency of Use:**  
High (Daily)

**Business Rules:**
- **BR-011 (Trainer Profile Badges & Stats):** Hồ sơ PT bắt buộc hiển thị huy hiệu xác thực bằng cấp, điểm đánh giá trung bình và tổng số buổi dạy thực tế đã hoàn thành (Trainer profile must display verified badges for verified degrees, average review score, and total completed sessions).
- **BR-012 (Data Privacy & Contact Masking):** Số điện thoại cá nhân và địa chỉ riêng của Huấn luyện viên phải được che giấu khỏi chế độ xem của khách/hội viên, chỉ hiển thị kênh nhắn tin nội bộ (Phone numbers and private personal contact information of Trainers are masked from public/guest view).

**Other Information:**  
- Security: Displays only publicly authorized trainer credentials and customer feedback, withholding private contact details.
- Authorization: Open to both unauthenticated guests and authenticated customers without permission restrictions.
- Data Integrity: Only certificates verified and approved by the Manager are rendered in the profile.
- Notification: None.

**Assumptions:**  
1. Trainer certificates must be approved by the Manager before appearing on the public profile.
2. Training packages displayed are active packages currently configured for the trainer at the gym.
