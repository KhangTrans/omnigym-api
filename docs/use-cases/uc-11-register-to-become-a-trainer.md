ID and Name:
UC-11 Register To Become a Trainer
Created By:
Trần Nhật Khang
Date Created:
2026-09-21
Primary Actor:
Guest
Secondary Actors:
Manager
Description:
Allows a prospective fitness professional visiting as a guest to submit an application to become a personal trainer at the gym. The user provides personal information, contact details, account credentials, professional background, identity verification documents (Citizen ID / CCCD number, front-side card photo, back-side card photo, and portrait face photograph), and uploads supporting accredited fitness certifications. The system validates the submission, stores identity media, creates the applicant account in pending status, and dispatches an automated receipt confirmation email to the applicant.
Trigger:
Guest clicks the "Submit Application" button on the trainer recruitment application screen (/trainer-registration).
Preconditions:
1. Guest has network access to the public recruitment portal of OmniGym.
2. Guest is not required to have an active authenticated session.
Postconditions:
1. Trainer application record, identity documents (CCCD front/back and face photo), and uploaded certificate files are saved in the system.
2. Application account is registered with "PENDING" review status.
3. An automated confirmation email is dispatched to the applicant's email address acknowledging successful submission.
4. Guest receives a confirmation screen indicating successful application submission.
Normal Flow:
1. Guest navigates to the trainer recruitment application screen (/trainer-registration).
2. System displays the multi-section application form requesting personal details, contact info, login credentials, identity verification documents (CCCD number, front and back photos, face portrait photo), specializations, biography, and certificate uploads.
3. Guest enters required personal information, contact details, account password, and professional background.
4. Guest enters their Citizen ID (CCCD) number and uploads front card image, back card image, and face portrait photograph.
5. Guest attaches at least one accredited fitness qualification certificate (file, certificate name, issuing organization, issue date).(AF-01)
6. Guest clicks the "Submit Application" button.
7. System validates submitted fields, verifies email and phone uniqueness, confirms file formats and size constraints, and verifies that at least one valid certificate is attached.
8. System creates the applicant account with "PENDING" review status, persists identity verification media, stores attached certificates in "PENDING" status, sends an automated receipt confirmation email to the applicant, and displays the application submitted success screen.
Alternative Flows:
- AF-01. Attach Multiple Supplementary Certificates:
Guest attaches multiple professional fitness credentials before submitting. System validates each document file, displays the attached certificates list, and allows removing or adding files before final submission.
Exceptions:
- EX-01. Missing Mandatory Information (Step 7):
One or more required fields or identity images are missing. System highlights the incomplete fields and prompts the Guest to provide them.
- EX-02. Duplicate Contact Information (Step 7):
The entered email address or phone number is already registered in the system. System terminates registration and displays an account already exists error message.
- EX-03. No Professional Certificate Attached (Step 7):
The applicant attempts to submit the form without uploading at least one fitness qualification certificate. System halts submission and displays an error message stating an accredited certificate is mandatory.
- EX-04. File Format or Size Limit Exceeded (Step 7):
Uploaded identity photos or certificate files exceed maximum size limits or use unsupported extensions. System rejects the invalid files and prompts for compliant documents.
Priority:
Medium
Frequency of Use:
Low (As needed)
Business Rules:
BR-002, BR-013, BR-014, BR-100
Other Information:
- Security: Uploaded identity photos and certificate files undergo MIME validation and are stored securely.
- Notification: System automatically dispatches an application receipt email to the applicant.
- Data Integrity: Strict uniqueness is enforced on primary contact identifiers (email, phone).
Assumptions:
1. Guest provides accurate and verifiable professional information during submission.
2. The gym operates as a single standalone facility without branch divisions.
