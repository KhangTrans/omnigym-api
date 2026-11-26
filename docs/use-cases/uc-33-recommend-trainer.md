ID and Name:
UC-33 Recommend Trainer
Created By:
Trần Nhật Khang
Date Created:
2026-11-20
Primary Actor:
Customer
Secondary Actors:
None
Description:
Allows an authenticated Customer to discover up to three top-matching Personal Trainers and recommended 1-on-1 PT packages based on self-selected fitness goals and a maximum budget per session. The system evaluates candidate compatibility by filtering active qualified trainers, screening client capacity, cross-matching registered weekly availability slots against trainer commitments, and computing a multi-criteria utility score (60% schedule match, 25% Bayesian rating, 15% budget efficiency) without requiring a training start date.
Trigger:
Customer clicks the "Find Matching Trainers" button on the trainer recommendation screen (/trainer-recommendation).
Preconditions:
1. Customer has an active authenticated session in the system with the Customer role.
2. Customer profile exists in the system database.
3. Customer has completed the initial health safety assessment.
4. Customer has configured at least 3 active weekly availability slots in their profile.
Postconditions:
1. System presents up to 3 optimal trainer candidates ranked by descending final matching score, along with candidate credentials, recommended PT package details, score breakdown, and suggested weekly slots.
2. System returns an empty state when no active trainer satisfies the filtering constraints.
3. No database mutations, session reservations, trainer bookings, or package purchases are created during recommendation retrieval.
Normal Flow:
1. User opens the trainer recommendation screen.
2. User selects one or more fitness goals.
3. User enters or selects a maximum budget per session (at least 10,000 VND).
4. User clicks the "Find Matching Trainers" button. (AF-01, AF-02, EX-01, EX-02, EX-03, EX-04, EX-05)
5. System displays the top recommended trainer cards with score breakdowns, suggested slots, and recommended packages.
Alternative Flows:
- AF-01. No Matching Trainers Found:
No active trainers meet the criteria, capacity, budget, or availability slot thresholds. System displays an informative empty result state prompting the User to adjust goals or budget.
- AF-02. Reset Search Criteria:
Customer clicks the "Change Criteria" button. System resets the candidate result view and returns to the initial input form with previous selections intact.
Exceptions:
- EX-01. Invalid Budget or Empty Goals:
The entered budget is below 10,000 VND or no fitness goal is selected. System highlights the invalid input and displays a validation error message.
- EX-02. Incomplete Health Assessment:
The Customer has not completed the required initial health assessment. System rejects the recommendation request and displays an error prompting the User to complete the assessment.
- EX-03. Insufficient Weekly Availability Slots:
The Customer has fewer than 3 active weekly availability slots configured in their profile. System blocks the recommendation request and displays an error instructing the User to set up at least 3 weekly slots.
- EX-04. Customer Record Not Found:
The authenticated Customer profile cannot be located in the database. System terminates the request and displays an error message.
- EX-05. Network or Service Failure:
The server encounters an unexpected communication error or service outage. System displays an error toast notification and prompts the User to try again later.
Priority:
High
Frequency of Use:
Medium (When searching for a new Personal Trainer)
Business Rules:

Other Information:
- Security: Protected endpoint restricted to Customer role via JWT authentication.
- Privacy & Safety: Enforces mandatory health screening check before processing athletic match recommendations.
- Non-committal: Recommendations are informational and do not reserve slots or create financial commitments.
Assumptions:
Customer profile contains active weekly availability records and completed health notes prior to requesting recommendations.
