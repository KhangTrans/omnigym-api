# 3.10 Function: View Gym Reviews List

## 3.10.1 Function Description
Interface: Public Web Portal - Gym Reviews Catalog (/phong-gym) (UC-10)

## 3.10.2 Screen Layout

Figure 3.10.1: Public Gym Reviews Catalog & Rating Distribution Interface

Aggregate Rating Overview Card: Large average rating score (e.g., '4.9 / 5.0') with gold star icons, total community reviews count, star breakdown progress bars (5★ down to 1★), and 'Write a Review' CTA button.
Filter Toolbar: Interactive rating filter buttons ('All', '5 Stars', '4 Stars', '3 Stars', '2 Stars', '1 Star') allowing instant score filtering.
Review Cards List: Chronological cards displaying reviewer profile (avatar thumbnail, customer name, member tier badge), star rating, submission date, qualitative feedback comment, and indented official gym management reply box.
Pagination Navigation: Standard pagination bar with Previous, Next, and numeric page buttons.
Loading State: Displays skeleton review cards during page navigation or filter selection.
Empty / Error State: Displays empty graphic with 'No reviews found for this rating tier' when no feedback matches active filter.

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
| message | Human-readable confirmation message. |
| averageRating | Overall average rating score across all gym reviews. |
| totalReviews | Total count of all submitted gym reviews. |
| starDistribution | Breakdown array of rating statistics (star, count, percentage). |
| reviews | Array of review records (id, user, avatarUrl, rating, comment, reply, date, tier). |
| page | Current retrieved page index. |
| limit | Items per page limit. |
| total | Total matching reviews count for the current filter. |
| totalPages | Calculated total number of available pages. |


---

# 3.11 Function: Register To Become a Trainer

## 3.11.1 Function Description
Interface: Public Web Portal - Trainer Application Form (/dang-ky-pt, /become-trainer) (UC-11)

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

# 3.17 Function: Review Gym

## 3.17.1 Function Description
Interface: Web Customer Portal - Gym Information & Review Modal (/phong-gym) (UC-17)

## 3.17.2 Screen Layout

Figure 3.17.1: Customer Submit Gym Review Modal Dialog

Header & Guidance: Modal title 'Review Gym' with gold star icon, subtitle prompt, and close button ('X').
Interactive Rating Component: Clickable 5-star rating bar with hover highlights and descriptive sentiment labels (1: Unsatisfactory to 5: Excellent!).
Review Comment Textarea: Multi-line text field with placeholder for facilities, cleanliness, equipment, and staff service observations, with live character counter (X / 1000 characters).
Eligibility Callout: Helper notice indicating review prerequisites (completed at least 1 gym check-in, active membership package, and community guidelines compliance).
Action Buttons: Secondary 'Close' button to dismiss dialog and primary 'Submit Review' button (emerald styling with send icon) to post feedback.
Loading State: Displays spinner icon ('Loader2') and disabled state on 'Submit Review' button ('Submitting...') during API execution.
Empty / Error State: Displays toast or inline alert if customer has no completed check-ins, package is missing, or review contains profanity.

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
| message | Human-readable confirmation message. |
| id | Unique UUID of the persisted review record. |
| rating | Submitted star rating score. |
| comment | Stored qualitative comment text. |
| createdAt | ISO 8601 creation timestamp. |


---

# 3.25 Function: Request Reschedule For Customer

## 3.25.1 Function Description
Interface: Web Customer Portal - Workout Calendar & Reschedule Modal (/workout) (UC-25)

## 3.25.2 Screen Layout

Figure 3.25.1: Customer Reschedule Slot Selection & Request Modal

Header & Session Summary: Modal title 'Request Reschedule' with calendar clock icon, original session details (workout plan name, assigned trainer name, current scheduled date and time slot), and close button ('X').
Target Date Picker: HTML date input field allowing the customer to select a future date to check available slots, with past dates disabled.
Standard Time Slots Grid: 8-slot interactive grid displaying fixed 90-minute daily slots (05:00-06:30, 07:00-08:30, 09:00-10:30, 11:00-12:30, 13:00-14:30, 15:00-16:30, 17:00-18:30, 19:00-20:30) with status indicators ('Free' with emerald border and checkmark, or 'Unavailable' with disabled state and specific reason badge).
Reschedule Reason Textarea: Multi-line text input field requiring an explanation rationale (minimum 5 characters).
Action Buttons: Secondary 'Cancel' button to dismiss modal without changes, and primary 'Send Request' button (emerald styling) to dispatch reschedule proposal to personal trainer.
Loading State: Displays spinner inside slot grid while fetching available slots and on 'Send Request' button during submission.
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

Header & Session Context: Modal title 'Session Details' with package title, assigned trainer profile, session status badge ('Scheduled'), and modal close button ('X').
Reschedule Proposal Pending Banner: Prominent amber-accented banner displaying 'Reschedule Proposal Pending' header with clock icon, 'Awaiting Your Decision' status pill, proposed new date & time slot in bold monospace text, and coach's explanatory reason quote.
Action Control Buttons: Primary 'Accept New Time' button (emerald styling with checkmark icon) to approve proposal and update schedule, and secondary 'Decline' button (subtle border with X icon) to reject proposal and maintain original time slot.
Decline Feedback Input: Optional text input/textarea allowing member to provide feedback or a reason when declining the proposal.
Loading State: Displays spinner icon ('Loader2') and disabled state on action buttons ('Declining...' / 'Accepting...') during submission to prevent duplicate actions.
Empty / Error State: Displays inline error alert banner within modal upon request failure or slot conflict (e.g., trainer day off, conflicting schedule, or expired package), accompanied by error toast notification.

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

# 3.31 Function: Submit Customer Workout Feedback

## 3.31.1 Function Description
Interface: Web Customer Portal - Workout Calendar & Feedback Modal (/workout) (UC-31)

## 3.31.2 Screen Layout

Figure 3.31.1: Customer Post-Workout Physical Experience & Feedback Modal

Header & Session Summary: Modal title 'Workout Feedback' with activity icon, plan title, coach name, session completion timestamp, and close button ('X').
Overall Satisfaction Rating: 5-star interactive rating component with dynamic emotion labels (1: Unsatisfactory to 5: Excellent).
Physical Sensations Slider Metrics:
- Fatigue & Energy Level Slider: 1-10 range slider transitioning from green (light/energetic) to red (exhausted).
- Muscle Soreness Slider: 1-10 range slider measuring muscle tightness and soreness.
- Workout Completion Rate Slider: 1-10 range slider measuring adherence to target exercises and prescribed intensity.
Physical Notes & Coach Message Textarea: Multi-line text field allowing member to record specific joint discomfort, soreness notes, or suggestions (up to 1000 characters).
Action Buttons: Secondary 'Cancel' button to discard and primary 'Submit Feedback' button (emerald styling) to persist feedback.
Loading State: Displays spinner icon and disabled state on 'Submit Feedback' button during submission.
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
| status | Session lifecycle status ('COMPLETED'). |
| satisfactionScore | Submitted overall satisfaction score. |
| fatigueLevel | Recorded physical fatigue metric. |
| sorenessLevel | Recorded muscle soreness metric. |
| completionRate | Recorded completion percentage score. |
| physicalNotes | Recorded member physical notes. |
| submittedAt | ISO 8601 timestamp of feedback submission. |


---

# 3.40.5 Function: Request Reschedule For Trainer

## 3.40.5.1 Function Description
Interface: Web Trainer Portal - Calendar & Reschedule Proposal Modal (/trainer/calendar) (UC-40.5)

## 3.40.5.2 Screen Layout

Figure 3.40.5.1: Trainer Reschedule Proposal Modal Based on Member Availability

Header & Target Session Context: Modal title 'Propose Session Reschedule' with clock icon, client name subtitle, current session time card, and close button ('X').
Target Date Picker: HTML date input field allowing trainer to pick a target future date, constrained to current or future dates.
Member Registered Availability Indicator: Visual status banner indicating whether the student has pre-set availability hours for the selected day of the week ('Student has registered availability' vs 'Open flexible schedule').
Standard Time Slots Grid: 8-slot interactive grid of standard 90-minute time slots (05:00-06:30, 07:00-08:30, 09:00-10:30, 11:00-12:30, 13:00-14:30, 15:00-16:30, 17:00-18:30, 19:00-20:30). Each card displays availability status ('Free' with checkmark, or dimmed 'Unavailable' with specific badges such as 'Not in member schedule', 'Trainer booked', 'Member booked', or 'Approved day off').
Reschedule Rationale Textarea: Multi-line text field for the trainer to explain the reschedule reason to the student (5 to 255 characters).
Action Buttons: Secondary 'Cancel' button to discard and primary 'Submit Proposal' button (emerald background) to dispatch proposal to student.
Loading State: Displays spinner animation in slot container during availability lookup and on 'Submit Proposal' button during submission.
Empty / Error State: Displays toast or inline alert when session falls outside the 4h-12h reschedule window, when maximum reschedules (2) are reached, or when conflicts occur.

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
| approvalStatus | Profile verification status ('APPROVED' or 'PENDING'). |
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
Interface: Web Trainer Portal - Trainer Profile & Certificates Management (/trainer/profile) (UC-44.3)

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

# 3.46.1 Function: View My Reviews Detail

## 3.46.1.1 Function Description
Interface: Web Trainer Portal - Review Details Modal (/trainer/reviews) (UC-46.1)

## 3.46.1.2 Screen Layout

Figure 3.46.1.1: Trainer Review Details Modal

Header & Status Tag: Modal title 'Review Details' with status badge ('Replied' in emerald or 'Pending Reply' in amber), and modal dismiss button ('X').
Member Profile Card: Member avatar, full name, unique member code badge ('CUS-XXXX'), contact details (phone and email), and enrolled coaching package title.
Star Rating & Date Panel: Visual 5-star display with numeric rating (e.g., '5.0 / 5.0') and formatted submission date.
Member Qualitative Comment: Quotation card displaying member's full written feedback text.
Official Response Card: Emerald-highlighted container displaying trainer's response if replied, or amber alert banner with a shortcut 'Compose Reply' action button if awaiting response.
Action Buttons: Secondary 'Close' button to dismiss dialog.
Loading State: Displays skeleton cards while fetching review metadata from the server.
Empty / Error State: Displays error alert modal if review record is not found or does not belong to authenticated trainer.

## 3.46.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| id | Unique UUID of the review record in URL path (Required, UUIDv4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the review record. |
| rating | Star rating score (integer, 1 to 5). |
| comment | Qualitative comment written by the member. |
| replyComment | Official response text written by the trainer (nullable). |
| hasReply | Boolean flag indicating whether review has an official reply. |
| status | Current reply status ('Replied' or 'Pending Reply'). |
| createdAt | ISO 8601 creation timestamp. |
| client | Student profile object (id, fullName, customerCode, avatarUrl, phone, email). |
| sessionInfo | Training package context object (packageName). |


---

# 3.46.2 Function: View My Reviews List

## 3.46.2.1 Function Description
Interface: Web Trainer Portal - My Reviews Dashboard (/trainer/reviews) (UC-46.2)

## 3.46.2.2 Screen Layout

Figure 3.46.2.1: Trainer My Reviews Dashboard & Performance Metric Overview

Quality Rating & Lifetime Statistics Panel:
- Overall 12-Month Quality Score with prominent star rating badge (e.g., '★ 4.9').
- Total lifetime reviews counter and unreplied reviews badge.
- Star distribution breakdown (horizontal progress bars for 5★ down to 1★ with percentages and counts).
Search & Filter Toolbar: Keyword search input (by student name, code, or comment text), rating filter dropdown ('All Ratings', '5 Stars', etc.), and reply status filter ('All', 'Pending Reply', 'Replied').
Reviews Data Table: Columns displaying Client Profile (avatar, full name, customer code), Star Rating, Feedback Comment (with package tag and reply preview), Submission Date, Status Badge ('Replied' / 'Pending Reply'), and Action ('Details' / 'Reply' button).
Pagination Bar: Standard pagination controls (current page, total records, and page navigation buttons).
Loading State: Displays skeleton table rows during asynchronous data fetching.
Empty / Error State: Displays centered empty graphic when no reviews match search filters, or error toast on network failure.

## 3.46.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| page | Current page number (Optional, positive integer, default 1). |
| limit | Number of records per page (Optional, integer 1 to 50, default 10). |
| rating | Star rating filter (Optional, integer 1 to 5). |
| replyStatus | Filter by reply status (Optional, enum: 'ALL', 'UNREPLIED', 'REPLIED', default 'ALL'). |
| search | Keyword search string matching customer name, code, or comment text (Optional, string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| ratingAvg | Rolling 12-month average rating score. |
| totalReviews | Lifetime total number of reviews received. |
| twelveMonthsReviewCount | Number of reviews received within the past 12 months. |
| unrepliedCount | Number of reviews awaiting trainer response. |
| starDistribution | Array of star count breakdown objects (star, count, percentage). |
| reviews | Array of review records (id, clientName, clientAvatar, clientCode, rating, comment, replyComment, hasReply, packageName, createdAt, formattedDate). |
| page | Current page index. |
| limit | Number of items per page. |
| total | Total count of matching reviews. |
| totalPages | Total number of available pages. |


---

# 3.46.3 Function: Reply My Reviews

## 3.46.3.1 Function Description
Interface: Web Trainer Portal - Reply Review Modal (/trainer/reviews) (UC-46.3)

## 3.46.3.2 Screen Layout

Figure 3.46.3.1: Trainer Reply To Client Review Modal

Header & Client Context: Modal title 'Reply to Client Review' with member profile summary (avatar, full name, member code badge, star rating, and package name).
Client Feedback Quote: Italicized quote block presenting the member's written feedback.
Response Composition Form: Multi-line textarea with placeholder 'Write a courteous response, thank the client, and address any feedback...', minimum 5 characters constraint, and live character counter (X / 1000 characters).
Action Buttons: Secondary 'Cancel' button to discard and primary 'Send Response' button (emerald styling) to submit reply.
Loading State: Displays spinner and disabled button state ('Sending...') during API submission.
Empty / Error State: Displays inline error alert if reply content is under 5 characters, contains profanity, or if review has already been replied to.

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
| message | Human-readable confirmation message. |
| id | Unique UUID of the updated review record. |
| replyComment | Saved official trainer response text. |
| hasReply | Boolean flag confirming review has a reply (true). |
| updatedAt | ISO 8601 timestamp when the response was persisted. |


---

# 3.46.4 Function: Update My Review

## 3.46.4.1 Function Description
Interface: Web Trainer Portal - Edit Response Modal (/trainer/reviews) (UC-46.4)

## 3.46.4.2 Screen Layout

Figure 3.46.4.1: Trainer Edit Response Modal Interface

Header & Client Context: Modal title 'Edit Your Response' with pencil icon, subtitle, member avatar, full name, member code badge, and star rating.
Member Feedback Summary: Visual preview of member's original feedback text and submitted date.
Edit Response Textarea: Multi-line text field pre-populated with trainer's existing response text, character counter (X / 1000 characters), and professional guideline helper text.
Action Buttons: Secondary 'Cancel' button to discard edits and primary 'Update Response' button (emerald background) to save revisions.
Loading State: Displays spinner animation and disabled state on 'Update Response' button during submission.
Empty / Error State: Displays inline error alert if response is under 5 characters, contains profanity, or if review is unreplied.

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

# 3.52.1 Function: View Gym Reviews List

## 3.52.1.1 Function Description
Interface: Web Management Portal - Gym Reviews Management Console (/admin/blog-reviews) (UC-52.1)

## 3.52.1.2 Screen Layout

Figure 52.1.1: Staff Gym Reviews & Moderation Console

Tab Navigation Bar: Multi-tab navigation control ('Articles & News', 'Gym Reviews', 'Trainer Reviews') with real-time numeric badges.
KPI Summary Cards Row: Four summary metric tiles showing Total Reviews, Average Facility Score (e.g., '★ 4.9'), Unreplied Reviews count (amber highlight), and Total Responded.
Search & Filter Toolbar: Search input box (by customer name, code, or comment text), star rating dropdown ('All Ratings', '5 Stars', etc.), and date range pickers (Start Date, End Date).
Reviews Data Table: Columns displaying Customer Profile (avatar, full name, customer code, phone), Star Rating badge, Comment Preview (with tooltip on hover), Submission Date, Response Status Badge ('Replied' in emerald, 'Pending Reply' in amber), and Action ('Details' button).
Pagination Bar: Standard pagination footer with page buttons and rows per page selector.
Loading State: Displays skeleton table rows during asynchronous data fetching and filter re-evaluations.
Empty / Error State: Displays empty graphic when no reviews match active filter criteria, or error banner with retry option on API error.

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
| message | Human-readable confirmation message. |
| totalReviews | Total count of all recorded gym reviews. |
| averageRating | Overall average rating score across the facility. |
| unrepliedCount | Number of reviews currently awaiting staff response. |
| reviews | Array of review records (id, memberName, customerCode, memberPhone, memberEmail, memberAvatar, rating, comment, replyText, status, createdAt, formattedDate). |
| page | Current page index. |
| limit | Items per page limit. |
| total | Total count of reviews matching active filters. |
| totalPages | Calculated total available pages. |


---

# 3.52.2 Function: View Gym Reviews Detail

## 3.52.2.1 Function Description
Interface: Web Management Portal - Gym Review Detail Modal (/admin/blog-reviews) (UC-52.2)

## 3.52.2.2 Screen Layout

Figure 3.52.2.1: Staff Gym Review Detail Modal

Header & Status Tag: Modal title 'Gym Review Details' with star icon, status badge ('Replied' in green or 'Pending Reply' in amber), and close button ('X').
Member Profile Card: Member avatar thumbnail, full name, member code badge ('CUS-XXXX'), gender, contact details (phone and email), and active membership package title.
Evaluation Rating & Date: Visual 5-star rating display with numeric score and localized submission date and time.
Qualitative Feedback Section: Full-text customer feedback container describing facility condition, hygiene, equipment, or staff services.
Official Response Box: Highlighted panel displaying official gym response text, responder identity, and reply timestamp (or dashed pending banner with shortcut 'Compose Reply' button if unreplied).
Modal Footer: Action button 'Close' to dismiss modal dialog.
Loading State: Displays skeleton cards while fetching review metadata from the server.
Empty / Error State: Displays error alert modal if review record is not found or has been deleted.

## 3.52.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique UUID of the gym review in URL path (Required, UUIDv4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the gym review record. |
| rating | Submitted star rating score (1 to 5). |
| comment | Complete customer evaluation text. |
| replyComment | Official management/staff reply text (nullable). |
| createdAt | ISO 8601 creation timestamp. |
| formattedDate | Localized submission date and time string. |
| status | Response status string ('Replied' or 'Pending Reply'). |
| customerName | Full name of the reviewing customer. |
| customerCode | Unique member code identifier. |
| customerEmail | Registered email address of the customer. |
| customerPhone | Registered telephone number of the customer. |
| customerAvatar | Avatar image URL of the customer account. |
| customerGender | Gender specification of the customer. |
| packageName | Name of customer's active gym package. |
| packageType | Classification of active package (e.g., 'MEMBERSHIP'). |


---

# 3.52.3 Function: Reply Gym Reviews

## 3.52.3.1 Function Description
Interface: Web Management Portal - Reply Gym Review Modal (/admin/blog-reviews) (UC-52.3)

## 3.52.3.2 Screen Layout

Figure 3.52.3.1: Staff Reply To Gym Review Modal

Header & Member Review Context: Modal title 'Reply to Member Review' with member name, star rating display (1 to 5 stars), formatted submission date, and italicized quotation of the member's qualitative review.
Official Response Composition Form: Textarea field with placeholder 'Enter official gym response message...' bound to replyComment (supporting 5 to 1000 characters).
Action Buttons: Secondary 'Cancel' button to close modal and primary 'Send Response' button (high-contrast emerald styling with send icon) to post response.
Loading State: Displays spinner icon inside 'Send Response' button during API submission.
Empty / Error State: Displays inline error alert or toast if response is empty, contains profanity, or if review is missing.

## 3.52.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff session (Required). |
| id | Unique UUID of the gym review in URL path (Required, UUIDv4 format). |
| replyComment | Official response text written on behalf of gym management (Required, string with 5 to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the gym review record. |
| replyComment | Persisted official gym response text. |
| repliedByAccountId | Account UUID of the staff member who composed the response. |
| repliedByName | Full name of the responding staff member. |
| status | Review reply lifecycle status ('Replied'). |
| updatedAt | ISO 8601 timestamp when the response was posted. |


---

# 3.52.4 Function: View Trainer Reviews List

## 3.52.4.1 Function Description
Interface: Web Management Portal - Trainer Reviews Console (/admin/blog-reviews) (UC-52.4)

## 3.52.4.2 Screen Layout

Figure 3.52.4.1: Staff Trainer Reviews & Performance Oversight Console

Tab Navigation Bar: Multi-tab navigation control ('Pending Articles', 'Gym Reviews', 'Trainer Reviews') with real-time numeric badges.
Trainer Performance Cards Grid: Horizontally scrollable row of summary cards displaying trainer avatars, coach names, 12-month quality ratings (e.g., '★ 4.9'), and total reviews counter (clicking any card filters reviews table by that trainer).
Search & Filter Controls: Keyword search box (trainer name, student name, or feedback text), trainer dropdown, star rating dropdown, and reply status dropdown ('All', 'Pending Reply', 'Replied').
Trainer Reviews Data Table: Data table with columns for Trainer Profile (avatar, name, rating), Student Profile (name, member code), Rating Score, Feedback Content (with package badge and reply preview), Submission Date, Status Badge, and Action ('Details' button).
Pagination Bar: Standard pagination footer with page buttons and rows per page selector.
Loading State: Displays skeleton rows during data loading and refresh operations.
Empty / Error State: Displays empty state placeholder when no records match filter criteria, or error banner with retry action on API error.

## 3.52.4.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| page | Page number for pagination (Optional, positive integer, default 1). |
| limit | Number of records per page (Optional, integer 1 to 50, default 10). |
| trainerId | UUID filter to retrieve reviews for a specific trainer (Optional, UUID format). |
| rating | Star rating filter (Optional, integer 1 to 5). |
| replyStatus | Filter by reply status (Optional, enum: 'ALL', 'UNREPLIED', 'REPLIED', default 'ALL'). |
| search | Keyword search string matching student name, code, trainer name, or review comment (Optional, string). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| totalReviews | Total lifetime reviews across all personal trainers. |
| averageSystemRating | Global average quality rating score across all trainers. |
| totalTrainers | Total number of trainers registered in the system. |
| unrepliedCount | Total count of trainer reviews awaiting response. |
| trainersSummary | Array of per-trainer summary objects (trainerId, trainerName, ratingAvg, totalReviews, unrepliedCount). |
| reviews | Array of review records (id, trainer, client, packageName, rating, comment, replyComment, hasReply, status, createdAt, formattedDate). |
| page | Current page index. |
| limit | Number of items per page. |
| total | Total count of matching reviews. |
| totalPages | Total number of available pages. |


---

# 3.52.5 Function: View Trainer Reviews Detail

## 3.52.5.1 Function Description
Interface: Web Management Portal - Trainer Review Detail Modal (/admin/blog-reviews) (UC-52.5)

## 3.52.5.2 Screen Layout

Figure 3.52.5.1: Staff Trainer Review Detail Modal

Header & Status Tag: Modal title 'Trainer Review Details' with shield icon, status badge ('Replied' in green or 'Pending Reply' in amber), and dismiss button ('X').
Member Profile Card (Left): Member thumbnail, name, member code badge ('CUS-XXXX'), contact details (phone and email), and enrolled package name.
Assigned Trainer Profile Card (Right): Trainer thumbnail, full name, coaching specialty, 12-month quality score ('★ 4.9 / 5.0'), and contact information.
Evaluation Rating & Date: Star rating graphical presentation with numeric score (X/5) and formatted submission date and time.
Member Qualitative Feedback: Structured quotation box displaying student's full written feedback text.
Official Trainer Response: Highlighted panel displaying coach's response text and reply timestamp (or dashed pending banner if not yet answered).
Modal Footer: 'Close' button to dismiss dialog.
Loading State: Displays skeleton cards while fetching review details from server.
Empty / Error State: Displays error alert banner if the review identifier is invalid or not found.

## 3.52.5.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique UUID of the trainer review record in URL path (Required, UUIDv4 format). |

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
| client | Student profile object (id, name, code, avatarUrl, phone, email). |
| trainer | Trainer profile object (id, name, specialization, avatarUrl, phone, email, qualityScore). |
| package | Enrolled training package object (id, name, type). |


---

# 3.52.6 Function: Update Gym Review

## 3.52.6.1 Function Description
Interface: Web Management Portal - Edit Customer Service Response Modal (/admin/blog-reviews) (UC-52.6)

## 3.52.6.2 Screen Layout

Figure 3.52.6.1: Staff Edit Customer Service Response Modal

Header & Original Review Context: Modal title 'Edit Customer Service Response' with original customer name, star rating icons, submission timestamp, and italicized member feedback quotation.
Response Form Textarea: Multi-line text field pre-populated with the existing gym response text, allowing staff to edit and refine the customer service response (5 to 1000 characters).
Action Buttons: Secondary 'Cancel' button to discard modifications and primary 'Update Response' button (high-contrast emerald styling with pencil icon) to save revised response.
Loading State: Displays spinner inside 'Update Response' button during API submission.
Empty / Error State: Displays inline error alert or toast if response text is under 5 characters, contains profanity, or if review is missing.

## 3.52.6.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique UUID of the gym review in URL path (Required, UUIDv4 format). |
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
- 'Approve Profile' Button: Emerald green button with checkmark icon opening approval confirmation dialog.
- 'Reject Profile' Button: Red outlined button with close icon opening rejection reason dialog.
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
Interface: Web Management Portal - Verify Certificates Queue (/admin/trainers) (UC-55.2)

## 3.55.2.2 Screen Layout

Figure 3.55.2.1: Manager Certificate Verification Interface & Decision Modal

Queue Header & Refresh Toolbar: Page section title 'Pending Certificates Queue' with pending counter badge, instruction subtitle, and manual 'Refresh' button.
Pending Credentials Table: Columns displaying Personal Trainer (avatar, full name, email), Certificate Title, Issuing Organization, Issue / Expiry Date, Status Badge ('Pending' in soft amber), and Action ('Verify' button).
Verification Modal Dialog: Modal displaying candidate profile, certificate metadata summary card, scanned document preview with full-resolution external link, and decision action controls.
Rejection Reason Textarea: Mandatory multiline input area appearing when rejection is initiated to capture feedback for the trainer.
Action Buttons: 'Approve' primary button (emerald green), 'Reject' button (soft red outline), and 'Confirm Rejection' destructive button with reason validation.
Loading State: Displays skeleton rows during queue loading and button spinner during verification submission.
Empty / Error State: Displays empty queue illustration when no certificates await review, or error toast if target certificate is already processed.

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

# 3.63 Function: Review Trainer

## 3.63.1 Function Description
Interface: Web Customer Portal - Trainer Profile & Review Modal (/trainers/[id]) (UC-63)

## 3.63.2 Screen Layout

Figure 3.63.1: Customer Review Personal Trainer Modal

Header & Coach Context: Modal title 'Review Personal Trainer' with golden star icon, target trainer name subtitle, and close button ('X').
Star Rating Selector: Interactive 5-star rating selector with hover effects and emotion labels (1: Unsatisfactory to 5: Excellent & Highly Recommended).
Qualitative Feedback Textarea: Multi-line text field with placeholder for member feedback, real-time character counter (X / 500 characters), and hard limit of 500 characters.
Action Buttons: Secondary 'Cancel' button to discard and primary 'Submit Review' button (emerald background) with loading spinner on submit.
Loading State: Displays spinner icon and disabled state on 'Submit Review' button during API submission.
Empty / Error State: Displays error toast notification if member has not completed at least 1 session with this trainer, if package is expired, if review already exists, or if content contains inappropriate language.

## 3.63.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| id | Unique UUID of the personal trainer in URL path (Required, UUIDv4 format). |
| rating | Star satisfaction rating score (Required, integer 1 to 5). |
| comment | Qualitative feedback regarding trainer expertise and conduct (Optional, string up to 500 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (201 Created). |
| message | Human-readable confirmation message. |
| reviewId | Unique UUID of the created review record. |
| rating | Star rating score recorded. |
| comment | Qualitative comment recorded. |
| createdAt | ISO 8601 creation timestamp. |
| newTrainerRatingAvg | Newly computed rolling 12-month average rating score of the trainer. |


---

# 3.64 Function: Update Gym Review

## 3.64.1 Function Description
Interface: Web Customer Portal - Gym Information & Edit Review Modal (/gym-info) (UC-64)

## 3.64.2 Screen Layout

Figure 3.64.1: Customer Edit Gym Review Modal

Header & Operational Subtitle: Modal title 'Edit Gym Review' with subtitle, edit counter badge ('Edit 1/2' or 'Edit 2/2'), and close button ('X').
Interactive Rating Component: 5-star selector pre-filled with member's current rating score, allowing adjustments from 1 to 5 stars with live rating status labels.
Qualitative Feedback Textarea: Multi-line text field pre-populated with existing review comment, supporting up to 1000 characters with a live character counter.
Action Buttons: Secondary 'Cancel' button to discard unsaved edits and primary 'Save Changes' button (emerald background) to submit revised review.
Loading State: Displays spinner icon and disabled state on 'Save Changes' button during submission.
Empty / Error State: Displays inline error alert or toast if edit limit (2 edits per active package) is exceeded, package is expired, or comment contains profanity.

## 3.64.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| id | Unique UUID of the gym review in URL path (Required, UUIDv4 format). |
| rating | Updated star satisfaction rating selected by member (Required, integer 1 to 5). |
| comment | Updated qualitative feedback detailing gym experience (Optional, string up to 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the updated gym review record. |
| rating | Updated star rating score. |
| comment | Updated qualitative feedback comment. |
| editCount | Number of times this review has been edited. |
| remainingEdits | Number of remaining edits allowed under current active package cycle. |
| updatedAt | ISO 8601 timestamp of review update. |


---

# 3.65 Function: Update Trainer Review

## 3.65.1 Function Description
Interface: Web Customer Portal - Trainer Profile & Edit Review Modal (/trainers/[id]) (UC-65)

## 3.65.2 Screen Layout

Figure 3.65.1: Customer Edit Trainer Review Modal

Header & Coach Context: Modal title 'Edit Trainer Review' with coach name subtitle, edit counter badge ('Edit 1/2' or 'Edit 2/2'), and close button ('X').
Rating Selector Component: Interactive 5-star rating selector pre-filled with the current review score, allowing adjustments from 1 to 5 stars with live rating status labels.
Detailed Feedback Textarea: Multi-line text field pre-populated with existing qualitative feedback, supporting up to 500 characters with a live character counter.
Action Buttons: Secondary 'Cancel' button to discard unsaved edits and primary 'Save Changes' button (emerald styling) to submit updated review.
Loading State: Displays spinner icon and disabled state on 'Save Changes' button during submission.
Empty / Error State: Displays inline error alert or toast if edit limit (2 edits per package cycle) is exceeded, package is expired, or comment contains profanity.

## 3.65.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| id | Unique UUID of the personal trainer in URL path (Required, UUIDv4 format). |
| reviewId | Unique UUID of the target trainer review in URL path (Required, UUIDv4 format). |
| rating | Updated star satisfaction rating selected by member (Required, integer 1 to 5). |
| comment | Updated qualitative feedback detailing training experience (Optional, string up to 500 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| reviewId | Unique UUID of the updated review record. |
| trainerId | Unique UUID of the personal trainer. |
| packageName | Associated training package title. |
| rating | Updated star rating score. |
| comment | Updated qualitative feedback comment. |
| newTrainerRatingAvg | Newly computed rolling 12-month average rating score of the trainer. |
| editCount | Number of times this review has been edited. |
| remainingEdits | Number of remaining edits allowed under current active package cycle. |
| updatedAt | ISO 8601 timestamp of review update. |
