# 3.43.1 Function: Update Trainer Profile (UC-43.1)

## 3.43.1.1 Function Description

- **Interface:** Web Page (`/trainer/profile/edit`) — Trainer Profile Edit Screen.
- **Data Processing Overview:**
  - Receive: Accept trainer profile update request (`PATCH /api/trainers/profile`) along with JWT Bearer Token in `Authorization` header and payload `UpdateTrainerProfileDto`.
  - Validate: Authenticate active session via `JwtAuthGuard`, verify role access via `RolesGuard` (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`), and extract user identifier `userId` (`sub`) from token payload.
  - Check Existence: Check existence of the trainer profile record in the `trainers` table by `userId`. If not found, return HTTP 404 `NotFoundException` (EX-01).
  - Check Uniqueness: If a new phone number (`phone`) is provided, normalize and verify uniqueness against the `accounts` table. If already in use by another account, throw HTTP 409 `ConflictException`.
  - Upload Media: If avatar field (`avatarUrl`) contains Base64 Data URI image string, upload it to Cloudinary under `omnigym/avatars` folder to obtain a secure URL.
  - Enforce Identity Protection (BR-015): National citizen identification data (Citizen ID number, front photo, back photo) verified via biometric eKYC is locked against arbitrary modification and ignored during general profile updates.
  - Update & Persist: Execute atomic transaction (`prisma.$transaction`) synchronously updating the `accounts` table (`fullName`, `phone`, `avatarUrl`) and `trainers` table (`fullName`, `specialization`, `bio`). Experience years (`experience_years`) and citizen ID details remain unchanged. If the profile was previously in `REJECTED` status, automatically transition `approval_status` to `PENDING` for re-evaluation by management.
  - Return: Query latest updated profile data, including completed coaching sessions, active clients, and verified certificates (BR-011), format into `TrainerProfileResponseDto`, and return HTTP 200 OK response.

---

## 3.43.1.2 Screen Layout

*Figure 43.1: Update Trainer Profile Screen*

The interface consists of a navigation breadcrumb header and a structured form organized into two main columns:

- **Breadcrumb Navigation:** Navigation link allowing the user to return to the profile view page (`/trainer/profile`).
- **Avatar Panel (Portrait Photograph):**
  - Circular preview container showing current avatar or fallback placeholder icon with a loading spinner.
  - "Change Photo" button: Opens local file picker dialog supporting JPG, PNG, and WEBP up to 5 MB.
- **Citizen Identification (CCCD / ID Card) Panel (Locked - BR-015):**
  - "Citizen ID Number": Displays 12-digit verified national identity number in read-only/disabled mode with green "Verified" badge.
  - "Front ID Card Image": Preview frame for front side of citizen ID in fixed view mode (cannot be overwritten).
  - "Back ID Card Image": Preview frame for back side of citizen ID in fixed view mode (cannot be overwritten).
  - Advisory note: "National citizen identification information has been verified via eKYC and cannot be modified. If you need to update legal identity details, please contact gym management."
- **Personal & Professional Info Panel:**
  - Full Legal Name (`fullName`): Required text input field, maximum 100 characters.
  - Contact Phone (`phone`): Required telephone input field, 10 digits standard mobile format.
  - Coaching Experience (`experienceYears`): Displays initial verified experience years in read-only/disabled mode to maintain management integrity.
  - Coaching Specialization (`specialization`): Text input field (e.g., "Weight Loss, Hypertrophy, Calisthenics"), maximum 100 characters.
- **Biography Panel (Coaching Philosophy & Narrative):**
  - Biography Text Area (`bio`): Multiline input allowing trainers to present coaching methods, certifications, and achievements.
- **Action Buttons:**
  - "Save Changes" (Primary Button): Submits profile updates, displaying an inline loading spinner while processing.
  - "Cancel / Back" (Secondary Button): Discards uncommitted edits and navigates back to trainer profile view.

---

## 3.43.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for trainer session authentication. |
| `fullName` | New full legal name of the Trainer. |
| `phone` | New contact phone number of the Trainer. |
| `avatarUrl` | Cloud image URL or Base64 Data URI string of the newly uploaded avatar photo. |
| `specialization` | Primary coaching focus and specialization fields. |
| `bio` | Narrative personal background, coaching philosophy, and achievements. |

### Validation Rules

- **Active Session:** Must provide a valid, unexpired JWT Bearer Token belonging to `TRAINER` (or `MANAGER`, `SYSTEM_ADMIN`).
- **Profile Existence (EX-01):** The trainer record corresponding to `userId` must exist in the database.
- **Full Name Requirement:** The `fullName` field cannot be empty, maximum length 100 characters.
- **Phone Number Format & Uniqueness:** Must adhere to Vietnamese standard mobile format (`/^(0|\+84)[3|5|7|8|9][0-9]{8}$/`) and must not duplicate any other account in the system.
- **Immutable Identity & Experience (BR-015):** Verified citizen identity records and initial coaching experience years cannot be modified through general profile edits.
- **Avatar Media Size Limit (EX-02):** Avatar image must be valid JPG, PNG, or WEBP with file size not exceeding 5 MB.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `message` | Success confirmation message ("Trainer profile updated successfully."). |
| `profile.id` | Unique UUID of the Trainer. |
| `profile.fullName` | Full name of the Trainer after update. |
| `profile.email` | Account email address (unchanged). |
| `profile.phone` | Contact phone number after update. |
| `profile.avatarUrl` | Cloud storage URL of the new avatar photo. |
| `profile.specialization` | Coaching specialization after update. |
| `profile.experienceYears` | Verified coaching experience years. |
| `profile.bio` | Narrative biography after update. |
| `profile.ratingAvg` | Average rating score on a 5.0 scale (BR-011). |
| `profile.completedSessions`| Total count of completed coaching sessions (BR-011). |
| `profile.activeClients` | Number of trainees currently under direct coaching. |
| `profile.approvalStatus` | Profile review status (`APPROVED` or `PENDING`). |
| `profile.certificates` | List of accredited certificates with verified credentials badges (BR-011). |
