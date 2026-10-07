# 3.16.2 Function: View Profile (UC-16.2)

## 3.16.2.1 Function Description
- **Primary Actor:** Customer, Staff, Manager, Admin
- **Interface:** 
  - Member / Customer Profile Screen (`/profile`): Web portal interface for Customers and Trainers to view personal information, workout metrics, and registered contact records.
  - Administration / Staff Profile Screen (`/admin/profile`): Internal management interface for Staff, Managers, and Admins displaying personnel identification cards, staff code (`staffCode`), manager code (`managerCode`), account role, and shift details.
- **Data Processing Overview:**
  - Receive request to view user profile from the client along with the JWT Bearer Token in the HTTP Authorization header.
  - Middleware / Guard decodes and validates digital signature, integrity, and expiration of the Access Token to extract the authenticated user identifier (`userId`).
  - System queries the database to retrieve the corresponding account record (`prisma.account.findUnique`), including all ISA role subtype relations (`customers`, `staff`, `trainers`, `managers`, `system_admins`).
  - Verify account existence and operational status:
    - If the user record is not found in the database, throw `NotFoundException` (HTTP 404).
    - If the account is locked or deactivated (`status = LOCKED`), throw `UnauthorizedException` (HTTP 401) to terminate unauthorized access.
  - Extract common baseline profile data via `extractAccountInfo` (`id`, `email`, `phone`, `fullName`, `avatarUrl`, `status`, `createdAt`, `role`, `roles`, identifier codes).
  - Extract role-specific business attributes based on user type:
    - **Customer:** Gender (`gender`), Date of Birth (`dob`), Address (`address`), Health Notes (`health_notes`), Customer Code (`customerCode`).
    - **Staff:** Staff Code (`staffCode`).
    - **Manager:** Manager Code (`managerCode`).
    - **Trainer:** Specialization (`specialization`), Practical Experience Years (`experience_years`), Narrative Biography (`bio`), Average Rating (`ratingAvg`), Approval Status (`approval_status`).
  - Fallback avatar placeholder handling (Alternative Flow AF-1): If the user has not uploaded a personal photo (`avatarUrl` is null), the client renders an appropriate fallback placeholder icon or initials avatar.
  - Return HTTP 200 OK response with a confirmation message and detailed `profile` object for frontend rendering.

## 3.16.2.2 Screen Layout

### 1. Member / Customer Profile Screen (`/profile`)

*Figure 16.2a: Member Profile View Screen*

The interface consists of a profile header banner and a Personal Information tab arranged in cards and a 2-column responsive grid:

- **Profile Header Banner:** Displays user avatar, full legal name, verified email badge, and primary residential address.
- **Avatar Frame:** Circular avatar preview (retrieved from Cloudinary). If unpopulated, renders a fallback placeholder based on initials or generic user icon.
- **Full Name:** Text field displaying full name recorded in the system.
- **Email Address:** Text field displaying login email address with "VERIFIED" badge.
- **Phone Number:** Text field displaying personal contact telephone number.
- **Date of Birth:** Text field displaying date of birth in DD/MM/YYYY format.
- **Gender:** Text field displaying gender (`Male` / `Female`).
- **Address:** Text field displaying current residential or mailing address.
- **Health Notes:** Multiline text display showing medical history or physical notes provided by the member.
- **Account Status:** Status badge indicating active membership status.
- **Loading Skeleton State:** Animated pulsing skeleton placeholder displayed while fetching server data.

---

### 2. Administration / Staff Profile Screen (`/admin/profile`)

*Figure 16.2b: Staff Administration Profile View Screen*

Dedicated staff management interface within the OmniGym admin dashboard:

- **Staff Identity Card (Header Banner):** Displays staff photo, employee name, role title ("Receptionist" / "Facility Manager" / "System Admin"), Staff Code (`staffCode`), Manager Code (`managerCode`), verified email, and contact phone.
- **Personnel Identifier Code:** Read-only field displaying the unique employee code within the facility.
- **Role & Permissions:** Badge indicating the staff responsibility tier within the system.
- **Official Email & Phone Number:** Contact details used for duty schedules and administration.
- **Joined Date:** Timestamp indicating account creation date.
- **Operational Status:** Status badge indicating active employee account state.

## 3.16.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token sent in the HTTP Request Header to authenticate active session. |

*(Note: Endpoint `GET /api/auth/profile` is a read-only query containing no Request Body or URL query parameters).*

### Validation Rules

- **Active Session Rule (EX-02):** Must provide a valid, well-formed, unexpired JWT Access Token with valid cryptographic signature.
- **Account Existence Check (EX-01):** The user record corresponding to `userId` must exist in the database `accounts` table.
- **Account Status Rule (BR-076):** Account status must be `ACTIVE`. If locked or inactive (`LOCKED`), system rejects access and revokes session.
- **Data Privacy Rule (BR-083):** Strict security compliance; never return `passwordHash` or sensitive authentication secrets in the client payload.
- **Scope Authorization Rule (BR-080):** Users can only extract and inspect their own profile data authenticated through the JWT token.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `message` | Success confirmation message ("Personal profile retrieved successfully.") |
| `profile` | Detailed user profile object |
| `profile.id` | Unique account UUID |
| `profile.email` | Account email address |
| `profile.phone` | Contact telephone number |
| `profile.fullName` | Full name of the user |
| `profile.avatarUrl` | Cloud image URL of personal avatar (or null) |
| `profile.role` | Primary account role (CUSTOMER, STAFF, TRAINER, MANAGER, SYSTEM_ADMIN) |
| `profile.status` | Operational account status (ACTIVE, LOCKED) |
| `profile.createdAt` | Timestamp of account provisioning |
| `profile.gender` | Gender (for Customer: MALE, FEMALE) |
| `profile.dob` | Date of birth (for Customer, YYYY-MM-DD format) |
| `profile.address` | Residential address (for Customer) |
| `profile.health_notes` | Health notes and physical considerations (for Customer) |
| `profile.customerCode` | Unique customer membership code (for Customer) |
| `profile.staffCode` | Employee staff identifier (for Staff) |
| `profile.managerCode` | Manager identifier (for Manager) |
| `profile.specialization` | Coaching specialization (for Trainer) |
| `profile.bio` | Narrative biography (for Trainer) |
| `profile.ratingAvg` | Average rating score on 5.0 scale (for Trainer) |
