# 3.25 Function: Request Reschedule For Customer (UC-25)

## 3.25.1 Function Description

- **Primary Actor:** Customer
- **Secondary Actors:** Trainer
- **Interface:** Web Modal (`/luyen-tap` -> Modal "Request Session Reschedule").
- **Data Processing Overview:**
  - **Receive:** Accept customer reschedule request (`POST /api/workout-plans/sessions/:sessionId/reschedule-request`) accompanied by JWT Bearer Token in `Authorization` header, target session identifier `:sessionId` in URL route parameter, and JSON body conforming to `RequestRescheduleDto` (`proposedStartTime`, `reason`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard` (`CUSTOMER`). If token is invalid or missing, return HTTP 401 `UnauthorizedException`; if role is unauthorized, return HTTP 403 `ForbiddenException`.
  - **Verify Ownership & Session Status:** Query `workout_sessions` by `sess_id = :sessionId` and ensure `cus_id = :customerId`. If not found, return HTTP 404 `NotFoundException` (EX-01); if session status is not `SCHEDULED`, return HTTP 400 `BadRequestException` (EX-02).
  - **Enforce 4-Hour Advance Notice Threshold (BR-042, BR-043):** Calculate time difference between current timestamp and `startTime`. If difference is less than 4 hours, reject request with HTTP 400 `BadRequestException` ("Rescheduling is only permitted at least 4 hours prior to session start time.") (EX-04).
  - **Validate Proposed Slot & Package Window:** Verify that `proposedStartTime` is in the future, distinct from the current session time, at least 4 hours from current time, and within package validity (`customer_packages.end_date`). If past, duplicate, under 4 hours, or expired, return HTTP 400 `BadRequestException` (EX-03, EX-05).
  - **Detect Scheduling Conflicts:** Query `workout_sessions` to verify that neither the Trainer nor the Customer has overlapping sessions (`SCHEDULED` or `RESCHEDULED`) during the proposed time window. If a conflict exists, return HTTP 409 `ConflictException` (EX-06).
  - **Persist Reschedule Request:** Update `workout_sessions` setting `reschedule_time = :proposedStartTime` and `reschedule_reason = :reason`.
  - **Return Response:** Return HTTP 200 OK with confirmation payload containing session ID, proposed start time, reason, and assigned trainer name.

---

## 3.25.2 Screen Layout

*Figure 25: Customer Reschedule Request Modal Screen*

The reschedule request modal dialog is triggered when a Customer clicks "Request Reschedule" from the Session Detail Modal on the training schedule calendar (`/luyen-tap`):

- **Modal Header:**
  - Title: "Request Session Reschedule" with clock icon (`Clock`).
  - Subtitle: "Submit a reschedule proposal to Trainer [Trainer Name]".
  - Close button: "✕" button to dismiss dialog.
- **Current Session Summary Card:**
  - Displays workout plan name, current session date, day label, and time slot (`07:00 – 08:30`).
- **Reschedule Request Form:**
  - **Proposed New Date:** Date picker input (`input[type="date"]`) with minimum constraint set to current date.
  - **Proposed Start Time:** Time picker input (`input[type="time"]`) constrained between gym operating hours (`06:00` to `21:00`).
  - **Reason for Reschedule:** Multi-line text field (`textarea`) requesting reason explanation (5 to 255 characters).
- **Policy Notice Box:**
  - Amber banner highlighting **BR-042 & BR-043**: "Reschedule Policy: Requests must be submitted at least 4 hours before session start time and within package validity. Your Trainer will review available slots and process your request."
- **Action Buttons:**
  - **Cancel Button:** Dismisses modal and preserves original session.
  - **Submit Request Button:** Primary button with submit handler or spinning loader indicator (`Loader2`) during network processing.

---

## 3.25.3 Function Details

- **Input Data**

| Data Name | Description |
|---|---|
| `sessionId` | Unique workout session identifier (UUID) passed via URL path parameter (`params`). |
| `proposedStartTime` | Proposed new session start time in ISO 8601 format passed in JSON body. |
| `reason` | Explanation text for the reschedule request (5 to 255 characters) passed in JSON body. |
| `Authorization` | JWT access token in `Bearer <token>` format, containing customer `sub` (Account UUID). |

- **Validation Rules**

- `sessionId` must be a valid UUID; returns HTTP 404 `NotFoundException` if session does not exist or does not belong to the authenticated customer.
- Session must be in `SCHEDULED` status; returns HTTP 400 `BadRequestException` if already completed or cancelled.
- Current time must be at least 4 hours prior to scheduled `startTime` (BR-042, BR-043); returns HTTP 400 `BadRequestException` if under 4 hours.
- `proposedStartTime` must be a valid ISO 8601 timestamp in the future, distinct from the current session time, at least 4 hours from the current time, and within package validity; returns HTTP 400 `BadRequestException` if past, identical to current slot, under 4 hours, or expired.
- Proposed time slot must not conflict with existing schedules of either the Trainer or the Customer; returns HTTP 409 `ConflictException`.
- `reason` must not be blank and must contain between 5 and 255 characters; returns HTTP 400 `BadRequestException` if invalid.

- **Output Data**

| Data Name | Description |
|---|---|
| `statusCode` | HTTP status code (200). |
| `message` | Success confirmation message ("Reschedule request submitted to trainer successfully."). |
| `data` | Object containing updated reschedule details (`sessionId`, `currentStartTime`, `proposedStartTime`, `reason`, `status`, `trainerName`, `requestedAt`). |
