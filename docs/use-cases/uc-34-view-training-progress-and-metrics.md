# USE CASE SPECIFICATION: UC-34 VIEW TRAINING PROGRESS & METRICS

| Field | Content |
|---|---|
| **ID and Name:** | UC-34: View Training Progress & Metrics |
| **Created By:** | PhuongDVH |
| **Date Created:** | 2026-10-29 |
| **Primary Actor:** | Customer |
| **Secondary Actors:** | None |
| **Description:** | Allows the Customer to track their physical progress and fitness goal attainment through scientific metrics. The system compiles completed workout sessions, cumulative lifted volume and burned calories in accordance with BR-037, weekly training frequency, and muscle group development across visual charts. |
| **Trigger:** | Customer clicks on the "Body Metrics & Progress" navigation item on the top navigation bar. |
| **Preconditions:** | 1. Customer has authenticated with a valid JWT access token (`Role.CUSTOMER`).<br>2. Customer account status is ACTIVE in the database. |
| **Postconditions:** | 1. Visual analytical dashboard of the customer's workout progress and body transformation metrics is displayed. |
| **Normal Flow:** | 1. **Customer** clicks on the "Body Metrics & Progress" navigation item on the navigation bar (`/body-metrics`).<br>2. **System** queries training progress records via `GET /api/customers/me/training-progress?timeRange=3months` and displays the Progress & Metrics dashboard with time range selector and 4 KPI overview cards.<br>3. **System** renders cumulative volume lifted, estimated calories burned, weekly frequency, progressive overload line charts, and muscle group distribution charts (AF-1).<br>4. **Customer** reviews metrics or clicks on time range presets (1 Month, 3 Months, 6 Months, All Time) to analyze fitness gains across different training periods.<br>5. **Customer** inspects personal training progression data to plan upcoming workout routines. |
| **Alternative Flows:** | - **AF-1. Filter by Time Range:**<br>Customer clicks on time range preset buttons (1 Month, 3 Months, 6 Months, All Time). System sends query with corresponding range and refreshes charts dynamically in real time.<br>- **AF-2. New Member with No Completed Sessions:**<br>If the customer has no completed sessions, system renders an onboarding state explaining how session metrics are automatically logged upon completing workouts with a trainer. |
| **Exceptions:** | - **EX-01. Unauthorized Session Expired (Step 1):**<br>JWT token is expired or invalid. System returns HTTP 401 Unauthorized and redirects to login.<br>- **EX-02. Customer Record Not Found (Step 2):**<br>Customer identifier not found in the database. System returns HTTP 404 Not Found. |
| **Priority:** | High |
| **Frequency of Use:** | Daily |
| **Business Rules:** |  - **BR-023 (Member Dashboard):** Chỉ số tiến độ hiển thị % thay đổi của BMI, khối lượng cơ xương và tỷ lệ mỡ cơ thể dựa trên các lần đo chỉ số InBody định kỳ. *(Progress metrics display percentage change in BMI, skeletal muscle mass, and body fat percentage based on InBody logs.)*<br>- **BR-037 (Workout Logging):** Hệ thống tự động tính toán tổng khối lượng vận động (Sets x Reps x Mức tạ) và ước tính lượng calo tiêu hao của từng buổi tập. *(System automatically computes cumulative volume (Sets x Reps x Weight) and estimated calories burned per workout.)*<br>- **BR-038 (Fitness Progress):** Dữ liệu đo chỉ số cơ thể phải nằm trong khoảng sinh lý cho phép của con người (ví dụ: cân nặng từ 30 kg đến 250 kg). *(Body measurement logs (weight, body fat %, muscle mass) must enforce realistic physical bounds (e.g., weight 30-250 kg).)*  |
| **Other Information:** | - Security: Customer can only view their own training progress data.<br>- Authorization: Restricted to `Role.CUSTOMER` via `JwtAuthGuard` and `RolesGuard`.<br>- Data Integrity: Metrics are aggregated directly from verified `workout_logs` records.<br>- Notification: None. |
| **Assumptions:** | Completed sessions have verified workout logs recorded at the single gym facility. |
