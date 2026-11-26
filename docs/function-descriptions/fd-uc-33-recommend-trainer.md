# 3.33 Function: Recommend Trainer (UC-33)

## 3.33.1 Function Description
- **Interface:** Web Customer Portal - Personal Trainer Recommendation Page (`/trainer-recommendation`) (UC-33)

---

## 3.33.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.33.1: Personal Trainer Recommendation Criteria Configuration Screen*

- **Header & Section Overview:** Page title 'Personal Trainer Recommendation' accompanied by explanatory guidance text.
- **All Trainers Navigation Button:** Secondary action button with back arrow returning to the general trainer directory (`/trainers`).
- **Primary Fitness Goals Selector:** Multi-select card grid containing predefined training objectives (Fat Loss & Weight Control, Muscle Gain & Hypertrophy, Strength & Power, Endurance & Stamina, Rehabilitation & Posture) highlighted with emerald styling when selected.
- **Maximum Budget Per Session Selector:**
  - Quick-preset monetary buttons: 250,000 VND, 350,000 VND, 500,000 VND, 700,000 VND.
  - Custom Budget Input Field: Numeric input allowing entry of an arbitrary budget per 1-on-1 session (minimum 10,000 VND).
  - Dynamic Formatted Budget Display: Real-time formatted currency indicator (`xxx,xxx VND / session`).
- **Schedule Protection Notice:** Informational notice explaining automatic cross-checking between member weekly availability and trainer schedules.
- **Find Matching Trainers Button:** High-contrast emerald primary action button initiating candidate filtering and scoring.
- **Loading State:** Disabled button with spinner animation and message 'Analyzing and matching trainer schedules...'.
- **Empty / Error State:** Inline error banner displaying validation alerts (budget below minimum or network issues).

*[Insert UI screenshot here]*  
*Figure 3.33.2: Top 3 Recommended Personal Trainers Result Screen*

- **Result Summary Header:** Header displaying the candidate count ('Top 3 Recommended Trainers') with a '1-on-1 PT Optimized' badge and ranking explanation.
- **Change Criteria Action Button:** Secondary action button with reset icon allowing the member to return to criteria selection.
- **Recommended Trainer Cards:** Candidate cards presenting rank badge ('#1 Top Recommendation', '#2 Option #2', '#3 Option #3'), overall match percentage badge, trainer portrait avatar, full name, coach tier badge ('SENIOR'), average star rating, review count, and active client count.
- **Recommended PT Package Box:** Enclosed panel displaying optimal package name, session count, validity duration, unit price per session, and total package price.
- **Feasible Slots Summary:** Matched slot counter and representative weekday slot tags displaying day and start/end hours.
- **Select Trainer & View Package Button:** Full-width emerald action button navigating to the selected trainer profile with the package ID in the query string.
- **Empty State Container:** Centered notification card with prompt 'No matching trainers found' and button 'Adjust Budget or Criteria'.

---

## 3.33.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| goals | Array of desired fitness goals; the UI maintains at least one selection (Required, enum array: `FAT_LOSS`, `MUSCLE_GAIN`, `STRENGTH`, `ENDURANCE`, `REHABILITATION`). |
| maxBudgetPerSession | Maximum budget per 1-on-1 personal training session in VND (Required, positive number, minimum 10,000 VND). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Top recommended trainers retrieved successfully."). |
| totalMatches | Total number of optimal candidate trainers returned (0 to 3). |
| data | Array of recommended trainer candidate items. |
| trainerId | Unique UUID of the Trainer, item field of `data`. |
| fullName | Full legal name of the Trainer, item field of `data`. |
| avatarUrl | Secure cloud storage HTTPS URL of profile picture (or null), item field of `data`. |
| trainerTier | Professional coaching tier (`JUNIOR`, `SENIOR`, `MASTER`), item field of `data`. |
| specialization | Summary of coaching specialization areas, item field of `data`. |
| matchedGoals | Array of fitness goal enum codes matching member criteria, item field of `data`. |
| rating | Average review rating score on a 5.0 scale, item field of `data`. |
| reviewCount | Total count of trainee reviews received, item field of `data`. |
| activeClients | Current count of trainees actively coached, item field of `data`. |
| maxClients | Maximum allowed trainee capacity under tier limits, item field of `data`. |
| recommendedPackage | Optimal 1-on-1 personal training package object, item field of `data`. |
| packageId | Unique UUID of the package, field of `recommendedPackage`. |
| packageName | Display title of the personal training package, field of `recommendedPackage`. |
| totalSessions | Total session volume included in package, field of `recommendedPackage`. |
| durationDays | Package validity duration in days, field of `recommendedPackage`. |
| totalPrice | Total listed price of the package in VND, field of `recommendedPackage`. |
| pricePerSession | Calculated average unit price per workout session in VND, field of `recommendedPackage`. |
| scheduleMatchDetails | Weekly schedule compatibility metrics object, item field of `data`. |
| compatibleSlotsCount | Total count of mutually feasible weekly slots, field of `scheduleMatchDetails`. |
| suggestedSlots | Array of representative suggested workout slot objects, field of `scheduleMatchDetails`. |
| dayOfWeek | Numeric weekday identifier (2: Monday ... 8: Sunday), item field of `suggestedSlots`. |
| dayLabel | Human-readable weekday name, item field of `suggestedSlots`. |
| startTime | Slot start time formatted as HH:mm, item field of `suggestedSlots`. |
| endTime | Slot end time formatted as HH:mm, item field of `suggestedSlots`. |
| scores | Multi-criteria scoring breakdown object, item field of `data`. |
| scheduleScore | Schedule compatibility score (0-100, 60% weight), field of `scores`. |
| ratingScore | Bayesian review score (0-100, 25% weight), field of `scores`. |
| priceScore | Budget efficiency score (0-100, 15% weight), field of `scores`. |
| finalScore | Weighted overall matching score (0-100), field of `scores`. |
