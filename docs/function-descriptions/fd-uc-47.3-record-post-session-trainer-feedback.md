# 3.47.3 Function: Record Post-Session Trainer Feedback (UC-47.3)

## 3.47.3.1 Function Description
- **Interface:** Trainer Session Feedback Evaluation Workspace (/trainer/sessions/[id]/feedback) (UC-47.3) A coaching performance evaluation workspace integrated within the Personal Trainer Portal (/trainer/sessions/[id]/feedback) for the Trainer role in the OmniGym platform.

## 3.47.3.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 47.3.1: Record Post-Session Feedback Screen*

- **Header & Session Status Bar:** Back to Schedule link (/trainer/calendar), Session status badge (COMPLETED / RESCHEDULED), and 24-Hour Edit Window countdown badge per BR-112.
- **Session Overview Information Bar:** Three overview blocks: Client Information (Avatar, Name, Phone), Schedule & Time (Date, Slot Start-End), and Curriculum & Package.
- **Workout Performance Summary Panel:** Prescribed Target vs Actual Performance breakdown comparing sets, reps, total volume in kg (BR-037), and estimated calories burned.
- **Performance Rating Sliders (1-10):** Interactive rating sliders for Technique & Form (1-10), Focus & Engagement (1-10), Athletic Endurance (1-10), and Perceived Exertion (RPE Score 1-10).
- **Coach Qualitative Evaluation Textareas:** Form textareas for Key Strengths & Form Mastery, Areas for Technical Improvement, and Recovery & Nutrition Advice.
- **Next Session Tactical Adjustments:** Checkable tag options for next session training focus (e.g. Deload, Volume Increase, Form Focus).
- **Action Buttons:** Bottom action bar with secondary "Back to Calendar" button and primary "Submit Session Feedback" / "Save & Update Feedback" button.
- **Loading State:** Disabled submit button with spinning loader during feedback submission.
- **Empty / Error State:** Lockout banner if more than 24 hours have elapsed since session completion (editing permanently disabled per BR-112) or session not found.

## 3.47.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| SessionId | Target session UUID identifier passed as URL path parameter (Required, UUID v4). |
| TechniqueScore | Coach rating on movement form and biomechanics (Required, integer 1 - 10). |
| FocusScore | Coach rating on client focus and engagement (Required, integer 1 - 10). |
| EnduranceScore | Coach rating on client stamina and pacing (Required, integer 1 - 10). |
| RpeScore | Rating of Perceived Exertion (Required, integer 1 - 10 per BR-112). |
| Strengths | Client movement strengths and form mastery (Required, string 5 - 1000 characters). |
| Improvements | Areas requiring movement refinement (Optional, string max 1000 characters). |
| RecoveryAdvice | Hydration, sleep, and recovery directives (Optional, string max 1000 characters). |
| NextSessionAdjustments | Array of tactical adjustment tag strings (Optional, array of strings). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| SessionId | Evaluated workout session UUID identifier. |
| TechniqueScore | Recorded technique rating score (1 - 10). |
| FocusScore | Recorded focus rating score (1 - 10). |
| EnduranceScore | Recorded endurance rating score (1 - 10). |
| RpeScore | Recorded RPE score (1 - 10). |
| Strengths | Recorded qualitative strengths review. |
| Improvements | Recorded areas for technical improvement. |
| RecoveryAdvice | Recorded recovery instructions. |
| SubmittedAt | Feedback submission timestamp in ISO 8601. |
