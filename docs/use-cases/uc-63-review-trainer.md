**ID and Name:**  
UC-63 Review Trainer

**Created By:**  
CE180189 Trần Nhất Khang

**Date Created:**  
2026-11-04

**Primary Actor:**  
Customer

**Secondary Actors:**  
None

**Description:**  
Allows authenticated Customers to submit a 1 to 5 star rating and qualitative feedback evaluating a Personal Trainer's attitude, professional competence, and training effectiveness. The system performs automated eligibility verification (requiring at least 1 completed PT session with the trainer), screens comment content for profanity or offensive keywords, recalculates the trainer's rolling 12-month weighted rating average, and publishes the review on the trainer's public profile.

**Trigger:**  
Customer clicks "Write a Review" on the Personal Trainer's profile page.

**Preconditions:**  
1. Customer has logged into the OmniGym system with an active account (`accounts.status = 'ACTIVE'`).
2. The trainer profile exists and is approved (`approval_status = 'APPROVED'`).
3. Customer has completed at least one 1:1 training session (`workout_sessions.status = 'COMPLETED'`) with this trainer (BR-055).
4. Customer has not previously submitted a review for this trainer (each customer may submit 1 initial review; modifications are handled via UC-65).

**Postconditions:**  
1. A new review record is created in the database (`trainer_reviews`) containing the rating, comment, customer ID, and timestamp.
2. The trainer's overall rating score (`trainers.rating_avg`) is atomically recalculated based on a rolling 12-month window (BR-056) and persisted.
3. The newly published review appears in the member reviews section of the trainer's profile (BR-087).

**Normal Flow:**  
1. Customer views the trainer's profile page and clicks the "Write a Review" button.
2. System checks customer review eligibility and opens the Trainer Review dialog modal.
3. Customer selects a star rating (1 to 5 stars) and enters qualitative review comments (up to 500 characters).
4. Customer clicks the "Submit Review" button.
5. System validates the submitted review payload against data formatting rules.
6. System verifies customer eligibility: confirms the customer has at least 1 completed session with the trainer and has not reviewed this trainer previously.
7. System screens the comment content through an automated profanity filter (BR-054).
8. System persists the new review record into the `trainer_reviews` table.
9. System queries all reviews for this trainer created within the past 12 months, recalculates the rolling average rating rounded to 1 decimal place (BR-056), and updates `trainers.rating_avg`.
10. System returns a success response with the created review details and updated rating average.
11. System displays a success notification, closes the review dialog modal, and prepends the new review to the public reviews list.

**Alternative Flows:**  
N/A

**Exceptions:**  
- EX-01. Customer Not Eligible (Step 6): Customer has not completed any training sessions with this trainer. System returns a 403 Forbidden error with a message indicating that only members with completed sessions can review.
- EX-02. Duplicate Review (Step 6): Customer has already reviewed this trainer. System returns a 409 Conflict error with a message advising the customer to update their existing review instead.
- EX-03. Inappropriate Content Detected (Step 7): Review comment contains banned keywords, profanity, or hate speech. System rejects the submission with a 400 Bad Request error and displays a policy violation notification (BR-054).
- EX-04. Validation Error (Step 5): Rating is missing/out of range (not 1–5) or comment exceeds 500 characters. System rejects the submission with a 400 Bad Request error.

**Priority:**  
Medium

**Frequency of Use:**  
Medium (Post-workout / Ongoing)

**Business Rules:**
- **BR-054 (Review Moderation):** Đánh giá chứa từ ngữ thô tục, công kích hoặc quảng cáo rác sẽ tự động bị bot lọc chặn lại và đưa vào danh sách kiểm duyệt (Reviews containing profanity, hate speech, or competitor spam are automatically flagged and rejected by filter bot).
- **BR-055 (Review Eligibility):** Chỉ những hội viên đã check-in phòng gym tối thiểu 5 lần hoặc hoàn thành ít nhất 1 buổi PT mới được quyền viết đánh giá (Only Members with at least 1 completed PT session are eligible to submit reviews for that trainer).
- **BR-056 (Trainer Rating - Rolling 12-Month Average):** Điểm đánh giá sao của PT được tính bằng trung bình trọng số của tất cả các đánh giá thực tế từ học viên trong 12 tháng gần nhất (Trainer rating score is calculated as a rolling 12-month weighted average of all verified customer reviews).
- **BR-087 (Public Review Display):** Đánh giá của hội viên chỉ được hiển thị công khai trên website sau khi vượt qua bộ lọc từ khóa tự động (Reviews are published publicly only after automated profanity screening).
