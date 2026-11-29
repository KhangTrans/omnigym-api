# 3.16.1 Function: Update Profile

## 3.16.1.1 Function Description
Interface: Web Customer Portal (/profile) & Web Management Portal (/admin/profile) (UC-16.1)

## 3.16.1.2 Screen Layout

Figure 3.16.1.1: Personal Profile Edit & Update Screen

Header & Avatar Management: Profile banner displaying current avatar preview, camera upload button supporting image selection (JPG, PNG, WEBP <= 5MB), and verified email pill.
Personal Information Form: Input fields for Full Name, Phone Number (with Vietnamese mobile format validation), Date of Birth (date picker), Gender (select dropdown), and Address.
Role-Specific Fields:
- Customer: Medical history, physical limitations, and workout preferences textarea ('Health Notes').
- Trainer: Primary coaching focus ('Specialization') and coaching background/philosophy textarea ('Bio').
- Staff/Manager: Read-only identification badges ('Staff Code', 'Manager Code') and duty contact telephone.
Action Buttons: Secondary 'Cancel' button to discard unsaved edits and primary 'Save Changes' button (emerald background) with loading spinner during submission.
Loading State: Displays spinner icon inside 'Save Changes' button and disables inputs during upload and database update.
Empty / Error State: Displays inline error alert or toast if phone number is duplicated, avatar file size exceeds 5MB, or required fields are missing.

## 3.16.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating active session (Required). |
| fullName | Full legal name of the user (Optional, string up to 100 characters). |
| phone | Contact phone number (Optional, valid Vietnamese mobile phone format). |
| dob | Date of birth in YYYY-MM-DD format (Optional, for Customer role). |
| gender | Gender identifier (Optional, enum: 'MALE' or 'FEMALE', for Customer role). |
| address | Residential or mailing address (Optional, string up to 255 characters). |
| avatarUrl | Base64 Data URI or pre-uploaded Cloudinary HTTPS URL of new avatar (Optional). |
| healthNotes | Medical history, injuries, and fitness considerations (Optional, for Customer role). |
| specialization | Coaching specialization areas (Optional, string up to 100 characters, for Trainer role). |
| bio | Narrative coaching biography and philosophy (Optional, string, for Trainer role). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique account UUID. |
| email | Registered account email address. |
| phone | Updated contact telephone number. |
| fullName | Updated full name of the user. |
| avatarUrl | Secure cloud storage HTTPS URL of updated avatar. |
| role | Primary account role identifier. |
| status | Operational account status ('ACTIVE'). |
| customerCode | Unique membership code identifier (for Customer). |
| staffCode | Unique employee code identifier (for Staff). |
| managerCode | Unique manager code identifier (for Manager). |
| gender | Updated gender specification (for Customer). |
| dob | Updated date of birth (for Customer). |
| address | Updated residential address. |
| healthNotes | Updated health considerations (for Customer). |
| specialization | Updated coaching specialization (for Trainer). |
| bio | Updated narrative biography (for Trainer). |
| updatedAt | ISO 8601 timestamp of profile modification. |

---

# 3.16.2 Function: View Profile

## 3.16.2.1 Function Description
Interface: Web Customer Portal (/profile) & Web Management Portal (/admin/profile) (UC-16.2)

## 3.16.2.2 Screen Layout

Figure 3.16.2.1: User Profile Details Overview Interface

Profile Header Banner: Profile summary showing circular user avatar (with fallback initials placeholder), full name, verified email badge, account status badge ('Active'), and primary address.
Personal Information Card: Read-only summary displaying Full Name, Email, Contact Phone, Date of Birth (formatted DD/MM/YYYY), Gender, and Address.
Role-Specific Context Panel:
- Customer: Health and medical considerations ('Health Notes'), membership code ('customerCode'), and enrolled packages summary.
- Staff/Manager: Official staff code ('staffCode'), manager code ('managerCode'), and assigned operational shift.
- Trainer: Coaching specialization, years of coaching experience, narrative biography, and rolling rating score.
Navigation Controls: Tab toggle to access related settings ('Security & Password', 'Notifications', 'Membership Packages') and 'Edit Profile' button.
Loading State: Displays animated skeleton placeholders across profile cards while fetching user details.
Empty / Error State: Displays error screen with relogin button if session token is expired or user record is not found.

## 3.16.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating active session (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique account UUID. |
| email | Registered account email address. |
| phone | Registered contact telephone number. |
| fullName | Full legal name of the user. |
| avatarUrl | Secure cloud storage HTTPS URL of personal avatar (or null). |
| role | Primary account role identifier. |
| status | Operational account status ('ACTIVE' or 'LOCKED'). |
| createdAt | Account registration ISO 8601 timestamp. |
| customerCode | Unique customer membership code (for Customer). |
| staffCode | Unique employee code identifier (for Staff). |
| managerCode | Unique manager code identifier (for Manager). |
| gender | Gender specification (for Customer). |
| dob | Date of birth in YYYY-MM-DD format (for Customer). |
| address | Residential address recorded on file. |
| healthNotes | Medical history and fitness considerations (for Customer). |
| specialization | Coaching specialization fields (for Trainer). |
| experienceYears | Number of years of practical coaching experience (for Trainer). |
| bio | Narrative coaching biography and philosophy (for Trainer). |
| ratingAvg | Aggregate customer rating score on a 5.0 scale (for Trainer). |
| approvalStatus | Profile verification status (for Trainer). |

---

# 3.43.1 Function: Update Trainer Profile

## 3.43.1.1 Function Description
Interface: Web Trainer Portal - Edit Profile Page (/trainer/profile/edit) (UC-43.1)

## 3.43.1.2 Screen Layout

Figure 3.43.1.1: Trainer Edit Professional Profile Screen

Header & Navigation: Breadcrumb link returning to '/trainer/profile' and page title 'Edit Professional Profile'.
Avatar & Identity Verification Panel:
- Portrait Avatar Uploader: Interactive photo frame supporting drag-and-drop or image upload (JPG, PNG, WEBP <= 5MB).
- Citizen ID (CCCD) Inspection Frame: Read-only preview boxes for front and back ID card photos with advisory notice stating national identity details are verified via eKYC and locked.
Personal & Professional Form:
- Full Legal Name text input (required, max 100 characters).
- Contact Phone text input (required, standard 10-digit mobile format).
- Experience Years disabled field displaying verified coaching years.
- Coaching Specialization text input (e.g., 'Weight Loss, Hypertrophy, Calisthenics').
Biography & Coaching Philosophy Textarea: Multi-line text field allowing trainer to describe personal background, methodology, and accomplishments.
Action Buttons: Secondary 'Cancel' button to discard edits and primary 'Save Changes' button (emerald styling) with inline loading spinner.
Loading State: Displays spinner icon and disabled state on 'Save Changes' button during image upload and database persistence.
Empty / Error State: Displays toast or inline error banner if phone number is duplicated, avatar file size exceeds limit, or required fields are omitted.

## 3.43.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| fullName | Full legal name of the Trainer (Required, string up to 100 characters). |
| phone | Contact phone number (Required, valid Vietnamese mobile phone format). |
| avatarUrl | Cloud image URL or Base64 Data URI string of newly uploaded avatar photo (Optional). |
| specialization | Primary coaching focus and specialization fields (Optional, string up to 100 characters). |
| bio | Narrative personal background, coaching philosophy, and achievements (Optional, string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the Trainer. |
| fullName | Updated full legal name of the Trainer. |
| email | Registered account email address. |
| phone | Updated contact telephone number. |
| avatarUrl | Secure cloud storage HTTPS URL of updated avatar. |
| specialization | Updated coaching specialization fields. |
| experienceYears | Number of years of practical coaching experience. |
| bio | Updated narrative coaching biography. |
| ratingAvg | Aggregate customer rating score on a 5.0 scale. |
| completedSessions | Total count of completed coaching sessions. |
| activeClients | Number of trainees currently under active coaching. |
| approvalStatus | Current profile verification status. Saving profile changes preserves this status. A Trainer with a rejected application can resubmit it from the profile overview. |
| updatedAt | ISO 8601 timestamp of profile modification. |

---

# 3.43.2 Function: View Trainer Profile

## 3.43.2.1 Function Description
Interface: Web Trainer Portal - Profile Overview (/trainer/profile) (UC-43.2)

## 3.43.2.2 Screen Layout

Figure 3.43.2.1: Trainer Professional Profile Overview Screen

Approval Status Banner: Conditional guidance banner displayed when trainer profile is in 'Pending Review' or 'Rejected' state.
Trainer Identity & Metric Card: Trainer avatar, full legal name, specialization title, star rating score ('5.0 / 5.0'), verification status pill ('Verified' in emerald), 'Edit Profile' button, and highlighted stat boxes ('Completed Sessions' and 'Active Clients').
Citizen ID Inspection Frame: National citizen identification number display with preview frames for front and back identity card scans.
Contact & Background Grid: Grid displaying email, phone number, experience years, profile submission date, and active packages count.
Biography & Philosophy Section: Multi-line narrative container presenting trainer's background, training philosophy, and achievements.
Professional Credentials List: Summary section presenting accredited certificates with verification status badges (UC-44.1).
Loading State: Displays skeleton cards across identity, statistics, and certificate sections during profile retrieval.
Empty / Error State: Displays error alert modal if trainer record is not found or if session authentication fails.

## 3.43.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the Trainer. |
| fullName | Full legal name of the Trainer. |
| email | Contact email address. |
| phone | Contact phone number of the Trainer. |
| avatarUrl | Secure cloud storage HTTPS URL of profile avatar (or null). |
| identityNumber | National citizen identification number (or null). |
| identityCardFront | Cloud storage URL of the front ID card image (or null). |
| identityCardBack | Cloud storage URL of the back ID card image (or null). |
| specialization | Primary training specialization fields. |
| experienceYears | Number of years of practical coaching experience. |
| bio | Narrative coaching biography and philosophy. |
| approvalStatus | Profile verification status ('PENDING', 'APPROVED', 'REJECTED'). |
| ratingAvg | Aggregate customer rating score on a 5.0 scale. |
| completedSessions | Total count of successfully completed coaching sessions. |
| activeClients | Number of trainees with currently active PT contracts. |
| joinedDate | Timestamp when the Trainer account was provisioned in the system. |

---

# 3.44.1 Function: View Certificates List

## 3.44.1.1 Function Description
Interface: Web Trainer Portal - Certificates Section (/trainer/profile) (UC-44.1)

## 3.44.1.2 Screen Layout

Figure 3.44.1.1: Trainer Professional Certificates & Credentials List

Section Header & Counter: Title 'Professional Certificates & Credentials' displaying total certificate count badge and '+ Upload Certificate' primary action button.
Certificate Cards Grid: Responsive grid displaying uploaded qualification cards, each featuring:
- Scaled certificate thumbnail preview with hover zoom overlay and magnifying glass icon for Lightbox view.
- Bold certificate title (e.g., 'NASM Certified Personal Trainer').
- Verification status pill ('Approved' in emerald, 'Pending' in amber, or 'Rejected' in red).
- Action buttons ('View Details' modal trigger and 'Delete' icon button).
Loading State: Displays skeleton cards while fetching certificate list from the database.
Empty / Error State: Displays empty state placeholder with certificate badge illustration, 'No certificates in profile yet' text, and upload prompt.

## 3.44.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the certificate record. |
| name | Title of the professional credential. |
| issuer | Name of accredited issuing authority. |
| certificateUrl | Secure cloud storage HTTPS URL of the certificate document. |
| issueDate | Official issuance date in YYYY-MM-DD format. |
| expiryDate | Expiration date of the certificate (or null if permanent). |
| status | Current review status ('PENDING', 'APPROVED', 'REJECTED'). |

---

# 3.44.2 Function: View Certificates Detail

## 3.44.2.1 Function Description
Interface: Web Trainer Portal - Certificate Detail Modal (/trainer/profile) (UC-44.2)

## 3.44.2.2 Screen Layout

Figure 3.44.2.1: Trainer Certificate & Credential Detail Modal

Header & Dismiss Button: Modal title 'Certificate & Credential Details' with shield icon and close button ('X').
Document Preview Panel (Left): High-resolution document viewer displaying full scan with aspect ratio preservation, 'Enlarge' Lightbox button, and 'Open Original' external link.
Certificate Metadata Panel (Right):
- Certificate Title: Prominently displayed qualification name.
- Issuing Organization: Accredited governing body name.
- Issue Date & Validity: Clear display of issuance date and expiration date (or 'Permanent').
- Verification Status Card: Detailed colored status panel ('Approved' with verified badge and reviewer name, 'Pending' awaiting manager adjudication, or 'Rejected' with feedback).
Modal Footer: Secondary 'Close' button to dismiss dialog.
Loading State: Displays skeleton preview container and text placeholders while fetching certificate details.
Empty / Error State: Displays error alert modal if certificate record is not found or does not belong to the trainer.

## 3.44.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the certificate in URL path (Required, UUIDv4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the certificate record. |
| name | Title of the professional credential. |
| issuer | Name of issuing accredited organization. |
| certificateUrl | Secure cloud storage HTTPS URL of the certificate scan. |
| issueDate | Official issuance date in YYYY-MM-DD format. |
| expiryDate | Expiration date of the certificate (or null if permanent). |
| status | Review status ('PENDING', 'APPROVED', 'REJECTED'). |
| reviewedBy | Full name of the Manager who evaluated the certificate (if adjudicated). |

---

# 3.44.3 Function: Delete Certificates

## 3.44.3.1 Function Description
Interface: Web Trainer Portal - Delete Certificate Confirmation Modal (/trainer/profile) (UC-44.3)

## 3.44.3.2 Screen Layout

Figure 3.44.3.1: Delete Certificate Confirmation Dialog

Header & Warning Alert: Dialog title 'Confirm Certificate Deletion' with warning icon, destructive subtitle, and close button ('X').
Target Certificate Summary Box: Highlighted container displaying certificate name, issuing organization, and verification status.
Verified Credential Callout: Conditional alert banner warning that deleting an approved certificate revokes its verified badge and updates the public profile (minimum 1 approved certificate required for active trainers).
Action Buttons: Secondary 'Cancel' button to preserve the certificate and primary 'Delete Certificate' button (destructive red styling) to confirm deletion.
Loading State: Displays spinner icon ('Loader2') and disabled state on action button ('Deleting...') during deletion.
Empty / Error State: Displays error toast notification if the certificate is not found, does not belong to the trainer, or if attempting to delete the trainer's sole verified certificate.

## 3.44.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the certificate record to delete in URL path (Required, UUIDv4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| success | Boolean execution flag confirming successful removal (true). |
| certificateId | Unique UUID of the deleted certificate. |

---

# 3.44.4 Function: Upload Certificates

## 3.44.4.1 Function Description
Interface: Web Trainer Portal - Upload Certificate Modal (/trainer/profile) (UC-44.4)

## 3.44.4.2 Screen Layout

Figure 3.44.4.1: Upload Professional Certificate Modal

Header & Instructions: Modal title 'Upload Professional Certificate' with upload cloud icon, guidance subtitle regarding accreditation standards, and close button ('X').
File Dropzone & OCR Pre-Check: Drag-and-drop container accepting image scans (PNG, JPG) or PDF files (max 5MB) with thumbnail preview and real-time OCR quality indicator.
Certificate Information Form: Text inputs for Certificate Name (e.g., 'Certified Personal Trainer - NASM'), Issuing Organization, Issue Date picker (restricted to today or past dates), and optional Expiry Date picker.
Accreditation Notice Callout: Informational banner reminding trainers that newly submitted certificates will enter 'PENDING' status awaiting Manager verification.
Action Buttons: Secondary 'Cancel' button to dismiss dialog and primary 'Submit Certificate' button (emerald styling) to upload and save the credential.
Loading State: Displays spinner icon and disabled state on 'Submit Certificate' button ('Processing...') during upload and OCR scanning.
Empty / Error State: Displays inline error alert or toast if mandatory fields are missing, dates are chronologically invalid, or file size exceeds limit.

## 3.44.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| name | Professional certificate title (Required, string up to 150 characters). |
| issuer | Accredited issuing organization name (Required, string up to 150 characters). |
| certificateUrl | Base64 Data URI or pre-uploaded Cloudinary HTTPS URL of certificate document (Required). |
| issueDate | Official date of issuance in YYYY-MM-DD format (Required, cannot be future date). |
| expiryDate | Expiration date of certificate in YYYY-MM-DD format (Optional, must be after issue date). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (201 Created). |
| message | Human-readable confirmation message. |
| id | Unique UUID assigned to the newly created certificate record. |
| name | Stored title of the certificate. |
| issuer | Issuing organization name. |
| certificateUrl | Secure cloud storage HTTPS URL of the certificate document. |
| issueDate | Official date of issuance. |
| expiryDate | Expiration date of certificate (or null if permanent). |
| status | Initial review status ('PENDING'). |

---

# 3.11 Function: Register To Become a Trainer

## 3.11.1 Function Description
Interface: Public Web Portal - Trainer Application Form (/trainer-registration) (UC-11)

## 3.11.2 Screen Layout

Figure 3.11.1: Trainer Application & Onboarding Registration Screen

Hero Header Banner: Welcoming banner outlining career perks, professional gym culture, and application timeline.
Personal & Account Credentials Section:
- Full Legal Name, Email Address, Contact Phone, and Account Password inputs (with visibility toggle).
- Clear front-facing portrait photograph upload box ('Avatar').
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
Empty / Error State: Displays inline error alert or toast if email/phone already exists, password is too short, or if no certificates are attached.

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

---

# 3.55.1 Function: Process Trainer Profile

## 3.55.1.1 Function Description
Interface: Web Management Portal - Trainer Detail Modal (/admin/trainers) (UC-55.1)

## 3.55.1.2 Screen Layout

Figure 3.55.1.1: Manager Trainer Profile Review & Approval Modal

Applicant Summary Header: Modal title 'Trainer Application Review' with applicant avatar, full name, email, phone, applied date, and status badge ('Pending').
Comprehensive Profile Inspection Panels:
- Personal & Contact Details: Full Name, Email, Phone, Experience Years, Specialization.
- eKYC Citizen Identification: National citizen ID number alongside high-resolution preview frames for front and back ID card images.
- Biography & Qualifications: Coaching philosophy narrative and list of attached professional certificates with preview links.
Modal Action Controls (Pending Status Only):
- 'Approve' Button: Emerald green button with checkmark icon opening approval confirmation dialog.
- 'Reject' Button: Red outlined button with close icon opening rejection reason dialog.
- 'Close' Button: Secondary button to dismiss modal.
Approve Confirmation Dialog: Modal detailing automated actions (account activation to 'ACTIVE', credential approval, and welcome email dispatch) with 'Confirm Approval' primary button.
Reject Reason Dialog: Dialog requiring mandatory explanation rationale textarea ('Rejection Reason') with 'Confirm Rejection' destructive button.
Loading State: Displays spinner icon and disabled state on action buttons during submission.
Empty / Error State: Displays error alert banner if trainer profile is not found, or toast if application is already processed.

## 3.55.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager session (Required). |
| id | Unique UUID of the Trainer under evaluation in URL path (Required, UUIDv4 format). |
| status | Review decision (Required, enum string: 'APPROVED' or 'REJECTED'). |
| reason | Formal explanation rationale for rejection (Required if status is 'REJECTED', string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| success | Boolean execution flag confirming adjudication success (true). |
| trainerId | Unique UUID of the evaluated Trainer. |
| approvalStatus | New profile approval state ('APPROVED' or 'REJECTED'). |
| reason | Stored rejection reason (if rejected, or null). |

---

# 3.55.2 Function: Verify Trainer Certificates

## 3.55.2.1 Function Description
Interface: Web Management Portal - Certificate Verification Modal (/admin/trainers) (UC-55.2)

---

## 3.55.2.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.55.2.1: Manager PT Certificate Verification Modal*

- **Modal Header & Trainer Summary:** Modal title 'PT Certificate Verification' with award badge icon, candidate trainer full name, contact email, and close button ('X').
- **Certificate Metadata Summary Card:** Two-column card container presenting Certificate Name, Issuing Organization, Issue Date (DD/MM/YYYY), and Expiry Date (or 'Lifetime').
- **Attached Certificate File Panel:** File container displaying attached file name alongside a 'View Original Document' external link.
- **Scanned Document Viewer:** Document preview container rendering high-resolution certificate image with aspect ratio preservation.
- **Rejection Reason Textarea:** Conditional multiline input field ('Rejection Reason (required)') appearing when rejection mode is activated to capture explanation feedback.
- **Action Buttons:**
  - Standard Mode: 'Close' button to dismiss dialog, 'Reject' button (soft red outline) to enter rejection mode, and 'Approve' primary button (emerald green) with checkmark icon to approve credential.
  - Rejection Mode: 'Close' button and 'Confirm Rejection' destructive button (solid red) to finalize decision.
- **Loading State:** Spinning loader indicator and disabled state on action buttons during submission.
- **Empty / Error State:** Inline error banner displaying validation alerts (such as missing rejection reason) or failure notifications.

---

## 3.55.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Manager session (Required). |
| id | Unique UUID of the certificate record in URL path (Required, UUIDv4 format). |
| status | Evaluation decision (Required, enum string: 'APPROVED' or 'REJECTED'). |
| reason | Explanatory rejection feedback (Required if status is 'REJECTED', string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| success | Boolean execution flag confirming adjudication success (true). |
| certificateId | Unique UUID of the evaluated certificate. |
| status | Updated certificate status ('APPROVED' or 'REJECTED'). |
---

# 3.33 Function: Recommend Trainer (UC-33)

## 3.33.1 Function Description
- **Interface:** Web Customer Portal - Personal Trainer Recommendation Page (`/trainer-recommendation`) (UC-33)

---

## 3.33.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.33.1: Personal Trainer Recommendation Criteria Configuration Screen*

- **Header & Section Overview:** Page title 'Personal Trainer Recommendation' accompanied by explanatory guidance text.
- **All Trainers Navigation Button:** Secondary action button with back arrow returning to the general trainer directory (`/trainers`).
- **Primary Fitness Goals Selector:** Multi-select card grid containing predefined training objectives (Fat Loss & Weight Control, Muscle Gain & Hypertrophy, Strength & Power, Endurance & Stamina, Rehabilitation & Posture) highlighted with emerald styling when selected.
- **Maximum Budget Per Session Selector:**
  - Quick-preset monetary buttons: 250,000 VND, 350,000 VND, 500,000 VND, 700,000 VND.
  - Custom Budget Input Field: Numeric input allowing entry of an arbitrary budget per 1-on-1 session (minimum 10,000 VND).
  - Dynamic Formatted Budget Display: Real-time formatted currency indicator (`xxx,xxx VND / session`).
- **Schedule Protection Notice:** Informational notice explaining automatic cross-checking between member weekly availability and trainer schedules.
- **Find Matching Trainers Button:** High-contrast emerald primary action button initiating candidate filtering and scoring.
- **Loading State:** Disabled button with spinner animation and message 'Analyzing and matching trainer schedules...'.
- **Empty / Error State:** Inline error banner displaying validation alerts (budget below minimum or network issues).

*[Insert UI screenshot here]*  
*Figure 3.33.2: Top 3 Recommended Personal Trainers Result Screen*

- **Result Summary Header:** Header displaying the candidate count ('Top 3 Recommended Trainers') with a '1-on-1 PT Optimized' badge and ranking explanation.
- **Change Criteria Action Button:** Secondary action button with reset icon allowing the member to return to criteria selection.
- **Recommended Trainer Cards:** Candidate cards presenting rank badge ('#1 Top Recommendation', '#2 Option #2', '#3 Option #3'), overall match percentage badge, trainer portrait avatar, full name, coach tier badge ('SENIOR'), average star rating, review count, and active client count.
- **Recommended PT Package Box:** Enclosed panel displaying optimal package name, session count, validity duration, unit price per session, and total package price.
- **Feasible Slots Summary:** Matched slot counter and representative weekday slot tags displaying day and start/end hours.
- **Select Trainer & View Package Button:** Full-width emerald action button navigating to the selected trainer profile with the package ID in the query string.
- **Empty State Container:** Centered notification card with prompt 'No matching trainers found' and button 'Adjust Budget or Criteria'.

---

## 3.33.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| goals | Array of desired fitness goals; the UI maintains at least one selection (Required, enum array: `FAT_LOSS`, `MUSCLE_GAIN`, `STRENGTH`, `ENDURANCE`, `REHABILITATION`). |
| maxBudgetPerSession | Maximum budget per 1-on-1 personal training session in VND (Required, positive number, minimum 10,000 VND). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Top recommended trainers retrieved successfully."). |
| totalMatches | Total number of optimal candidate trainers returned (0 to 3). |
| data | Array of recommended trainer candidate items. |
| trainerId | Unique UUID of the Trainer, item field of `data`. |
| fullName | Full legal name of the Trainer, item field of `data`. |
| avatarUrl | Secure cloud storage HTTPS URL of profile picture (or null), item field of `data`. |
| trainerTier | Professional coaching tier (`JUNIOR`, `SENIOR`, `MASTER`), item field of `data`. |
| specialization | Summary of coaching specialization areas, item field of `data`. |
| matchedGoals | Array of fitness goal enum codes matching member criteria, item field of `data`. |
| rating | Average review rating score on a 5.0 scale, item field of `data`. |
| reviewCount | Total count of trainee reviews received, item field of `data`. |
| activeClients | Current count of trainees actively coached, item field of `data`. |
| maxClients | Maximum allowed trainee capacity under tier limits, item field of `data`. |
| recommendedPackage | Optimal 1-on-1 personal training package object, item field of `data`. |
| packageId | Unique UUID of the package, field of `recommendedPackage`. |
| packageName | Display title of the personal training package, field of `recommendedPackage`. |
| totalSessions | Total session volume included in package, field of `recommendedPackage`. |
| durationDays | Package validity duration in days, field of `recommendedPackage`. |
| totalPrice | Total listed price of the package in VND, field of `recommendedPackage`. |
| pricePerSession | Calculated average unit price per workout session in VND, field of `recommendedPackage`. |
| scheduleMatchDetails | Weekly schedule compatibility metrics object, item field of `data`. |
| compatibleSlotsCount | Total count of mutually feasible weekly slots, field of `scheduleMatchDetails`. |
| suggestedSlots | Array of representative suggested workout slot objects, field of `scheduleMatchDetails`. |
| dayOfWeek | Numeric weekday identifier (2: Monday ... 8: Sunday), item field of `suggestedSlots`. |
| dayLabel | Human-readable weekday name, item field of `suggestedSlots`. |
| startTime | Slot start time formatted as HH:mm, item field of `suggestedSlots`. |
| endTime | Slot end time formatted as HH:mm, item field of `suggestedSlots`. |
| scores | Multi-criteria scoring breakdown object, item field of `data`. |
| scheduleScore | Schedule compatibility score (0-100, 60% weight), field of `scores`. |
| ratingScore | Bayesian review score (0-100, 25% weight), field of `scores`. |
| priceScore | Budget efficiency score (0-100, 15% weight), field of `scores`. |
| finalScore | Weighted overall matching score (0-100), field of `scores`. |
---

# 3.25 Function: Request Reschedule For Customer

## 3.25.1 Function Description
Interface: Web Customer Portal - Workout Calendar & Reschedule Modal (/workout) (UC-25)

## 3.25.2 Screen Layout

Figure 3.25.1: Customer Reschedule Slot Selection & Request Modal

Header & Session Summary: Modal title 'Request Session Reschedule' with calendar clock icon, original session details (workout plan name, assigned trainer name, current scheduled date and time slot), and close button ('X').
Target Date Picker: HTML date input field allowing the customer to select a future date to check available slots, with past dates disabled.
Standard Time Slots Grid: 8-slot interactive grid displaying fixed 90-minute daily slots (05:00-06:30, 07:00-08:30, 09:00-10:30, 11:00-12:30, 13:00-14:30, 15:00-16:30, 17:00-18:30, 19:00-20:30) with status indicators ('Free' with emerald border and checkmark, or 'Unavailable' with disabled state and specific reason badge).
Reschedule Reason Textarea: Multi-line text input field requiring an explanation rationale (minimum 5 characters).
Action Buttons: Secondary 'Cancel' button to dismiss modal without changes, and primary 'Submit Request' button (emerald styling) to dispatch reschedule proposal to personal trainer.
Loading State: Displays spinner inside slot grid while fetching available slots and on 'Submit Request' button during submission.
Empty / Error State: Displays toast or inline error banner if target session is within 4 hours, exceeds package expiration date, or if all slots are unavailable.

## 3.25.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| sessionId | Unique UUID of the workout session in URL path (Required, UUIDv4 format). |
| date | Query parameter specifying target date for available slots lookup (Required for slot query, format YYYY-MM-DD). |
| proposedStartTime | Proposed new session start time in ISO 8601 format (Required, must be >= now + 4 hours). |
| reason | Explanatory rationale providing context for the reschedule request (Required, string with 5 to 255 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| sessionId | Unique UUID of the workout session. |
| currentStartTime | Original official start time of the workout session in ISO 8601 format. |
| proposedStartTime | Proposed new start time awaiting trainer review in ISO 8601 format. |
| reason | Customer's submitted explanation rationale. |
| status | Session lifecycle status ('SCHEDULED'). |
| trainerName | Full name of the assigned Personal Trainer. |
| requestedAt | ISO 8601 timestamp of request submission. |

---

# 3.26 Function: Process Reschedule Request For Customer

## 3.26.1 Function Description
Interface: Web Customer Portal - Workout Schedule & Session Details Modal (/workout) (UC-26)

## 3.26.2 Screen Layout

Figure 3.26.1: Customer Workout Session Detail & Reschedule Proposal Review Interface

Modal Header: Session title 'Buổi tập cá nhân' (Personal Training Session) accompanied by session timing badge ('FRIDAY · YYYY-MM-DD  HH:mm – HH:mm'), dumbell icon, and close button ('X').

Reschedule Proposal Pending Banner: Prominent amber-accented banner displaying 'Reschedule Proposal Pending' with clock icon, 'Awaiting Your Decision' status badge, proposed new date & time slot in bold text ('Proposed New Time: Day, Month DD, YYYY, HH:mm AM/PM'), and coach's explanatory reason quote ('Coach Reason: "..."').

Action Control Buttons:
- 'Decline' button: Secondary action button with subtle border and '✕' icon to reject the proposal and maintain the original time slot.
- 'Accept New Time' button: Primary action button with emerald green background and checkmark icon to approve the proposal and update the session schedule.

Session Profile & Package Information Cards:
- Assigned Trainer Card: Coach thumbnail avatar, full name, and registered phone number.
- Active Package Card: Package name, active package badge, and coaching classification ('1:1 Coaching').

Trainer Notes & Exercise List:
- Trainer Notes: Informative banner highlighting trainer notes and coaching focus.
- Exercise List: Container presenting assigned exercise items for the session (or empty state 'No exercises assigned for this session yet.').

Modal Footer: 'Verify & Finish' action button (when applicable) alongside 'Close' button to dismiss dialog.

Loading State: Action buttons display spinner animation and labels ('Declining...' / 'Accepting...') while disabling user interaction during API submission.

Error State: Inline error banner in soft red within the reschedule card displaying validation alerts or conflict notifications.

## 3.26.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| sessionId | Unique UUID of the workout session in URL path (Required, UUIDv4 format). |
| action | Customer processing decision (Required, enum string: 'ACCEPT' or 'DECLINE'). |
| declineReason | Explanatory rationale when declining (Optional, string up to 255 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| sessionId | Unique UUID of the processed workout session. |
| status | Current session status ('SCHEDULED'). |
| action | Processed decision ('ACCEPT' or 'DECLINE'). |
| startTime | Official session start time in ISO 8601 format after processing. |
| endTime | Official session end time in ISO 8601 format after processing. |
| trainerName | Full name of the assigned Personal Trainer. |
| customerName | Full name of the member/customer. |
| updatedAt | ISO 8601 timestamp when the customer response was processed. |

---

# 3.40.5 Function: Request Reschedule For Trainer

## 3.40.5.1 Function Description
Interface: Web Trainer Portal - Calendar & Reschedule Proposal Modal (/trainer/calendar) (UC-40.5)

## 3.40.5.2 Screen Layout

Figure 3.40.5.1: Trainer Reschedule Proposal Modal Based on Member Availability

Modal Header: Clock icon, title 'Propose Session Reschedule', subtitle showing target client, and close button ('X').

Current Scheduled Slot Summary: Card labeled 'CURRENT SCHEDULED SLOT' showing workout plan title, scheduled time range (HH:mm - HH:mm), and full date.

Select Proposed Date: Date picker field labeled 'Select Proposed Date *', defaulted or selectable to a future date.

Available Time Slots:
- Header & Status: Label 'Available Time Slots *', dynamic selection tag (e.g., 'Slot X Selected'), and member availability status banner (indicating registered availability or open flexible schedule).
- 8-Slot Grid: Standard 90-minute slots (Slot 1 to Slot 8) with time ranges, showing 'Free' (emerald with checkmark) for available slots or dimmed 'Busy' / specific unavailable reason.

Reason for Reschedule: Textarea labeled 'Reason for Reschedule *' with placeholder 'Enter explanation for the reschedule proposal (minimum 5 characters)...' (5 to 255 characters).

Reschedule Policy Box: Information banner outlining policy rules (minimum 4 hours advance notice, alignment with member schedule, client confirmation required).

Action Buttons: 'Cancel' button to discard and 'Submit Proposal' primary button (emerald background) to dispatch proposal to client.

Loading State: Loading indicator when fetching slots for a date; submit button displays spinner and 'Submitting...' when processing.

Error State: Inline error banner in soft red showing validation alerts (e.g., less than 4 hours advance, maximum reschedules reached, or conflicting slots).

## 3.40.5.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| sessionId | Unique UUID of the workout session in URL path (Required, UUIDv4 format). |
| date | Query parameter specifying target date for available slot calculation (Required for slot query, format YYYY-MM-DD). |
| proposedStartTime | Proposed new session start time in ISO 8601 format (Required for request submission, must be >= now + 4 hours). |
| reason | Explanatory rationale providing context for the reschedule request (Required, string with 5 to 255 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| sessionId | Unique UUID of the workout session. |
| currentStartTime | Original official start time of the session in ISO 8601 format. |
| proposedStartTime | Proposed new start time awaiting member response in ISO 8601 format. |
| reason | Trainer's explanatory reason. |
| status | Session lifecycle status ('SCHEDULED'). |
| customerName | Full name of the member/customer. |
| requestedAt | ISO 8601 timestamp of request submission. |

---

# 3.31 Function: Submit Customer Workout Feedback

## 3.31.1 Function Description
Interface: Web Customer Portal - Workout Calendar & Feedback Modal (/workout) (UC-31)

## 3.31.2 Screen Layout

Figure 3.31.1: Customer Post-Workout Physical Experience & Feedback Modal

Header & Session Summary: Modal title 'Post-Workout Bodily Feedback' with activity icon, plan title, coach name, session completion timestamp, and close button ('X').
Overall Satisfaction Rating: 5-star interactive rating component with dynamic emotion labels (1: Unsatisfactory to 5: Excellent).
Physical Sensations Slider Metrics:
- Energy & Fatigue Level Slider: 1-10 range slider transitioning from green (light/energetic) to red (exhausted).
- Muscle Soreness & Tightness Slider: 1-10 range slider measuring muscle tightness and soreness.
- Workout Completion & Effort Slider: 1-10 range slider measuring adherence to target exercises and prescribed intensity.
Bodily Sensations & Notes for Coach Textarea: Multi-line text field allowing member to record specific joint discomfort, soreness notes, or suggestions (up to 1000 characters).
Action Buttons: Secondary 'Cancel' button to discard and primary 'Send Feedback to Coach' button (emerald styling) to persist feedback.
Loading State: Displays spinner icon and disabled state on 'Send Feedback to Coach' button during submission.
Empty / Error State: Displays warning banner if session is not yet completed, if the 48-hour submission window has elapsed, or if feedback has already been submitted.

## 3.31.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| sessionId | Unique UUID of the completed workout session in URL path (Required, UUIDv4 format). |
| satisfactionScore | Overall satisfaction rating score (Required, integer 1 to 5). |
| fatigueLevel | Perceived physical exhaustion level (Required, integer 1 to 10). |
| sorenessLevel | Muscle tightness and soreness level (Required, integer 1 to 10). |
| completionRate | Adherence and completion percentage score (Required, integer 1 to 10). |
| physicalNotes | Qualitative physical observations and coach notes (Optional, string up to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| sessionId | Unique UUID of the workout session. |
| customerFeedback | Object containing the submitted workout feedback. |
| satisfactionScore | Submitted overall satisfaction score, field of `customerFeedback`. |
| fatigueLevel | Recorded physical fatigue metric, field of `customerFeedback`. |
| sorenessLevel | Recorded muscle soreness metric, field of `customerFeedback`. |
| completionRate | Recorded workout completion score, field of `customerFeedback`. |
| physicalNotes | Recorded member physical notes, field of `customerFeedback`. |
| submittedAt | ISO 8601 timestamp of feedback submission, field of `customerFeedback`. |
---

# 3.10 Function: View Gym Reviews List (UC-10)

## 3.10.1 Function Description
- **Interface:** Public Web Portal - Gym Reviews Catalog (`/gym-info`) (UC-10)

---

## 3.10.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.10.1: Public Gym Reviews Catalog & Rating Distribution Interface*

- **Member Reviews & Experiences Header:** Section title with gold star badge and introductory subtitle.
- **Write Your Review CTA Button:** High-contrast emerald action button allowing eligible members to open the gym review submission dialog.
- **Aggregate Rating Overview Card:** Prominent display of overall average rating score ('4.9'), 5-star rating graphic, verified review count ('7 verified reviews'), and star breakdown progress bars (5 stars down to 1 star with percentage labels).
- **Rating Filter Toolbar:** Filter button group ('All (7)', '5 stars (6)', '4 stars (1)', '3 stars (0)', '2 stars (0)', '1 star (0)') enabling instant score-based filtering.
- **Review Cards Grid:** Chronological grid of review cards presenting member avatar badge, reviewer name, membership tag ('Hội viên OmniGym'), star rating, submitted feedback comment, indented official staff reply box ('OmniGym Customer Support Staff:'), and timestamp.
- **Loading State:** Skeleton review cards during data fetching or filter transitions.
- **Empty / Error State:** Empty state message displaying 'No reviews found for this rating tier' when no feedback matches active filter.

---

## 3.10.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| page | Page number for pagination (Optional query parameter, positive integer, default 1). |
| limit | Number of review cards per page (Optional query parameter, integer 1 to 50, default 10). |
| rating | Star rating filter criterion (Optional query parameter, integer 1 to 5). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Gym reviews retrieved successfully."). |
| summary | Aggregate rating summary object. |
| averageRating | Overall average rating score across all gym reviews, field of `summary`. |
| totalReviews | Total count of all submitted gym reviews, field of `summary`. |
| starDistribution | Array of rating distribution objects, field of `summary`. |
| star | Star category label (e.g., '5 sao'), item field of `starDistribution`. |
| count | Total count of reviews in this star tier, item field of `starDistribution`. |
| percentage | Percentage proportion of reviews in this star tier, item field of `starDistribution`. |
| reviews | Array of gym review items. |
| id | Unique UUID of the review record, item field of `reviews`. |
| customerId | Unique UUID of the reviewing customer, item field of `reviews`. |
| customerCode | Membership code identifier of the customer (or null), item field of `reviews`. |
| user | Full name of the reviewing member, item field of `reviews`. |
| avatarUrl | Profile picture URL of the reviewing member (or null), item field of `reviews`. |
| rating | Numerical star rating score given by customer (1 to 5), item field of `reviews`. |
| comment | Qualitative feedback comment written by member, item field of `reviews`. |
| reply | Official reply comment from gym support staff (or null), item field of `reviews`. |
| date | Formatted date string (DD/MM/YYYY), item field of `reviews`. |
| createdAt | ISO 8601 creation timestamp of the review, item field of `reviews`. |
| updatedAt | ISO 8601 last update timestamp of the review (or null), item field of `reviews`. |
| editCount | Number of times the review has been edited, item field of `reviews`. |
| isEdited | Boolean flag indicating whether the review has been edited, item field of `reviews`. |
| tier | Display tier label of the member, item field of `reviews`. |
| pagination | Pagination metadata object. |
| page | Current retrieved page index, field of `pagination`. |
| limit | Items per page limit, field of `pagination`. |
| total | Total matching reviews count for the active filter, field of `pagination`. |
| totalPages | Calculated total number of available pages, field of `pagination`. |
---

# 3.17 Function: Review Gym (UC-17)

## 3.17.1 Function Description
- **Interface:** Web Customer Portal - Gym Information & Review Modal (`/gym-info`) (UC-17)

---

## 3.17.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.17.1: Customer Write a Gym Review Modal Dialog*

- **Modal Header & Guidance:** Modal title 'Write a Gym Review' with gold star icon, subtitle prompt 'Share your training experience at OmniGym', and modal close button ('X').
- **Satisfaction Rating Component:** Centered interactive 5-star rating bar allowing the member to pick an overall rating score from 1 to 5 stars.
- **Detailed Feedback Textarea:** Multi-line text field with placeholder 'Share your workout experience, facility quality, or service feedback...' and live character counter (X / 1000 characters).
- **Action Buttons:** Secondary 'Cancel' button to dismiss modal without saving, and primary 'Submit Review' button (emerald background) to post feedback.
- **Loading State:** Disabled button with text 'Submitting...' during review submission to prevent duplicate requests.
- **Empty / Error State:** Inline error banner displaying validation alerts (such as missing package, no completed check-ins, or profanity detection).

---

## 3.17.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| rating | Star rating score selected by member (Required, integer 1 to 5). |
| comment | Qualitative evaluation text detailing gym experience (Optional, string up to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (201 Created). |
| message | Human-readable confirmation message ("Gym review submitted successfully."). |
| id | Unique UUID of the persisted review record. |
| rating | Submitted star rating score (1 to 5). |
| comment | Stored qualitative comment text (or null). |
| createdAt | ISO 8601 creation timestamp of the review. |
---

# 3.46.1 Function: View My Reviews Detail (UC-46.1)

## 3.46.1.1 Function Description
- **Interface:** Web Trainer Portal - Review Details Modal (`/trainer/reviews`) (UC-46.1)

---

## 3.46.1.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.46.1.1: Trainer Review Details Modal*

- **Header & Status Tag:** Modal title 'Review Details' with status badge ('Replied' in emerald or 'Pending Reply' in amber), and modal dismiss button ('X').
- **Member Profile Card:** Member avatar, full name, unique member code badge ('CUS-XXXX'), contact details (phone and email), and enrolled coaching package title.
- **Star Rating & Date Panel:** Rating label ('Rating Score:') with 5-star rating graphic, numeric score ('5.0 / 5.0'), and formatted submission date (DD/MM/YYYY).
- **Client Qualitative Feedback:** Section label 'Client Qualitative Feedback' with quotation card displaying member's full written feedback text.
- **Your Official Response:** Emerald-highlighted container displaying trainer's response text, or amber dashed banner with a shortcut 'Compose Reply' button if awaiting reply.
- **Action Buttons:** Secondary 'Close' button to dismiss dialog.
- **Loading State:** Displays skeleton placeholders while fetching review details.
- **Empty / Error State:** Displays error alert toast if review record is not found or does not belong to the authenticated trainer.

---

## 3.46.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the review record passed in URL path (Required, UUIDv4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Truy xuất chi tiết đánh giá của huấn luyện viên thành công."). |
| id | Unique UUID of the review record. |
| rating | Star rating score (integer, 1 to 5). |
| comment | Qualitative comment written by the member. |
| replyComment | Official response text written by the trainer (or null). |
| hasReply | Boolean flag indicating whether review has an official reply. |
| status | Current reply status ('Replied' or 'Pending Reply'). |
| createdAt | ISO 8601 creation timestamp of the review. |
| formattedDate | Submission date formatted for client display (DD/MM/YYYY). |
| client | Student profile metadata object. |
| id | Unique UUID of the student, field of `client`. |
| fullName | Full name of the student, field of `client`. |
| customerCode | Unique membership code identifier, field of `client`. |
| avatarUrl | Profile avatar URL of the student (or null), field of `client`. |
| phone | Contact phone number of the student (or null), field of `client`. |
| email | Contact email address of the student (or null), field of `client`. |
| sessionInfo | Training package context object. |
| packageName | Name of the enrolled coaching package (or null), field of `sessionInfo`. |
---

# 3.46.2 Function: View My Reviews List (UC-46.2)

## 3.46.2.1 Function Description
- **Interface:** Web Trainer Portal - My Reviews Dashboard (`/trainer/reviews`) (UC-46.2)

---

## 3.46.2.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.46.2.1: Trainer My Reviews Dashboard & Reviews Management Table*

- **Quality Rating & Distribution Panel:** Left-hand summary card featuring overall rating score ('4.5 / 5.0') with gold stars, total review counter ('2 total reviews'), and star breakdown progress bars (5★ down to 1★) displaying review count per rating tier.
- **Search & Filter Toolbar:**
  - Search Input: Text input with placeholder 'Search by client, content...' for keyword filtering.
  - Reply Status Filter: Dropdown selector ('Reply Status: All', 'Unreplied', 'Replied').
  - Star Rating Filter: Dropdown selector ('Star Rating: All', '5 stars', '4 stars', etc.).
- **Reviews Data Table:** Responsive table presenting the following columns:
  - Client: Student initial avatar, full name, and customer code badge ('CUS-XXXX').
  - Rating: 5-star rating graphic with numerical score (e.g., '(5/5)').
  - Feedback Content: Review comment quote, enrolled package tag, and indented green official response preview.
  - Date: Formatted submission date (DD/MM/YYYY).
  - Reply Status: Status pill badge ('Replied' in emerald).
  - Action: Control buttons including 'Reply' for unanswered reviews, 'Edit Reply' for existing replies, and 'Details' to view the review.
- **Pagination & Counter Bar:** Summary counter ('Showing 2 of 2 records') alongside 'Previous', 'Page 1 of 1', and 'Next' navigation controls.
- **Loading State:** Displays skeleton rows across the reviews table during data retrieval.
- **Empty / Error State:** Displays empty state placeholder when no reviews match active filters, or error toast notification on network failure.

---

## 3.46.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| page | Current page number (Optional query parameter, positive integer, default 1). |
| limit | Number of records per page (Optional query parameter, integer 1 to 50, default 10). |
| rating | Star rating filter (Optional query parameter, integer 1 to 5). |
| replyStatus | Filter by reply status (Optional query parameter, enum: 'ALL', 'UNREPLIED', 'REPLIED', default 'ALL'). |
| search | Keyword search string matching customer name, code, or comment text (Optional query parameter, string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Truy xuất danh sách đánh giá của huấn luyện viên thành công."). |
| summary | Aggregate statistics summary object. |
| ratingAvg | Rolling 12-month average rating score, field of `summary`. |
| totalReviews | Lifetime total count of reviews received, field of `summary`. |
| twelveMonthsReviewCount | Number of reviews received within the past 12 months, field of `summary`. |
| unrepliedCount | Number of reviews awaiting trainer response, field of `summary`. |
| starDistribution | Array of star rating distribution objects, field of `summary`. |
| star | Rating value from 1 to 5, item field of `starDistribution`. |
| count | Review count in this star tier, item field of `starDistribution`. |
| percentage | Percentage proportion of reviews in this star tier, item field of `starDistribution`. |
| reviews | Array of trainer review records. |
| id | Unique UUID of the review record, item field of `reviews`. |
| clientName | Full name of the reviewing student, item field of `reviews`. |
| clientAvatar | Profile avatar URL of the student (or null), item field of `reviews`. |
| clientCode | Membership code identifier of the student, item field of `reviews`. |
| rating | Star rating score (integer 1 to 5), item field of `reviews`. |
| comment | Qualitative comment written by the member (or null), item field of `reviews`. |
| replyComment | Official response text written by the trainer (or null), item field of `reviews`. |
| hasReply | Boolean flag indicating whether review has an official reply, item field of `reviews`. |
| packageName | Name of the enrolled coaching package (or null), item field of `reviews`. |
| createdAt | ISO 8601 creation timestamp, item field of `reviews`. |
| formattedDate | Submission date formatted for client display (DD/MM/YYYY), item field of `reviews`. |
| pagination | Pagination metadata object. |
| page | Current page index, field of `pagination`. |
| limit | Number of items per page, field of `pagination`. |
| total | Total count of matching reviews, field of `pagination`. |
| totalPages | Total number of available pages, field of `pagination`. |
---

# 3.46.3 Function: Reply My Reviews (UC-46.3)

## 3.46.3.1 Function Description
- **Interface:** Web Trainer Portal - Reply Review Modal (`/trainer/reviews`) (UC-46.3)

---

## 3.46.3.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.46.3.1: Trainer Reply To Client Review Modal*

- **Header & Client Context:** Modal title 'Reply to Client Review' with member profile summary (avatar, full name, member code badge, star rating, feedback quote, and enrolled package badge) and close button ('X').
- **Response Composition Form:** Textarea under the label 'Your Response' with a minimum 5 characters constraint note and live character counter (X / 1000 characters).
- **Action Buttons:** Secondary 'Cancel' button to discard and primary 'Send Response' button (emerald background) to submit the reply.
- **Loading State:** Displays disabled button state with 'Sending...' during API submission.
- **Empty / Error State:** Displays inline error alert or toast notification if reply content is under 5 characters or if the review already has a reply.

---

## 3.46.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the review in URL path (Required, UUIDv4 format). |
| replyComment | Official response text written by the trainer (Required, string with 5 to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Phản hồi đánh giá của học viên thành công."). |
| id | Unique UUID of the updated review record. |
| replyComment | Saved official trainer response text. |
| hasReply | Boolean flag confirming review has a reply (true). |
| updatedAt | ISO 8601 timestamp when the response was persisted. |
---

# 3.52.1 Function: View Gym Reviews List (UC-52.1)

## 3.52.1.1 Function Description
- **Interface:** Web Management Portal - Gym Reviews Management Console (`/admin/reviews`) (UC-52.1)

---

## 3.52.1.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.52.1.1: Staff Review Moderation & Gym Reviews Management Table*

- **Review Moderation Header:** Section title 'Review Moderation' with book open icon, descriptive subtitle, and manual 'Refresh' button.
- **Moderation Tab Selector:** Toggle controls between 'Gym Reviews (X)' and 'Trainer Reviews (X)' with live count badges.
- **Search & Filter Toolbar:**
  - Search Input: Text input with placeholder 'Search member name, feedback...' and clear button.
  - Rating Filter Pill Group: Rating buttons ('All', '5★', '4★', '3★', '2★', '1★') allowing immediate rating-level filtering.
- **Gym Reviews Data Table:** Responsive table presenting the following columns:
  - MEMBER: Reviewer initial avatar, member full name, and customer code badge.
  - REVIEW DATE: Formatted submission or update date (DD/MM/YYYY) with calendar icon.
  - RATING: 5-star rating graphic alongside numerical score (e.g., '(5/5)').
  - FEEDBACK (FACILITIES / CLEANLINESS): Qualitative member feedback text and indented green official staff response preview.
  - STATUS: Review reply status pill ('REPLIED' in emerald or 'PENDING REPLY' in amber).
  - ACTIONS: Action buttons including 'Details' (opens full review modal) and contextual response control ('Reply' for pending reviews or 'Edit Reply' for existing responses).
- **Loading State:** Skeleton table rows during asynchronous data fetching.
- **Empty / Error State:** Empty state message when no reviews match active search or rating criteria, accompanied by error toast on failure.

---

## 3.52.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| page | Page number for pagination (Optional query parameter, positive integer, default 1). |
| limit | Number of review records per page (Optional query parameter, integer 1 to 100, default 20). |
| rating | Star rating filter criterion (Optional query parameter, integer 1 to 5). |
| search | Free-text search keyword matching member name, code, or comment (Optional query parameter, string). |
| startDate | Filter reviews created from this date (Optional query parameter, format YYYY-MM-DD). |
| endDate | Filter reviews created up to this date (Optional query parameter, format YYYY-MM-DD). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Gym reviews retrieved successfully."). |
| summary | Aggregate statistics summary object. |
| totalReviews | Total count of all recorded gym reviews across the facility, field of `summary`. |
| averageRating | Overall average rating score across the facility, field of `summary`. |
| unrepliedCount | Number of reviews currently awaiting staff response, field of `summary`. |
| reviews | Array of gym review items. |
| id | Unique UUID of the review record, item field of `reviews`. |
| memberName | Full name of the reviewing member, item field of `reviews`. |
| customerCode | Membership code identifier of the customer, item field of `reviews`. |
| memberPhone | Contact phone number of the member, item field of `reviews`. |
| memberEmail | Contact email address of the member, item field of `reviews`. |
| memberAvatar | Profile avatar URL of the member (or null), item field of `reviews`. |
| targetType | Target entity type label ('Phòng gym'), item field of `reviews`. |
| targetName | Facility target name ('OmniGym Fitness Center'), item field of `reviews`. |
| rating | Numerical star rating score given by customer (1 to 5), item field of `reviews`. |
| comment | Qualitative feedback comment written by member, item field of `reviews`. |
| replyText | Official reply comment written by gym support staff (or null), item field of `reviews`. |
| status | Current response state ('Replied' or 'Pending Reply'), item field of `reviews`. |
| editCount | Number of times the review has been edited, item field of `reviews`. |
| isEdited | Boolean flag indicating whether the review has been edited, item field of `reviews`. |
| createdAt | ISO 8601 creation timestamp, item field of `reviews`. |
| updatedAt | ISO 8601 last modification timestamp (or null), item field of `reviews`. |
| formattedDate | Date string formatted for display (DD/MM/YYYY), item field of `reviews`. |
| pagination | Pagination metadata object. |
| page | Current page index, field of `pagination`. |
| limit | Items per page limit, field of `pagination`. |
| total | Total count of reviews matching active filters, field of `pagination`. |
| totalPages | Calculated total available pages, field of `pagination`. |
---

# 3.52.2 Function: View Gym Reviews Detail (UC-52.2)

## 3.52.2.1 Function Description
- **Interface:** Web Management Portal - Gym Review Detail Modal (`/admin/reviews`) (UC-52.2)

---

## 3.52.2.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.52.2.1: Staff Gym Review Detail Modal*

- **Modal Header:** Star badge icon, modal title 'Gym Facility Review Details', monospace review identifier ('Review ID: {id}'), and dismiss button ('✕').
- **Member Profile Card:**
  - Avatar placeholder showing the member's first letter initial.
  - Member full name and customer code badge ('CUS-XXXXXX').
  - Contact information row displaying phone number and email address with respective icons.
  - Membership badge with package icon displaying the active membership package name.
- **Rating Score & Submission Date:**
  - 'Rating Score:' label with visual 5-star rating graphic and numeric indicator ('X / 5 stars').
  - Displayed review date and time with calendar icon, based on the last update when available.
- **Feedback Content Section:** Labeled 'Feedback Content (Facilities & Cleanliness)' presenting the member's qualitative comments in a dark panel.
- **Official Response Section:** Labeled 'Official Response from Gym' in emerald green, showing the staff's reply comment (rendered when review has been responded to).
- **Modal Footer Actions:**
  - 'Close' button to dismiss modal.
  - Contextual action button: 'Edit Reply' with pencil icon (if review is replied) or 'Compose Reply' with message icon (if review is pending reply).
- **Empty / Error State:** Toast error notification if the review record is not found.

---

## 3.52.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique identifier of the gym review in the URL path (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Gym review details retrieved successfully."). |
| id | Unique UUID of the gym review record. |
| rating | Submitted star rating score (1 to 5). |
| comment | Complete customer evaluation text. |
| replyComment | Official management/staff reply text (or null). |
| createdAt | ISO 8601 creation timestamp. |
| updatedAt | ISO 8601 last update timestamp (or null). |
| formattedDate | Localized last update date and time, or creation date and time if no update exists. |
| editCount | Number of times the review has been edited. |
| isEdited | Boolean flag indicating whether the review has been modified. |
| status | Current response status ('Replied' or 'Pending Reply'). |
| targetType | Target entity type label ('Phòng gym'). |
| targetName | Facility target name ('OmniGym Fitness & Yoga Center'). |
| images | Array of image URLs; the current service returns an empty array. |
| customer | Member profile information object. |
| id | Unique UUID of the customer record, field of `customer`. |
| fullName | Full name of the reviewing customer, field of `customer`. |
| customerCode | Unique membership code identifier, field of `customer`. |
| email | Registered email address of the customer, field of `customer`. |
| phone | Registered telephone number of the customer, field of `customer`. |
| avatarUrl | Avatar image URL of the member account (or null), field of `customer`. |
| gender | Gender specification of the customer (or null), field of `customer`. |
| packageName | Name of customer's active membership package, field of `customer`. |
| packageType | Classification type of active package ('MEMBERSHIP'), field of `customer`. |
---

# 3.52.3 Function: Reply Gym Reviews (UC-52.3)

## 3.52.3.1 Function Description
- **Interface:** Web Management Portal - Reply Gym Review Modal (`/admin/reviews`) (UC-52.3)

---

## 3.52.3.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.52.3.1: Staff Reply To Gym Review Modal*

- **Modal Header:** Message square icon, uppercase modal title 'REPLY TO REVIEW', and dismiss button ('✕').
- **Member Review Summary Card:**
  - Header Row: Member full name and visual 5-star rating graphic.
  - Review Date: Displayed review date label (e.g., 'Review Date: 25/11/2026').
  - Feedback Quotation: Member's qualitative feedback displayed in italicized quotes on a dark container panel.
- **Official Response Composition Field:**
  - Input Label: 'Official Gym Response Message'.
  - Textarea: Multi-line text area with placeholder 'Enter official gym response message...' bound to `replyComment` (supporting 5 to 1000 characters).
- **Modal Action Buttons:**
  - 'Cancel' button: Secondary action button closing the modal dialog without saving.
  - 'Send Response' button: Primary action button styled with emerald green background and send icon (`Send`), submitting the official response.
- **Success Notification:** A toast confirms 'Response sent successfully for [member name]!'.
- **Loading State:** Disabled button with spinning indicator and label 'Sending...' during API request submission.
- **Empty / Error State:** The required textarea prevents an empty submission; a toast reports submission failures.

---

## 3.52.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique identifier of the gym review in the URL path (Required). |
| replyComment | Official response text written on behalf of gym management (Required, string with 5 to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Gym review response submitted successfully."). |
| id | Unique UUID of the gym review record. |
| replyComment | Persisted official gym response text. |
| repliedByAccountId | Account UUID of the staff member who composed the response. |
| repliedByName | Full name of the responding staff member or administrator. |
| status | Review reply lifecycle status ('Replied'). |
| updatedAt | ISO 8601 timestamp when the response was posted. |
---

# 3.52.4 Function: View Trainer Reviews List (UC-52.4)

## 3.52.4.1 Function Description
- **Interface:** Web Management Portal - Trainer Reviews Console (`/admin/reviews`) (UC-52.4)

---

## 3.52.4.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.52.4.1: Staff Trainer Reviews & Performance Oversight Console*

- **Review Moderation Header:** Section title 'Review Moderation' with book open icon, descriptive subtitle, and manual 'Refresh' button.
- **Moderation Tab Selector:** Toggle controls between 'Gym Reviews (X)' and 'Trainer Reviews (X)' with live count badges.
- **Trainer Coaching Quality & Rating Summary Section:**
  - Section Header: Title 'Trainer Coaching Quality & Rating Summary', subtitle 'Rolling 12-month average performance scores', and global system average rating score ('X.X / 5.0 (System Avg)').
  - Trainer Performance Cards Grid: Multi-column responsive grid of coach cards displaying trainer portrait avatar, full coach name, coaching specialization text, 12-month quality star rating score (e.g., '★ 5.0'), and total reviews counter. Clicking any card toggles an immediate filter on the reviews table for that specific trainer.
- **Search & Filter Toolbar:**
  - Keyword Search Box: Input field with placeholder 'Search by trainer, customer, feedback...' and clear button.
  - Trainer Filter Dropdown: Select dropdown with options 'All Trainers' and individual coaches with their average rating.
  - Star Rating Filter Dropdown: Select dropdown with options 'All Ratings', '5 Stars', '4 Stars', '3 Stars', '2 Stars', '1 Star'.
  - Reply Status Filter Dropdown: Select dropdown with options 'All Status', 'Replied', 'Pending Reply'.
- **Trainer Reviews Data Table:** Responsive table presenting the following columns:
  - TRAINER: Coach profile avatar, coach full name, and average rating badge.
  - CUSTOMER: Customer initial avatar, full name, and customer code.
  - RATING: Visual 5-star rating graphic and numerical score (e.g., '(5/5)').
  - FEEDBACK CONTENT: Qualitative feedback text with linked PT package badge (e.g., 'PT Discovery Pack (3 Sessions)') and indented green official trainer response preview.
  - DATE: Formatted submission date (DD/MM/YYYY).
  - STATUS: Reply status pill ('REPLIED' in emerald or 'PENDING REPLY' in amber).
  - ACTION: Action button 'Details' (opens full trainer review detail modal).
- **Loading State:** A loading message and spinner appear in the table while reviews are being fetched.
- **Empty / Error State:** An empty state message appears when no records match the filters. A list-loading failure is logged to the console.

---

## 3.52.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| page | Current page index for pagination (Optional query parameter, integer >= 1, default 1). |
| limit | Number of review records per page (Optional query parameter, integer 1 to 50, default 10). |
| trainerId | UUID filter to retrieve reviews for a specific coach (Optional query parameter, UUID format). |
| rating | Star rating filter criterion (Optional query parameter, integer 1 to 5). |
| replyStatus | Filter by reply status (Optional query parameter, enum: 'ALL', 'UNREPLIED', 'REPLIED', default 'ALL'). |
| search | Keyword search string matching customer name, code, trainer name, or review comment (Optional query parameter, string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message returned by the API. |
| summary | Aggregate statistics and trainer quality summary object. |
| totalReviews | Total count of all recorded trainer reviews across the system, field of `summary`. |
| averageSystemRating | Global average quality rating score across all trainers, field of `summary`. |
| totalTrainers | Total count of coaches registered in the facility, field of `summary`. |
| unrepliedCount | Number of trainer reviews currently awaiting coach reply, field of `summary`. |
| trainersSummary | Array of per-trainer performance summary items, field of `summary`. |
| trainerId | Unique UUID identifier of the coach, item field of `trainersSummary`. |
| trainerName | Full name of the coach, item field of `trainersSummary`. |
| trainerAvatar | Profile avatar URL of the coach (or null), item field of `trainersSummary`. |
| specialty | Coaching specialization or primary training domains, item field of `trainersSummary`. |
| ratingAvg | Rolling 12-month average quality rating score, item field of `trainersSummary`. |
| totalReviews | Total lifetime reviews received by this coach, item field of `trainersSummary`. |
| twelveMonthsReviewsCount | Total count of reviews received within the rolling 12-month window, item field of `trainersSummary`. |
| unrepliedCount | Number of reviews awaiting reply for this coach, item field of `trainersSummary`. |
| reviews | Array of trainer review records. |
| id | Unique UUID identifier of the review item, item field of `reviews`. |
| trainer | Evaluated trainer profile object, item field of `reviews`. |
| id | Unique UUID identifier of the coach, field of `trainer`. |
| fullName | Full name of the coach, field of `trainer`. |
| avatarUrl | Profile avatar URL of the coach (or null), field of `trainer`. |
| ratingAvg | Rolling average coaching rating score, field of `trainer`. |
| client | Reviewing customer profile object, item field of `reviews`. |
| id | Unique UUID identifier of the customer, field of `client`. |
| fullName | Full name of the reviewing customer, field of `client`. |
| customerCode | Membership code identifier of the customer, field of `client`. |
| avatarUrl | Profile avatar URL of the customer (or null), field of `client`. |
| phone | Contact phone number of the customer (or null), field of `client`. |
| email | Contact email address of the customer (or null), field of `client`. |
| packageName | Name of the personal training package associated with the review (or null), item field of `reviews`. |
| rating | Numerical star rating score given by customer (1 to 5), item field of `reviews`. |
| comment | Qualitative feedback comment written by customer, item field of `reviews`. |
| replyComment | Official response comment written by the coach (or null), item field of `reviews`. |
| hasReply | Boolean flag indicating whether the review has been answered, item field of `reviews`. |
| status | Current reply lifecycle state ('Replied' or 'Pending Reply'), item field of `reviews`. |
| createdAt | ISO 8601 creation timestamp, item field of `reviews`. |
| formattedDate | Localized submission date string (DD/MM/YYYY), item field of `reviews`. |
| pagination | Pagination metadata object. |
| page | Current page index, field of `pagination`. |
| limit | Items per page limit, field of `pagination`. |
| total | Total count of reviews matching active filters, field of `pagination`. |
| totalPages | Calculated total available pages, field of `pagination`. |
---

# 3.46.4 Function: Update My Review

## 3.46.4.1 Function Description
Interface: Web Trainer Portal - Edit Response Modal (/trainer/reviews) (UC-46.4)

## 3.46.4.2 Screen Layout

Figure 3.46.4.1: Trainer Edit Response Modal Interface

Header: Modal title 'Edit Your Response' and a close button ('X').

Customer Review Summary: Customer name and code, star rating and numeric score, original feedback text, and package name when available.

Your Response: Multi-line text field pre-populated with the trainer's existing response, a 'Minimum 5 characters' hint, and a character counter (X / 1000 characters).

Action Buttons: 'Cancel' closes the modal without saving; 'Update Response' submits the edited response. The update button is disabled when the trimmed response is shorter than 5 characters.

Loading State: Action buttons are disabled during submission, and the update button displays 'Updating...'.

Error State: A toast displays an error if submission fails, including when the backend rejects inappropriate language or a review without an existing response.

## 3.46.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the review in URL path (Required, UUIDv4 format). |
| replyComment | Revised official response text (Required, string with 5 to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the review record. |
| replyComment | Updated official trainer response text. |
| hasReply | Boolean flag confirming review has a reply (true). |
| editCount | Number of times this response has been modified. |
| updatedAt | ISO 8601 timestamp of response modification. |

---

# 3.52.6 Function: Update Gym Review

## 3.52.6.1 Function Description
Interface: Web Management Portal - Edit Customer Service Response Modal (/admin/reviews) (UC-52.6)

## 3.52.6.2 Screen Layout

Figure 3.52.6.1: Staff Edit Customer Service Response Modal

Header & Original Review Context: Modal title 'Edit Customer Service Response' with edit icon and close button ('X'). The review summary shows the customer name, star rating, 'Review Date', and the original feedback quotation.

Response Form Textarea: A field labeled 'Official Gym Response Message' with a multi-line text area pre-populated with the existing gym response text, allowing staff to edit and refine the customer service response (5 to 1000 characters).

Action Buttons: Secondary 'Cancel' button to discard modifications and primary 'Update Response' button (high-contrast emerald styling with pencil icon) to save revised response.

Loading State: The disabled submit button displays a spinner and 'Updating...' during API submission.

Empty / Error State: The response field is required; a toast displays submission errors, including backend validation or review lookup failures.

## 3.52.6.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique identifier of the gym review in the URL path (Required). |
| replyComment | Modified official response text entered by staff (Required, string with 5 to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the gym review record. |
| replyComment | Persisted updated official response text. |
| repliedByAccountId | Account UUID of the staff member who edited the response. |
| repliedByName | Full name of the editing staff member. |
| status | Review reply lifecycle status ('Replied'). |
| updatedAt | ISO 8601 timestamp when the response was updated. |

---

# 3.52.5 Function: View Trainer Reviews Detail

## 3.52.5.1 Function Description
Interface: Web Management Portal - Trainer Review Detail Modal (/admin/reviews) (UC-52.5)

## 3.52.5.2 Screen Layout

Figure 3.52.5.1: Staff Trainer Review Detail Modal

Header & Status Tag: Modal title 'Trainer Review Details', shield icon, reply status badge, and close button ('X').

Member Profile Card: Customer avatar or initial, name, customer code, phone and email; the package name is displayed when available.

Assigned Trainer Card: Trainer avatar or initial, name, specialization, 12-month quality score, phone and email.

Rating & Date: Star rating, numeric score, and formatted submission date and time.

Member Feedback Content: The customer's written review.

Official Trainer Response: The trainer's name, response text, and reply timestamp when available; otherwise, a pending reply message.

Modal Footer: 'Close' button to dismiss the dialog.

Loading and Error States: A spinner and 'Loading review details...' appear during retrieval. A failed request closes the modal and displays a toast; an unavailable detail displays a message in the modal.

## 3.52.5.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique identifier of the trainer review record in the URL path (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the review record. |
| rating | Star rating score (integer, 1 to 5). |
| comment | Qualitative feedback comment written by member. |
| replyComment | Official response text posted by the trainer (nullable). |
| replyAt | Timestamp of trainer's response (nullable). |
| hasReply | Boolean flag indicating whether trainer has replied. |
| status | Status string ('Replied' or 'Pending Reply'). |
| createdAt | ISO 8601 creation timestamp. |
| formattedDate | Localized review submission date and time. |
| client | Customer profile object. |
| id | Customer identifier, field of `client`. |
| name | Customer name, field of `client`. |
| code | Customer code, field of `client`. |
| avatarUrl | Customer avatar URL or null, field of `client`. |
| phone | Customer phone number or null, field of `client`. |
| email | Customer email address or null, field of `client`. |
| trainer | Trainer profile object. |
| id | Trainer identifier, field of `trainer`. |
| name | Trainer name, field of `trainer`. |
| specialization | Trainer specialization or null, field of `trainer`. |
| avatarUrl | Trainer avatar URL or null, field of `trainer`. |
| phone | Trainer phone number or null, field of `trainer`. |
| email | Trainer email address or null, field of `trainer`. |
| qualityScore | Trainer quality score, field of `trainer`. |
| package | Associated training package object, or null when unavailable. |
| id | Package identifier, field of `package`. |
| name | Package name, field of `package`. |
| type | Package type, field of `package`. |
