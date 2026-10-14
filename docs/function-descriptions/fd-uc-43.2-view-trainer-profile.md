# 3.43.2 Function: View Trainer Profile (UC-43.2)

## 3.43.2.1 Function Description

- **Interface:** Trainer Profile Screen (`/trainer/profile`) — Web Page.
- **Data Processing Overview:**
  - Retrieve: Receive the request to view the Trainer profile (`GET /api/trainers/profile`) along with the JWT Bearer Token in the `Authorization` header.
  - Validate: Verify the active session via `JwtAuthGuard`, check role permissions via `RolesGuard` (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`), and extract `userId`.
  - Retrieve: Query the `trainers` table, linked account (`accounts`), and certificates list (`certificates`). If not found, return HTTP 404 `NotFoundException`.
  - Calculate: Count total completed coaching sessions (`status = COMPLETED` in `workoutSession`), count active clients, and fetch available PT packages (`type = PT`, `isActive = true`).
  - Filter: Round average rating `ratingAvg`, and format trainer contact and credential information for preview presentation.
  - Return: Encapsulate data into `TrainerProfileResponseDto` and return HTTP 200 OK response.
  - Render: Client interface renders comprehensive professional profile details in preview mode (View-Only).

## 3.43.2.2 Screen Layout

*Figure 43.2: View Trainer Profile Screen*

The interface renders a comprehensive professional profile view divided into cards and panels:

- **Approval Status Banner:** Alert and guidance bar displayed at the top when the profile is pending review (`PENDING`) or rejected (`REJECTED`).
- **Trainer Profile Card:** Card displaying the trainer avatar with initials, full name, primary specialization, star rating score (5 / 5.0), account approval status badge ("Verified"), edit profile button, and a highlighted stat box for "Total Completed Sessions" and "Active Trainees".
- **Citizen Identification (CCCD) Panel:** Section displaying national identity number status, preview frames for front and back images of the ID card, and an upload advisory alert.
- **Personal & Contact Info Panel:** Information grid displaying Email, Phone number, Practical experience years, Profile submission date, Active trainees count, and Completed sessions count.
- **About Me & Specialization Panel:** Text section displaying primary training specializations and a narrative summary of coaching background and philosophy.
- **Certificates & Credentials Panel:** List of professional credentials showing certificate name, issuing authority, validity period, "Verified" badge, and scan file view link.
- **Available PT Packages Panel:** Grid of published 1-on-1 personal training packages open for booking, including session count, duration, and listed price.
- **Loading State:** Loading spinner indicator displayed while awaiting data response from the server.

## 3.43.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token provided in the HTTP Request Header to authenticate the active session. |
| `userId` | Unique user identifier (`sub`), extracted from the validated JWT Access Token payload. |

### Validation Rules

- Must provide a valid, well-formed, and unexpired JWT Bearer Access Token.
- The authenticated session must belong to the `TRAINER` role (or management roles `MANAGER`, `SYSTEM_ADMIN` for auditing purposes).
- The trainer profile record corresponding to `userId` must exist in the database. If not found, the system throws an HTTP 404 error: `"Trainer profile information not found in the system (EX-01)."`.
- Only certificates with `APPROVED` status are displayed with the "Verified" badge on the public interface.
- Completed sessions metric (`completedSessions`) must be counted exclusively from workout sessions with `COMPLETED` status.
- Passwords (`passwordHash`) and sensitive authentication credentials must never be included in the response payload.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `id` | Unique identifier (UUID) of the Trainer. |
| `fullName` | Full name of the Trainer. |
| `email` | Contact email address. |
| `phone` | Contact phone number of the Trainer. |
| `avatarUrl` | Cloud storage URL of the profile avatar (or null). |
| `identityNumber` | National citizen identification number (or null). |
| `identityCardFront` | Cloud storage URL of the front ID card image (or null). |
| `identityCardBack` | Cloud storage URL of the back ID card image (or null). |
| `specialization` | Primary training specialization fields. |
| `experienceYears` | Number of years of practical coaching experience. |
| `bio` | Biographical narrative detailing personal background and training philosophy. |
| `approvalStatus` | Profile verification status (`PENDING`, `APPROVED`, `REJECTED`). |
| `ratingAvg` | Aggregate customer rating score on a 5.0 scale. |
| `completedSessions` | Total count of successfully completed coaching sessions. |
| `activeClients` | Number of trainees with currently active PT contracts. |
| `joinedDate` | Timestamp when the Trainer account was provisioned in the system. |
| `certificates` | List of professional credential objects (including `id`, `name`, `issuer`, `certificateUrl`, `issueDate`, `expiryDate`, `status`). |
| `packages` | Catalog of published PT packages open for booking (including `id`, `name`, `price`, `durationDays`, `totalSessions`). |
