# 3.62 Function: View Post-Session Trainer Feedback (UC-62)

## 3.62.1 Function Description
- **Interface:** Customer Session Feedback Modal Dialog (/workout) (UC-62) A coaching feedback review modal dialog integrated within the Customer Training Portal (/workout) for the Customer role in the OmniGym platform.

## 3.62.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 62.1: Session Coach Feedback Modal*

- **Modal Header Bar:** Dialog title ("Session Coach Feedback"), Session date, Slot time, and modal close "X" button.
- **Session Overview Card:** Assigned Coach profile (Avatar, Name, Specialization), Workout Plan title, and session completion timestamp.
- **Coach Performance Evaluation Scores:** Four rating score badges: Technique & Form (1-10), Focus & Engagement (1-10), Athletic Endurance (1-10), and Perceived Exertion (RPE Score 1-10).
- **Coach Technical Guidance Callouts:** Formatted text callout boxes displaying Movement Form Strengths, Areas for Technical Refinement, and Recovery & Nutrition Directives.
- **Member Self-Assessment Summary:** Summary of member post-session rating (Satisfaction score, Fatigue level, Soreness level, and Completion rate) if submitted.
- **Modal Footer Action Button:** Footer action with single secondary "Close" button.
- **Loading State:** Centered spinning loader icon while retrieving session feedback records.
- **Empty / Error State:** Empty state callout if coach has not yet submitted feedback for this completed session.

## 3.62.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Customer session (Required). |
| SessionId | Target workout session UUID identifier passed as URL path parameter (Required, UUID v4). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| SessionId | Session unique UUID identifier. |
| StartTime | Session scheduled start time in ISO 8601. |
| EndTime | Session scheduled end time in ISO 8601. |
| Trainer | Reviewing personal trainer profile object. |
| Id | Coach UUID identifier, field of `Trainer`. |
| FullName | Coach full legal name, field of `Trainer`. |
| AvatarUrl | Coach avatar image URL, field of `Trainer`. |
| Feedback | Coach qualitative evaluation object. |
| TechniqueScore | Technique rating score (1 - 10), field of `Feedback`. |
| FocusScore | Focus rating score (1 - 10), field of `Feedback`. |
| EnduranceScore | Endurance rating score (1 - 10), field of `Feedback`. |
| RpeScore | RPE exertion rating (1 - 10), field of `Feedback`. |
| Strengths | Movement form strengths narrative, field of `Feedback`. |
| Improvements | Technical refinement narrative, field of `Feedback`. |
| RecoveryAdvice | Recovery and nutrition directives, field of `Feedback`. |
| SubmittedAt | Feedback submission timestamp, field of `Feedback`. |
