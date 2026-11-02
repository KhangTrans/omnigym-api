**ID and Name:**  
UC-27 View Training Roadmap

**Created By:**  
MinhLKB

**Date Created:**  
2026-10-27

**Primary Actor:**  
Customer

**Secondary Actors:**  
None

**Description:**  
Allows customers to view their customized training roadmap designed specifically for them. The system displays workout phases, targeted fitness milestones for each phase, and the structured exercise curriculum assigned by their personal trainer.

**Trigger:**  
The customer navigates to the workout roadmap section on the gym web portal or application.

**Preconditions:**  
1. The customer has an active account and is authenticated in the system.
2. The customer has an active membership or personal training contract.
3. A structured workout plan has been authored and assigned to the customer by their personal trainer.

**Postconditions:**  
1. The system displays the structured training roadmap detailing sequential phases, milestones, and daily exercise prescriptions.

**Normal Flow:**  
1. **Customer** navigates to the training roadmap page.
2. **System** retrieves the authenticated customer's profile and active package contract.
3. **System** queries the active workout plan and its detailed curriculum from the database.
4. **System** organizes the training plan into sequential weekly phases, highlighting primary fitness goals, target volume, and scheduled exercise sessions.
5. **System** displays the interactive roadmap interface presenting daily workout breakdowns, exercise names, target sets, repetitions, and prescribed rest intervals.
6. **Customer** reviews the structured training phases, milestone targets, and daily exercise routines.

**Alternative Flows:**  
- **AF-1. Filter Workout Schedule by Day (Step 5):**  
Customer selects a specific training day tab (e.g., Day 1, Day 2, Day 3). System filters the roadmap to display only the exercises prescribed for that selected session.
- **AF-2. View Exercise Execution Guide (Step 6):**  
Customer clicks on an exercise item within the roadmap. System opens a quick guide dialog presenting technique instructions, form cues, and video demonstration without leaving the roadmap page.

**Exceptions:**  
- **EX-01. No Active Roadmap Assigned (Step 3):**  
The system finds no active workout plan assigned to the customer. System displays an informative empty state notification advising the customer to contact their assigned personal trainer to set up a roadmap.
- **EX-02. Package Expired (Step 2):**  
The system determines that the customer's personal training package has expired. System displays a notification indicating that the training roadmap is archived and prompts the customer to renew their package.

**Priority:**  
High

**Frequency of Use:**  
High (Daily)

**Business Rules:**

**Other Information:**  
- Security: Customer workout roadmap data is private and accessible solely by the authenticated member and their assigned personal trainer.
- Authorization: Requires authenticated access with the Customer role; unauthenticated guests or unauthorized users are strictly denied.
- Data Integrity: Only workout plans with an active status linked to valid customer packages are retrieved from the database.
- Notification: None.

**Assumptions:**  
1. The personal trainer has authored and published a workout plan linked to the customer's active contract.
2. Roadmap progression reflects the single gym facility environment without multi-branch partitioning.
