**ID and Name:**  
UC-11 Register To Become a Trainer

**Created By:**  
KhangTN

**Date Created:**  
2026-09-21

**Primary Actor:**  
Guest

**Secondary Actors:**  
Manager

**Description:**  
Allows a prospective fitness professional visiting as a guest to submit an application to become a personal trainer at the gym. The user provides personal information, contact details, account credentials, professional background, identity verification documents (Citizen ID / CCCD number, front-side card photo, back-side card photo, and portrait face photograph), and uploads supporting certifications and qualifications. The system records the application and notifies the Manager to conduct evaluation and credential verification.

**Trigger:**  
Guest navigates to the trainer recruitment section and chooses to apply to become a trainer.

**Preconditions:**  
1. Guest has network access to the public portal of the Gym Management System.
2. Guest is not required to have an active authenticated session.

**Postconditions:**  
1. The trainer application details, identity documents (CCCD front/back and face photo), and uploaded certificate files are recorded in the system.
2. The application is registered with a pending status awaiting verification.
3. A notification regarding the new trainer application is dispatched to the Manager.
4. An automated confirmation email is dispatched to the applicant's email address acknowledging successful submission and notifying them that the application is pending review.
5. Guest receives a confirmation message indicating successful submission.

**Normal Flow:**  
1. Guest navigates to the trainer application page.
2. System displays the trainer application form requesting personal details, account credentials, identity verification documents (CCCD number, front and back photos, face portrait photo), professional background, and certificate uploads.
3. Guest enters required personal information, contact details, fitness background, and identity details (CCCD number, CCCD front image, CCCD back image, applicant face portrait).
4. Guest uploads relevant professional certificate documents and qualifications.
5. Guest submits the completed application.
6. System validates the submitted information and uploaded document files.
7. System stores the application information and attached certificate files.
8. System assigns a pending review status to the application.
9. System sends a notification to the Manager regarding the new application for evaluation.
10. System sends an automated confirmation email to the applicant's email address confirming receipt and review status.
11. System displays a confirmation message acknowledging successful application submission.

**Alternative Flows:**  
- AF-1. Upload Multiple Certificates (Step 4): Guest chooses to attach multiple credentials and certificates. System accepts each valid file, displays the list of attached documents, and allows the Guest to add or remove files before final submission.

**Exceptions:**  
- EX-01. Missing or Invalid Required Fields (Step 6): Required personal details or contact information are missing or incorrectly formatted. System halts the submission, highlights the invalid fields, and prompts the Guest to correct the inputs.
- EX-02. Invalid File Format or Exceeded File Size (Step 6): Uploaded certificate files exceed the maximum allowed size or do not match supported document formats. System rejects the invalid files, displays an appropriate error message specifying allowed formats and size limits, and prompts the Guest to upload valid files.
- EX-03. Duplicate Application Submission (Step 6): An active application or an existing profile already exists with the provided email or identity information. System terminates the submission process and notifies the Guest of the duplicate submission.

**Priority:**  
Medium

**Frequency of Use:**  
Occasional (Low)

**Business Rules:**  
- **BR-013 (Trainer Onboarding):** Ứng viên PT bắt buộc phải tải lên ít nhất một chứng chỉ thể hình hợp lệ do các tổ chức uy tín cấp (NASM, ACE, FISAF hoặc tương đương) / Trainer applicant must upload at least one valid accredited fitness certificate.
- **BR-014 (Certificate Verification):** Chứng chỉ tải lên luôn ở trạng thái 'Chờ duyệt' (Pending), chỉ có hiệu lực khi Quản lý phòng gym trực tiếp kiểm tra và bấm phê duyệt / Uploaded certificates remain in 'Pending' status until approved by Gym Manager.
- **BR-100 (Application Confirmation Notification):** Ngay sau khi lưu đơn thành công, hệ thống phải tự động gửi email xác nhận đến địa chỉ email của ứng viên với nội dung thông báo hồ sơ đã được tiếp nhận và đang chờ Quản trị viên/Quản lý xét duyệt kèm thời gian phản hồi dự kiến / Immediately upon successful application creation, the system must automatically dispatch a confirmation email to the applicant's email address indicating that the application has been received and is pending review by Gym Management.

**Other Information:**  
- Security: Uploaded certificate files must be inspected for malicious content before permanent storage.
- Authorization: Only an authorized Manager can verify Trainer certificates.
- Data Integrity: The system must enforce uniqueness on primary contact identifiers to avoid duplicate candidate profiles.
- Notification: An alert must be generated to the Manager, and an automated confirmation email must be sent to the applicant upon successful submission.

**Assumptions:**  
1. Manager is responsible for screening applications and verifying trainer certificates.
2. Supported document file formats and size constraints are determined by gym system policies.
3. Guest provides accurate and verifiable professional information during submission.
