# 3.33 Function: Recommend Trainer

## 3.33.1 Function Description
- **Interface:** Web Customer Portal - Trainer Recommendation Screen (`/trainer-recommendation`)
- **Data Processing Overview:**
  - Authenticates the Customer via JWT Bearer Token and verifies the `CUSTOMER` role.
  - Validates the input payload: validates the goals array and a maximum budget per session of at least 10,000 VND; the UI maintains at least one selected goal.
  - Verifies prerequisite conditions: checks that the Customer exists, has a completed health assessment, and has at least 3 active weekly availability slots.
  - Retrieves active qualified Personal Trainers (`APPROVED` approval and `ACTIVE` account) and active PT packages.
  - Executes multi-stage filtering: matches trainer specialization keywords against member goals, screens tier capacity limits, filters affordable packages, and verifies weekly slot compatibility against approved trainer day-offs and scheduled sessions.
  - Computes multi-criteria utility scores (60% schedule match, 25% Bayesian rating average, 15% budget efficiency), sorts by rounded score descending, and selects up to 3 candidates.
  - Returns recommended trainer list with score breakdowns, optimal package details, and suggested weekly slots.

---

## 3.33.2 Screen Layout

*Figure 3.33.1: Customer Trainer Recommendation & Matching Screen*

A two-step wizard screen utilizing OmniGym's dark theme (Emerald Green brand identity), comprising a criteria configuration block and a recommendation results block:

- **Primary Fitness Goals Selector:** Two-column grid containing multi-select fitness goal cards (Fat Loss, Muscle Gain, Strength, Endurance, Rehabilitation); selected cards are highlighted with Emerald border and background (`emerald-500/10`).
- **Maximum Budget Per Session Selector:**
  - Preset quick-select buttons: 250,000 VND, 350,000 VND, 500,000 VND, 700,000 VND.
  - Custom Budget input field: Allows entering arbitrary custom budget (minimum 10,000 VND).
  - Real-time formatted budget label (`xxx,xxx VND / session`).
- **Schedule Protection Notice:** Informational notice explaining the comparison of member availability with trainer schedules.
- **Find Matching Trainers Button:** Primary action button in Emerald Green to initiate matching and scoring; displays spinning loader and disabled state while analyzing.
- **Top Recommended Trainers Result Section:**
  - Result header displaying candidate count (up to 3) with a "1-on-1 PT Optimized" badge.
  - "Change Criteria" button (Secondary Action): Returns to the criteria configuration form while retaining previous selections.
  - Trainer Result Card (`TrainerRecommendationResultCard`): Displays avatar, full name, trainer tier, star rating, active client count, multi-criteria score breakdown bars (Schedule, Rating, Price, Final Score), optimal PT package with per-session price, and up to 3 suggested weekly slots.
- **Empty State Container:** Centered notification block shown when no trainer satisfies all constraints, including an "Adjust Budget or Criteria" button.

---

## 3.33.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| goals | Array of desired fitness goals (Required, enum array: `FAT_LOSS`, `MUSCLE_GAIN`, `STRENGTH`, `ENDURANCE`, `REHABILITATION`). |
| maxBudgetPerSession | Maximum budget per 1-on-1 session in VND (Required, positive number, minimum 10,000 VND). |

### Validation Rules
- **Rule 1 (Goals Required):** The UI maintains at least one selection. The backend validates that `goals` is an array of valid enum values, but does not enforce a non-empty array.
- **Rule 2 (Minimum Budget):** `maxBudgetPerSession` must be a valid number of at least 10,000 VND.
- **Rule 3 (Health Assessment Prerequisite):** Member must complete the initial health assessment before requesting trainer recommendations.
- **Rule 4 (Availability Slots Minimum):** Member must configure at least 3 active weekly availability slots in their profile.

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP status code (200 OK). |
| message | Human-readable response message ("Top recommended trainers retrieved successfully."). |
| totalMatches | Total number of recommended trainers (0 to 3). |
| data | Array of recommended trainer items (`RecommendedTrainerItemDto[]`); the fields below describe each item. |
| trainerId | Unique trainer identifier (UUID). |
| fullName | Trainer full name. |
| avatarUrl | Trainer avatar image URL (or null). |
| trainerTier | Professional tier (`JUNIOR`, `SENIOR`, `MASTER`). |
| specialization | Trainer specialization summary. |
| matchedGoals | List of matched goals based on member criteria. |
| rating | Average star rating (1.0 to 5.0). |
| reviewCount | Total number of reviews received. |
| activeClients | Current number of active clients. |
| maxClients | Maximum client capacity allowed for trainer tier. |
| recommendedPackage | Optimal PT package details (packageId, packageName, totalSessions, durationDays, totalPrice, pricePerSession). |
| scheduleMatchDetails | Schedule compatibility details (compatibleSlotsCount and up to 3 suggestedSlots). |
| scores | Multi-criteria score breakdown (scheduleScore 60%, ratingScore 25%, priceScore 15%, finalScore). |
