# 3.47.2 Function: Log Workout Data (Trainer)

## 3.47.2.1 Function Description

- **Interface:** Web Portal Interface (Trainer Portal - Live Session Tracking Dashboard).
- **Primary Actor:** Trainer (Assigned Personal Trainer conducting a 1-on-1 workout session).
- **Data Processing Overview:**
  - **Live Performance Capture:** Allows the personal trainer to log actual lifted weights (kg), completed repetitions, and set completion status in real time during an interactive 1-on-1 training session (UC-47.1).
  - **Fine-Grained Stepper Control:** Supports ergonomic 0.5 kg increment/decrement steppers for weight (matching standard gym fractional plates and dumbbells) and 1-rep steppers for repetitions, with direct numeric input available for large adjustments.
  - **Smart Rest Timer & Visual Alert:** Automatically initializes and triggers a countdown Rest Timer upon completing each set based on the prescribed `rest_seconds` of the exercise. Offers quick-extension chips (`+30s`, `+60s`) and custom second input. Triggers an eye-catching emerald visual banner (*"Rest time is up! Ready for the next set!"*) at `00:00` without disturbing gym ambient sound.
  - **Real-Time Cumulative Metrics (BR-037):** Continuously calculates total volume ($$\text{Volume} = \sum (\text{Actual Reps} \times \text{Actual Weight})$$) across all sets marked as completed (`is_completed = true`) and dynamically estimates caloric expenditure based on training volume and set intensity.
  - **Strict Session Data Immutability (Security & Anti-Fraud Enhancement):** Personal trainers are strictly restricted to logging or modifying sets **only while the session is active/in progress**. Once the trainer clicks *"End Session"* and proceeds to student QR/OTP verification (UC-32), the session transitions to `COMPLETED`. At this point, the workout logs become **permanently immutable (hard-locked)**. No backdating or subsequent alterations are permitted, ensuring total data integrity and transparent performance tracking.
  - **Atomic Persistence:** Commits all set logs, Rate of Perceived Exertion (RPE 1-10), and trainer observation notes atomically within a PostgreSQL transaction (`this.prisma.$transaction`).

---

## 3.47.2.2 Screen Layout

*Figure 47.2: Trainer Live Session & Workout Data Logging Screen*

The screen is structured as an interactive real-time dashboard with high visual contrast (dark background `#0c1424` accented with OmniGym signature emerald green `emerald-400`/`emerald-500`):

1. **Header Action Bar:**
   - **Page Title & Student Name:** Displays live tracking status and student full name.
   - **Pause/Resume Timer Button:** Toggles the session live stopwatch without timer drift.
   - **Save Logs Button:** Persists intermediate set data and trainer notes to the database with a loading spinner.
   - **End Session Button:** Saves all logged sets atomically and redirects directly to the QR/OTP verification screen (`/trainer/sessions/[id]/verify`).

2. **Top Metric Cards (KPI Row):**
   - **Elapsed Time Card:** Displays active session duration in `mm:ss` format with live running/paused indicators.
   - **Set Progress Card:** Displays `Completed Sets / Total Prescribed Sets` and completion percentage.
   - **Total Volume Card (BR-037):** Live odometer calculating cumulative weight lifted in kilograms.
   - **Estimated Calories Card (BR-037):** Real-time calculated energetic expenditure in kcal.
   - **Current Movement Card:** Name and target muscle group of the currently selected exercise.

3. **Left Sidebar (Exercise Routine Navigation):**
   - Lists all prescribed exercises for the session's training day.
   - Each item displays the movement name, target sets/reps, completion badge (`✓` when all sets are done), and active selection highlight.

4. **Right Main Panel (Active Exercise & Performance Logging):**
   - **Smart Rest Interval Timer:**
     - Large countdown clock displaying remaining rest time (`mm:ss`).
     - Dynamic progress bar showing elapsed rest proportion.
     - Pause/Resume and Reset controls.
     - Quick extension chips: `+30s` and `+60s`.
     - Custom extension input field (`+ Sec`) with an `Add` button.
     - **Visual Alert Banner:** Prominent emerald alert (*"🔔 Rest time is up! Ready for the next set!"*) that triggers at `00:00`.
   - **Exercise Set Rows Table:**
     - **Set Column:** Sequential set indicator.
     - **Weight Stepper:** Decrement `[ - ]` and increment `[ + ]` buttons with `0.5 kg` step, centered numeric input, and `kg` unit tag.
     - **Reps Stepper:** Decrement `[ - ]` and increment `[ + ]` buttons with `1 rep` step, centered numeric input, and `reps` unit tag.
     - **Set Volume Column:** Live computed product of $$(\text{Weight} \times \text{Reps})$$.
     - **Status / Done Button:** Toggles completion state. Marking done turns the button bright emerald (`✓ Done`) and starts the countdown Rest Timer.
   - **Session Exertion Rating (RPE):**
     - Interactive rating selector with chips from 1 to 10 (Rate of Perceived Exertion).
   - **Trainer Notes & Observations:**
     - Textarea allowing up to 500 characters for form corrections, posture feedback, and fatigue notes.

---

## 3.47.2.3 Function Details

### Input Data

| Data Name | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `sessionId` | `string` (UUID v4) | Required, Valid UUID v4 | Identifier of the target workout session. |
| `sets` | `LogSetDetailDto[]` | Required, Array | Collection of set execution metrics for the session. |
| `sets[].pldId` | `string` (UUID v4) | Required, Valid UUID v4 | Identifier of the workout plan detail record. |
| `sets[].setNumber` | `number` (Int) | Required, $1 \le \text{setNumber} \le 20$ | Sequential set index within the exercise. |
| `sets[].actualWeightKg` | `number` (Decimal) | Required, $0 \le \text{actualWeightKg} \le 300$ | Actual lifted load in kilograms (supports 0.5 kg increments). |
| `sets[].actualReps` | `number` (Int) | Required, $1 \le \text{actualReps} \le 50$ | Actual repetitions completed. |
| `sets[].isCompleted` | `boolean` | Required | Set completion status flag. |
| `rpeScore` | `number` (Int) | Optional, $1 \le \text{rpeScore} \le 10$ | Overall Rate of Perceived Exertion for the session. |
| `sessionNotes` | `string` | Optional, $\le 500$ chars | Trainer qualitative observations and form feedback. |

### Validation Rules

1. **Authentication & Authorization (Role Guard):**
   - The caller must possess the `TRAINER` role and hold an active, valid JWT token.
   - The workout session's `trn_id` must match the authenticated trainer's ID (`session.trn_id === trainer.id`). If unauthorized, throws `ForbiddenException (403)`.
2. **Session Status & Immutability Lock:**
   - If the session status is `COMPLETED`, `CANCELLED`, or `RESCHEDULED`, the system strictly blocks any update and throws `BadRequestException (400)` with message: *"This workout session has already been completed or is no longer valid. Logs cannot be modified."*
3. **DTO Syntax & Metric Range Validation:**
   - `pldId` must be a valid UUID v4 string.
   - `setNumber` must be an integer between 1 and 20.
   - `actualWeightKg` must be a non-negative number not exceeding 300 kg.
   - `actualReps` must be an integer between 1 and 50.
   - `rpeScore` (if provided) must be an integer between 1 and 10.
   - `sessionNotes` (if provided) must not exceed 500 characters.
4. **Volume & Calorie Computation (BR-037):**
   - $$\text{TotalVolumeKg} = \sum_{s \in \text{completedSets}} (\text{actualWeightKg}_s \times \text{actualReps}_s)$$
   - $$\text{EstimatedCalories} = \text{round}(\text{TotalVolumeKg} \times 0.045 + |\text{completedSets}| \times 10)$$ (fallback: $$|\text{completedSets}| \times 15$$ kcal for bodyweight exercises where volume is 0).

### Output Data

| Data Name | Type | Description |
| :--- | :--- | :--- |
| `sessionId` | `string` (UUID v4) | Identifier of the workout session. |
| `status` | `string` | Current session status (`SCHEDULED`, etc.). |
| `totalVolumeKg` | `number` | Cumulative weight lifted in kg from completed sets (BR-037). |
| `estimatedCalories` | `number` | Estimated calories burned in kcal (BR-037). |
| `rpeScore` | `number` \| `null` | Persisted session exertion rating (1-10). |
| `sessionNotes` | `string` \| `null` | Persisted trainer observations. |
| `completedSetsCount` | `number` | Total number of sets marked as completed. |
| `totalSetsCount` | `number` | Total number of logged sets in this session. |
| `logs` | `WorkoutLogItemDto[]` | Array of persisted individual set log records. |
| `logs[].wlogId` | `string` (UUID v4) | Unique identifier of the workout log entry. |
| `logs[].pldId` | `string` (UUID v4) | Associated workout plan detail identifier. |
| `logs[].exerciseName` | `string` | Resolved exercise name for display. |
| `logs[].muscleGroup` | `string` | Target muscle group. |
| `logs[].setNumber` | `number` | Set index (1-20). |
| `logs[].actualWeightKg` | `number` | Final recorded weight in kg. |
| `logs[].actualReps` | `number` | Final recorded repetitions. |
| `logs[].isCompleted` | `boolean` | Completion indicator. |
