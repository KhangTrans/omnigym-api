# 3.40.1 Function: Register Day Off (UC-40.1)

## 3.40.1.1 Function Description

- **Primary Actor:** Trainer (Huấn luyện viên cá nhân).
- **Secondary Actors:** Customer (Học viên).
- **Interface:** Web Console (`/trainer/days-off`).
- **Data Processing Overview:**
  - **Retrieve Current Days Off (`GET /api/trainers/me/days-off`):**
    - Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard(TRAINER)`.
    - Query `trainer_day_offs` for the authenticated trainer to identify upcoming registered day offs and historical leave entries.
    - Return HTTP 200 OK with `upcomingDayOffs` and `daysOffHistory`.
  - **Register Day Off (`POST /api/trainers/me/days-off`):**
    - Accept payload conforming to `RegisterTrainerDayOffDto` (`offDate`: YYYY-MM-DD, `reason`: optional string).
    - Validate 7-day advance notice requirement (**BR-094**): `targetDate - today >= 7 days`. If violated, throw HTTP 400 `BadRequestException` ("Day off registration must be submitted at least 7 days in advance.").
    - Validate duplicate prevention: If trainer already has an approved day off on this `offDate`, throw HTTP 409 `ConflictException`.
    - Validate conflict-free schedule (**BR-106, EX-03**): Query `workout_sessions` where `trn_id = trainer.id`, `status = 'SCHEDULED'`, and `startTime` falls within `targetDate`. If any exist, throw HTTP 409 `ConflictException` with details of conflicting client sessions.
    - Persist new record into `trainer_day_offs` with `status = APPROVED`, `off_date = targetDate`, `dayOfWeek = null`, and `reason`.
    - Automatically lock the registered date across the trainer's calendar and client booking matrices (**BR-095**).
    - Return HTTP 201 Created with registered day off details.

---

## 3.40.1.2 Screen Layout

*Figure 40.1: Trainer Day-off Registration Console*

The day-off registration console is accessed by navigating to `/trainer/days-off`:

- **Register Day Off Panel (Left Column):**
  - Section title: "Register Day Off".
  - Date picker: HTML5 date input with `min = today + 7 days` (enforcing BR-094).
  - Reason textarea: Optional note field (e.g., "Personal leave and recovery").
  - Schedule Governance Policy card: Summarizes the 7-day advance notice and session conflict rules.
  - Action button: "Register Day Off" with loading indicator.
- **Upcoming Days Off & Guidelines Panel (Right Column):**
  - Upcoming Registered Days Off card: List of active future day offs displaying date, day name, reason, and status badge.
  - Session Conflict Notice: Warning banner reminding trainers that existing booked appointments on the chosen date prevent day-off registration until rescheduled.
  - Calendar Auto-Lock Notice: Explains automatic synchronization and locking of calendar availability once approved (BR-095).

---

## 3.40.1.3 Function Details

### Input Data

| Data Name | Description |
|---|---|
| `Authorization` | JWT access token in `Bearer <token>` format, containing user `sub` (Account UUID) and `role`. |
| `offDate` | String in `YYYY-MM-DD` format; must be at least 7 days after current date. |
| `reason` | Optional explanatory reason string (maximum 255 characters). |

### Validation Rules

- The request must originate from an authenticated session with `TRAINER` role and account status `ACTIVE`; returns HTTP 401 `UnauthorizedException` or HTTP 403 `ForbiddenException`.
- `offDate` must be a valid date string in `YYYY-MM-DD` format.
- `offDate` must be $\ge 	ext{today} + 7 	ext{ days}$; earlier dates return HTTP 400 `BadRequestException` (**BR-094**).
- Duplicate registrations on the same date return HTTP 409 `ConflictException`.
- No `SCHEDULED` workout sessions may exist on the chosen date; conflicts return HTTP 409 `ConflictException` (**BR-106, EX-03**).

### Output Data

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200 or 201). |
| `message` | Success confirmation message. |
| `data.offDate` | Registered day off date string (`YYYY-MM-DD`). |
| `data.dayName` | English day of week name (e.g., "Sunday", "Monday"). |
| `data.reason` | Reason string for day off. |
| `data.status` | Approval status (`APPROVED`). |
