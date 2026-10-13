**ID and Name:**  
UC-27 View Training Roadmap

**Created By:**  
OmniGym Team

**Date Created:**  
2026-10-09

**Primary Actor:**  
Customer

**Secondary Actors:**  
None

**Description:**  
Allows an authenticated customer to view their personalized training roadmap structured by their assigned personal trainer. The system displays training phases, progressive fitness targets for each phase, scheduled duration, and categorized exercise routines to help the member understand their overall workout trajectory.

**Trigger:**  
Customer navigates to the training roadmap menu on the member portal or mobile application.

**Preconditions:**  
1. The gym management system is operational and accessible.
2. The user is logged in with an active Customer account.
3. The customer has an active personal training plan designed and published by their trainer.

**Postconditions:**  
1. The system renders the multi-phase training roadmap and associated exercise schedules.

**Normal Flow:**  
1. **Customer** navigates to the training roadmap page.
2. **System** retrieves the active workout plan assigned to the customer identifier.
3. **System** retrieves the plan phases, progressive milestones, weekly workout structures, and mapped exercises.
4. **System** displays the interactive training roadmap timeline showing current phase progress, target goals, and upcoming workout phases.
5. **Customer** selects a specific roadmap phase to inspect detailed weekly milestones and scheduled exercise items.
6. **System** displays the exercises, target sets, repetitions, and rest intervals defined by the personal trainer for that phase.

**Alternative Flows:**  
- **AF-1. Switch Roadmap View Mode (Step 4):**  
Customer toggles between calendar view and phase milestone view. System re-renders the roadmap presentation accordingly.

**Exceptions:**  
- **EX-01. No Training Roadmap Assigned (Step 2):**  
The customer does not have an active or published workout plan. System displays an informative empty state suggesting the customer contact their assigned personal trainer or complete the initial assessment.
- **EX-02. System Retrieval Error (Step 2):**  
The system fails to load the roadmap details due to network or server issues. System displays an error notification prompting the customer to try again later.

**Priority:**  
High

**Frequency of Use:**  
High (Weekly / Before each workout)

**Business Rules:**

**Other Information:**  
- Security: Customer workout roadmap and personal fitness parameters are kept strictly confidential.
- Authorization: Customers can only access workout plans and roadmap milestones specifically linked to their own user account.
- Data Integrity: The roadmap synchronizes in real time with the trainer's workout plan updates.
- Notification: None.

**Assumptions:**  
1. The customer has purchased a personal training package and their assigned trainer has published a tailored workout plan.
2. Workout plans follow standardized physiological progression phases (e.g., adaptation, hypertrophy, strength, deload).
