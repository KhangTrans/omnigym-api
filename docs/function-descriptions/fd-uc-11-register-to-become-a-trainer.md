# 3.11 Function: Register To Become a Trainer

## 3.11.1 Function Description
Interface: Public Web Portal - Trainer Application Form (/trainer-registration) (UC-11)

## 3.11.2 Screen Layout

Figure 3.11.1: Trainer Application & Onboarding Registration Screen

Hero Header Banner: Welcoming banner outlining career perks, professional gym culture, and application timeline.
Personal & Account Credentials Section:
- Full Legal Name, Email Address, Contact Phone, and Account Password inputs (with visibility toggle).
- Clear front-facing portrait photograph upload box ('Avatar'). The form requires a separately uploaded photo before submission; eKYC does not fill or overwrite it.
Citizen Identification (CCCD) Section:
- 12-digit National Citizen Identification Number input.
- Dual upload dropzones for front and back sides of the citizen ID card.
Professional Background & Philosophy Section:
- Primary Training Specialization text input.
- Years of Practical Coaching Experience numeric input.
- Biography / Personal Coaching Philosophy multiline textarea.
Accredited Certificates Section:
- Multi-file credential upload container supporting JPG, PNG, WEBP, and PDF.
- For each certificate added: Certificate Title, Issuing Organization, Issue Date picker, Expiry Date picker, and 'Remove' button.
- '+ Add Another Certificate' button (minimum 1 accredited certificate required).
Action Buttons: Primary 'Submit Application' button (emerald background) triggering application submission.
Loading State: Displays spinner animation and disabled state on 'Submit Application' button during file uploads and registration.
Empty / Error State: Displays a toast if email/phone already exists, the password is too short, or no certificates are attached.

## 3.11.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| fullName | Full legal name of the Trainer applicant (Required, string up to 100 characters). |
| email | Contact email address used as primary login identifier (Required, valid RFC email format). |
| phone | Personal contact phone number (Required, valid Vietnamese mobile phone format). |
| password | Account authentication password (Required, minimum 6 characters). |
| avatarUrl | Secure cloud storage HTTPS URL or Base64 Data URI of portrait photograph (Optional). |
| identityNumber | 12-digit national citizen identification number (Required, string). |
| identityCardFront | Cloud storage URL or Base64 Data URI of front ID card photo (Required). |
| identityCardBack | Cloud storage URL or Base64 Data URI of back ID card photo (Required). |
| specialization | Primary training specialization fields (Required, string up to 100 characters). |
| experienceYears | Practical personal training experience in years (Required, non-negative integer). |
| bio | Narrative coaching background, philosophy, and achievements (Optional, string). |
| certificateName | Title of the attached fitness credential (Required, string). |
| issuingOrg | Accredited organization issuing the credential (Required, string). |
| certificateUrl | Secure cloud storage HTTPS URL of the certificate document (Required). |
| issueDate | Official credential issuance date in YYYY-MM-DD format (Required). |
| expiryDate | Credential expiration date in YYYY-MM-DD format (Optional). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (201 Created). |
| message | Human-readable confirmation message. |
| trainerId | Unique UUID of the newly provisioned Trainer account. |
| fullName | Full name of the applicant. |
| email | Registered applicant email address. |
| phone | Registered applicant phone number. |
| approvalStatus | Initial application review status ('PENDING'). |
| certificatesCount | Total count of certificates successfully received with the application. |
