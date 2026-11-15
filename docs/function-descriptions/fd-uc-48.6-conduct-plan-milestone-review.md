# 3.48.6 Function: Conduct Plan Milestone Review (UC-48.6)

## 3.48.6.1 Function Description
- **Interface:** Conduct Milestone Review Modal Dialog (/trainer/customers/[id]) (UC-48.6) An athletic milestone evaluation modal dialog integrated within the Client Management workspace (/trainer/customers/[id]) for the Trainer role in the OmniGym platform.

## 3.48.6.2 Screen Layout

*[Insert UI screenshot here]*
*Figure 48.6.1: Conduct Milestone Review Modal*

- **Modal Header Bar:** Dialog title ("Conduct Milestone Review"), Client name, Active plan title, and close button.
- **Tab Navigation Bar:** Tab switcher (when past reviews exist) with "Review Form" tab (Pencil icon) and "Past Reviews" tab (History icon with past review count).
- **Milestone Selection Dropdown:** Dropdown selector ("Select Body Metric Check-in Milestone *") listing available check-in records with date, weight, fat %, muscle mass (disabled if already evaluated).
- **Active Milestone Summary Bar:** Four-column metrics bar showing Check-in Date, Weight (kg), Body Fat (%), and Muscle Mass (kg) of the selected check-in.
- **Review Form Inputs:** "Review Title *" text input field, "Clinical Feedback & Technical Evaluation *" textarea (3 rows), and "Next Phase Objectives & Adjustments" textarea (2 rows).
- **Modal Footer Action Buttons:** Footer action controls with secondary "Cancel" button and primary "Save Review" button (CheckCircle2 icon).
- **Loading State:** Centered spinning loader icon while retrieving body metrics check-in history.
- **Empty / Error State:** Info banner if all client check-in milestones have already been evaluated.

## 3.48.6.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Trainer session (Required). |
| CustomerId | Target client UUID passed as URL path parameter (Required, UUID v4 format). |
| BodyMetricId | Selected body metric check-in record UUID (Required, UUID v4). |
| MilestoneTitle | Title of milestone assessment (Required, string 2 - 100 characters). |
| TrainerNotes | Clinical feedback and technical evaluation (Required, string 10 - 2000 characters). |
| NextPhaseGoals | Strategic target goals for next training block (Optional, string max 1000 characters). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| StatusCode | Standard HTTP response code (integer 201). |
| Message | Success confirmation message string. |
| Id | Milestone review unique identifier (UUID v4). |
| CustomerId | Evaluated client UUID identifier. |
| TrainerId | Reviewing coach UUID identifier. |
| MilestoneTitle | Title of milestone review. |
| TrainerNotes | Clinical feedback and technical evaluation. |
| NextPhaseGoals | Prescribed strategic goals for next phase. |
| CreatedAt | Review submission timestamp in ISO 8601. |
