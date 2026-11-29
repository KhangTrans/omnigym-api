# USE CASE SPECIFICATION: UC-62 VIEW POST-SESSION TRAINER FEEDBACK

| Field | Content |
|---|---|
| **ID and Name:** | UC-62: View Post-Session Trainer Feedback |
| **Created By:** | PhuongDVH |
| **Date Created:** | 2026-10-30 |
| **Primary Actor:** | Customer |
| **Secondary Actors:** | None |
| **Description:** | Enables the Customer to view detailed feedback, technical notes, and ratings provided by their Personal Trainer following completed workout sessions. |
| **Trigger:** | Customer clicks on the "View Trainer Feedback" button on a completed session card on the Workout Schedule screen. |
| **Preconditions:** | 1. Customer has authenticated with a valid JWT access token (`Role.CUSTOMER`).<br>2. Target workout session has status `COMPLETED` and belongs to the customer. |
| **Postconditions:** | 1. Trainer's post-session remarks, technical feedback, and performance ratings are displayed in a modal dialog. |
| **Normal Flow:** | 1. User clicks on the "View Trainer Feedback" button on a completed session card on the Workout Schedule screen (`/workout`). (EX-01)<br>2. User views the Trainer Feedback modal dialog with session information, trainer profile, and feedback content. (EX-02)<br>3. User views trainer subjective evaluation, technique adjustments, form guidance, and homework recommendations (AF-01).<br>4. Customer reads the trainer's comments and performance assessment.<br>5. Customer closes the modal dialog to return to the workout schedule. |
| **Alternative Flows:** | - **AF-01. Feedback Pending:**<br>If the trainer has not yet recorded feedback for the session, system displays a placeholder state informing the customer that feedback is pending from the trainer. |
| **Exceptions:** | - **EX-01. Unauthorized Customer :**<br>The session does not belong to the authenticated customer. The interface returns an error response.<br>- **EX-02. Session Not Found :**<br>The requested session record cannot be located. The interface displays an error toast. |
| **Priority:** | Medium |
| **Frequency of Use:** | Daily / Post-session |
| **Business Rules:** | BR-125 |
| **Other Information:** | - Security: Customer can only view feedback for their own workout sessions.<br>- Authorization: Restricted to `Role.CUSTOMER` via `JwtAuthGuard` and `RolesGuard`.<br>- Data Integrity: Feedback data is linked directly to the session entity.<br>- Notification: None. |
| **Assumptions:** | The session was conducted under an active PT package at the single gym facility. |
