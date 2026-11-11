**ID and Name:**  
UC-30 Log Workout Data Customer

**Created By:**  
MinhLKB

**Date Created:**  
2026-10-27

**Primary Actor:**  
Customer

**Secondary Actors:**  
None

**Description:**  
Allows customers to independently record their workout performance metrics, including completed exercises, completed sets, actual repetitions achieved, and lifted weights. The system stores these entries in a personal training log to enable both the customer and their personal trainer to track progressive overload and workout volume.

**Trigger:**  
The customer initiates the workout logging action during or after completing an independent training session.

**Preconditions:**  
1. The customer is authenticated and logged into the system.
2. The customer has an active workout session or assigned training routine scheduled for the day.

**Postconditions:**  
1. The system records the logged performance data into the personal workout log repository.
2. The system computes cumulative training volume and estimated caloric expenditure for the session.

**Normal Flow:**  
1. **Customer** selects a scheduled exercise from their daily training routine and clicks to log workout data.
2. **System** displays the logging form showing prescribed target sets, repetitions, and weights.
3. **Customer** enters the actual weight lifted (kg), number of repetitions completed, and marks each set as completed.
4. **Customer** submits the completed workout log entry.
5. **System** validates that all entered numerical values are positive and conform to plausible biological limits.
6. **System** calculates the cumulative training volume (Sets x Reps x Weight) and computes estimated calories burned for the logged session.
7. **System** persists the workout log records in the database associated with the customer's session.
8. **System** displays a success confirmation notification and updates the session completion status.

**Alternative Flows:**  
- **AF-1. Log Additional Non-Prescribed Sets (Step 3):**  
Customer adds an extra set beyond the prescribed routine. System appends a new set row allowing the customer to input supplementary weight and repetitions.
- **AF-2. Record Session Perceived Exertion (Step 3):**  
Customer inputs a Rate of Perceived Exertion (RPE) score for the session. System saves the RPE metric alongside performance logs to track fatigue.

**Exceptions:**  
- **EX-01. Modification Window Expired (Step 1):**  
Customer attempts to log or modify workout data more than 24 hours after the session took place. System rejects the submission and displays an error message stating that workout logs cannot be modified or backdated beyond 24 hours.
- **EX-02. Invalid Performance Metrics (Step 5):**  
Customer submits non-numeric, negative, or unrealistic weight/repetition values. System displays validation error messages highlighting the invalid fields and requests correction.

**Priority:**  
High

**Frequency of Use:**  
High (Multiple times per week)

**Business Rules:**

**Other Information:**  
- Security: Personal training logs are confidential and accessible exclusively by the customer and their authorized personal trainer.
- Authorization: Restricted strictly to authenticated customers; staff and unauthenticated guests cannot log customer workout data.
- Data Integrity: Performance records are committed atomically to ensure calculations of total volume and caloric burn remain consistent.
- Notification: System sends an in-app confirmation upon successful log storage.

**Assumptions:**  
1. Caloric expenditure estimates are derived from standardized metabolic equivalent of task formulas.
2. All weights are recorded in kilograms and repetitions are whole integers.
