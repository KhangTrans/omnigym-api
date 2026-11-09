# 3.40.6 Function: Delete Register Weekly Day Off (UC-40.6)

## 3.40.6.1 Function Description

- **Primary Actor:** Trainer (Huấn luyện viên cá nhân).
- **Secondary Actors:** Customer (Học viên).
- **Interface:** Web Console (`/trainer/days-off`).
- **Data Processing Overview:**
  - **Cancel Registered Day Off (`DELETE /api/trainers/me/days-off/:id`):**
    - Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard(TRAINER)`.
    - Enforce 12-hour advance cancellation rule (**BR-043**): Compute hours remaining before the scheduled date begins (`off_date 00:00:00 - now`). If less than 12 hours or in the past, throw HTTP 400 `BadRequestException` ("Cannot cancel a day off within 12 hours of the scheduled date or after it has started.").
    - Execute deletion: Delete the target record from `trainer_day_offs`.
    - Schedule Reopening: Reopen trainer's working availability on that date across the public calendar, client booking matrices, and AI generators.
    - Return HTTP 200 OK with success confirmation message.

---

## 3.40.6.2 Screen Layout

*Figure 40.6: Trainer Days-Off Management Console - Cancel Day Off*

The day-off management interface is located at `/trainer/days-off`:

- **Upcoming Registered Days Off Panel:**
  - Section title: "Upcoming Registered Days Off".
  - Day off card items: Each item displays:
    - Registered Date: Date string (YYYY-MM-DD) with English day-of-week indicator.
    - Status Badge: Green badge indicating `APPROVED`.
    - Reason: Note entered during registration (or default text).
    - **Cancel Button (Action):** Rendered as a red outline button with trash icon and label "Cancel" for day offs occurring in $\ge 12$ hours. Clicking triggers the confirmation modal.
    - **Locked Badge (Disabled State):** Rendered as a gray badge labeled "Locked (< 12h)" when the day off starts within 12 hours, informing the trainer that cancellation is locked per gym policy.
- **Confirmation Modal (In-App Dialog):**
  - Section title: "Cancel Day Off Confirmation".
  - Warning banner icon: Red warning icon indicating cancellation impact.
  - Descriptive text: Displays target day off date and explains that the working calendar and client booking availability will be reopened immediately.
  - Action buttons:
    - "Keep Day Off": Outline button to dismiss the modal without making changes.
    - "Confirm Cancel": Red danger button triggering `DELETE /api/trainers/me/days-off/:id` with loading spinner.
- **Schedule Protection Guidelines Card:**
  - Day-off Cancellation Policy note: Outlines the 12-hour cancellation rule and operational protection stability (**BR-043**).

---

## 3.40.6.3 Function Details

### Input Data

| Data Name | Description |
|---|---|
| `Authorization` | JWT access token in `Bearer <token>` format, containing user `sub` (Account UUID) and `role`. |
| `id` | Path parameter representing the UUID of the target day off record (`tdo_id`). |

### Validation Rules

- Request must be authenticated with `TRAINER` role and account status `ACTIVE`; returns HTTP 401 `UnauthorizedException` or HTTP 403 `ForbiddenException`.
- Cancellation must occur at least 12 hours prior to the date's start time (`off_date 00:00`); requests submitted within 12 hours or after date commencement return HTTP 400 `BadRequestException` (**BR-043**).

### Output Data

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200). |
| `message` | Confirmation text: "Day off cancelled successfully. Working schedule has been reopened." |
