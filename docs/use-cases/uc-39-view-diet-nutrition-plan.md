# USE CASE SPECIFICATION: UC-39 VIEW DIET & NUTRITION PLAN

| Field | Content |
|---|---|
| **ID and Name:** | UC-39: View Diet & Nutrition Plan |
| **Created By:** | PhuongDVH |
| **Date Created:** | 2026-10-29 |
| **Primary Actor:** | Customer |
| **Secondary Actors:** | None |
| **Description:** | Allows the Customer to view their personalized daily diet and nutrition plan formulated by their assigned Personal Trainer, including caloric targets, water intake, detailed meal breakdowns with portion sizes, and historical archived plans. |
| **Trigger:** | Customer clicks on the "Nutrition Plan" navigation item on the application sidebar menu. |
| **Preconditions:** | 1. Customer has authenticated with a valid JWT access token (`Role.CUSTOMER`).<br>2. Customer account status is ACTIVE in the database. |
| **Postconditions:** | 1. System renders active personalized diet plan, daily caloric targets, and scheduled meals on the screen. |
| **Normal Flow:** | 1. **Customer** clicks on the "Nutrition Plan" navigation item on the sidebar menu (`/nutrition-plan`).<br>2. **System** retrieves assessment status, active nutrition plan via `GET /api/nutrition-plans/my-active-plan`, and plan history via `GET /api/nutrition-plans/my-history`.<br>3. **System** renders the Active Nutrition Plan card displaying plan name, assigned trainer profile, daily calorie target (kcal/day), minimum hydration target (liters/day), and coach guidelines (AF-1).<br>4. **System** renders the Daily Meal Breakdown list detailing meal schedules (Breakfast, Lunch, Snacks, Dinner), food ingredients, portion quantities, and estimated calories per meal (AF-2).<br>5. **Customer** reviews prescribed meals and daily dietary recommendations or clicks "Plan History" to inspect past regimens. |
| **Alternative Flows:** | - **AF-1. No Active Nutrition Plan (Awaiting PT Formulation):**<br>If the customer has an assigned trainer but no active plan is published yet, system renders an informative notice indicating the trainer is formulating the regimen.<br>- **AF-2. View Archived Plan History:**<br>Customer clicks the "Plan History" button. System opens the Nutrition Plan History modal displaying past archived plans with dates and caloric benchmarks in read-only mode. |
| **Exceptions:** | - **EX-01. Unauthorized Session Expired (Step 1):**<br>The JWT access token is missing or expired. System returns HTTP 401 Unauthorized and redirects to login.<br>- **EX-02. Network Failure (Step 2):**<br>Server communication fails. System displays a retry notification. |
| **Priority:** | High |
| **Frequency of Use:** | Daily |
| **Business Rules:** | - **BR-121 (Nutrition Plan Access):** Học viên xem kế hoạch dinh dưỡng ACTIVE của chính mình; nếu có nhiều bản ACTIVE, hệ thống trả về bản được tạo gần nhất. Lịch sử kế hoạch chỉ bao gồm kế hoạch của chính học viên và được sắp xếp mới nhất trước. *(A customer views their own ACTIVE nutrition plan; if several exist, the most recently created is returned. Plan history contains only their own plans, newest first.)* |
| **Other Information:** | - Security: Customers can only access nutrition plans assigned to their own customer ID.<br>- Authorization: Enforced via `JwtAuthGuard` and `RolesGuard(Role.CUSTOMER)`.<br>- Data Integrity: Plan archiving adheres to single-active-plan constraint per customer.<br>- Notification: None. |
| **Assumptions:** | Customer operates within the single gym facility environment. |
