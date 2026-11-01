# USE CASE SPECIFICATION: UC-24 VIEW CALENDAR SCHEDULE

| Field | Content |
|---|---|
| **ID and Name:** | UC-24: View Calendar Schedule |
| **Created By:** | PhuongDVH |
| **Date Created:** | 2026-10-22 |
| **Primary Actor:** | Customer |
| **Secondary Actors:** | None |
| **Description:** | Enables the Customer to view their comprehensive training timetable on an interactive visual calendar schedule. The system presents scheduled workout sessions with their assigned Personal Trainer, individual workout routines from assigned lesson plans, session statuses, remaining PT package sessions, and allows inspecting detailed exercise configurations (sets, reps, weight, rest, technical guidance) in a session details modal. |
| **Trigger:** | Customer navigates to the Workout Schedule section (`/luyen-tap`) from the application navigation bar. |
| **Preconditions:** | 1. Customer has authenticated with a valid JWT access token.<br>2. Customer account status is ACTIVE in the database. |
| **Postconditions:** | 1. Interactive weekly calendar with scheduled sessions, trainer information, and exercise counts is rendered. |
| **Normal Flow:** | 1. **Customer** navigates to the workout calendar interface (`/luyen-tap`).<br>2. **System** retrieves workout sessions, active PT packages, and assigned workout plans via `GET /api/workout-plans/my-calendar`.<br>3. **System** renders KPI metrics (completed sessions, upcoming sessions, remaining PT package balance, assigned trainer info).<br>4. **System** renders the visual calendar grid across standard slots, displaying session cards with trainer avatar, status badges, slot times, and exercise summaries (AF-1).<br>5. **Customer** reviews the weekly training schedule (AF-2). |
| **Alternative Flows:** | - **AF-1. Navigate Calendar Views and Weeks:**<br>Customer switches date periods (Previous Week, Next Week, Today) or selects view modes (1 Week, 2 Weeks, Month). System recalculates date ranges and refreshes session cards dynamically.<br>- **AF-2. Inspect Session Workout Details:**<br>Customer clicks on a scheduled session card. System opens the Workout Session Detail modal displaying the two-column exercise grid with sets, reps, weight ranges, rest duration, and technical video guidance. |
| **Exceptions:** | - **EX-01. Unauthorized Session (Step 1):**<br>The customer token is expired or missing. System terminates the request with HTTP 401 Unauthorized and redirects to login.<br>- **EX-02. Calendar Data Fetch Error (Step 2):**<br>A server or database communication error occurs. System displays an error toast notification. |
| **Priority:** | High |
| **Frequency of Use:** | Daily |
| **Business Rules:** | BR-040 |
| **Other Information:** | - Security: Access is strictly scoped to the authenticated customer's ID extracted from the JWT token.<br>- Authorization: Restricted to `Role.CUSTOMER` via `JwtAuthGuard` and `RolesGuard`.<br>- Data Integrity: Session statuses accurately reflect database states and PT quota balances.<br>- Notification: None. |
| **Assumptions:** | Scheduled sessions and packages are managed within the single gym facility environment. |
