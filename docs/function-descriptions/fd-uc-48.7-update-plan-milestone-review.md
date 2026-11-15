# 3.48.7 Function: Update Plan Milestone Review (UC-48.7)

## 3.48.7.1 Function Description
- **Interface:** Update Milestone Review Modal Dialog (/trainer/customers/[id]) (UC-48.7) An evaluation modification modal dialog integrated within the Client Management workspace (/trainer/customers/[id]) for the Trainer role in the OmniGym platform.

## 3.48.7.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 48.7.1: Update Milestone Review Modal*

- **Modal Header Bar:** Dialog title ("Update Milestone Review"), 24-Hour Edit Window countdown badge ("Xh edit window left" per BR-051), Client name, Plan name, and close button.
- **Review Form Inputs:** Pre-filled "Review Title *" text input field, pre-filled "Clinical Feedback & Technical Evaluation *" textarea, and pre-filled "Next Phase Objectives & Adjustments" textarea.
- **Modal Footer Action Buttons:** Footer action controls with "Cancel" button and primary "Update Review" submission button (Pencil icon).
- **Loading State:** Disabled action buttons with loading spinner during modification persistence.
- **Empty / Error State:** Review editing locked if 24 hours have elapsed since review creation or invalid review UUID.

## 3.48.7.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| CustomerId | Target client UUID passed as URL path parameter (Required, UUID v4 format). |
| ReviewId | Target milestone review UUID identifier passed as URL path parameter (Required, UUID v4). |
| MilestoneTitle | Updated title of milestone assessment (Required, string 2 - 100 characters). |
| TrainerNotes | Updated clinical feedback and evaluation (Required, string 10 - 2000 characters). |
| NextPhaseGoals | Updated target goals for next phase (Optional, string max 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 200). |
| Message | Success confirmation message string. |
| Id | Updated milestone review UUID identifier. |
| MilestoneTitle | Updated title of milestone review. |
| TrainerNotes | Updated qualitative evaluation notes. |
| NextPhaseGoals | Updated strategic objectives for next phase. |
| UpdatedAt | Modification timestamp in ISO 8601. |
