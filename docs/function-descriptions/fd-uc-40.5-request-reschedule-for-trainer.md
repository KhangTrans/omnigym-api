# FUNCTION DESCRIPTION: UC-40.5 REQUEST RESCHEDULE FOR TRAINER

## 1. Overview
- **Function Code:** `UC-40.5`
- **Function Name:** Request Reschedule For Trainer
- **Module:** Personal Training & Schedule Management (`workout-plans`)
- **Actor:** Trainer (`Role.TRAINER`)
- **Business Rules:** `BR-042` (Session Rescheduling Policy - at least 4 hours advance notice, within package validity, no conflicts), `BR-043` (Late Cancellation / Reschedule Classification).

## 2. Technical Architecture & Data Flow
1. **API Endpoint:**
   - **Method:** `POST`
   - **Route:** `/api/workout-plans/sessions/:sessionId/trainer-reschedule-request`
   - **Guard:** `JwtAuthGuard`, `RolesGuard` (`Role.TRAINER`)
2. **DTO & Validation (`RequestRescheduleDto`):**
   - `proposedStartTime`: Valid ISO 8601 string, must be > `Date.now()`, != current `session.startTime`, and >= 4 hours from current timestamp.
   - `reason`: String between 5 and 255 characters.
3. **Business Logic Verification (`WorkoutPlansService.trainerRequestRescheduleSession`):**
   - Resolve trainer entity from `userId` (`sub` claim).
   - Ensure target session exists, belongs to the trainer (`session.trn_id === trainer.id`), and status is `SCHEDULED`.
   - Ensure current session start time is at least 4 hours ahead of `Date.now()` (BR-042/BR-043).
   - Verify proposed slot does not exceed active package end date (`customer_packages.end_date`).
   - Verify proposed date does not conflict with trainer's approved days off (`trainer_day_offs`).
   - Check slot overlap conflict with other scheduled sessions of the trainer (`workout_sessions`).
   - Check slot overlap conflict with other scheduled sessions of the customer (`workout_sessions`).
4. **Data Persistence:**
   - Update `workout_sessions` setting `reschedule_time = proposedStartTime` and `reschedule_reason = reason`.

## 3. Request & Response Payload Contract
### Request Body:
```json
{
  "proposedStartTime": "2026-11-05T09:00:00.000Z",
  "reason": "Sudden medical appointment requires shifting session slot."
}
```

### Response Body (200 OK):
```json
{
  "statusCode": 200,
  "message": "Reschedule proposal submitted to customer successfully.",
  "data": {
    "sessionId": "c2b6f1e8-789a-4123-8bc1-123456789abc",
    "currentStartTime": "2026-11-04T09:00:00.000Z",
    "proposedStartTime": "2026-11-05T09:00:00.000Z",
    "reason": "Sudden medical appointment requires shifting session slot.",
    "status": "SCHEDULED",
    "customerName": "Nguyen Van A",
    "requestedAt": "2026-11-02T10:00:00.000Z"
  }
}
```

## 4. UI Specification
The reschedule request trigger is integrated directly into the Trainer Schedule Calendar:
1. **Trainer Calendar Session Detail Modal (`SessionDetailModal.tsx`):**
   - A dedicated **"Request Reschedule"** button displayed in the action bar for sessions with `SCHEDULED` status that do not already have a pending client reschedule.
   - If a client has already requested a reschedule on this session (`session.rescheduleTime`), the "Request Reschedule" button is hidden and replaced by the pending request review banner.
2. **Reschedule Proposal Dialog (`TrainerRescheduleModal.tsx`):**
   - Opened as a modal dialog when the trainer clicks "Request Reschedule".
   - Provides date picker, start time picker, and explanation textarea.
   - Performs instant client-side validation against past dates, same slot, and the 4-hour advance threshold.
3. **Visual Feedback:**
   - Upon successful submission, triggers toast alert and auto-refreshes calendar data via SWR `mutate()`.
