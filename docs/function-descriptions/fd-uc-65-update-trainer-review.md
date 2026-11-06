# 3.65 Function: Update Trainer Review (UC-65)

## 3.65.1 Function Description

- **Interface:** Web Modal Dialog (`/trainers/[id]` -> "Edit Your Review" Button / Review Card "Edit" Button -> `TrainerReviewModal`).
- **Data Processing Overview:**
  - Receive review update request (`PUT /api/trainers/:id/reviews/:reviewId`) with JWT Bearer Token and `UpdateTrainerReviewDto` payload.
  - Authenticate active session via `JwtAuthGuard` and enforce role authorization via `RolesGuard` (`CUSTOMER`).
  - Retrieve existing review by `trev_id` and verify ownership (`review.customerId === customerId`) and active account status (`status = 'ACTIVE'`).
  - Verify customer has an active training package with this trainer (`status = 'ACTIVE'` and `end_date >= current_date`) and completed at least 1 session.
  - Verify edit limit (max 2 times per active package cycle) or reset counter to 1 upon package renewal.
  - Screen comment text through automated profanity and offensive language filter.
  - Persist updated star rating, trimmed comment, incremented `edit_count`, associated `cpkg_id`, `pkg_id`, and `updated_at` in `trainer_reviews`.
  - Recalculate rolling 12-month average rating for the trainer and update `trainers.rating_avg`.
  - Record append-only system audit log with actor ID, client IP, review ID, trainer ID, and rating changes.
  - Return HTTP 200 OK with updated payload and trigger client-side update with `(Edited)` badge and refreshed average rating.

---

## 3.65.2 Screen Layout

[Insert UI screenshot here]

*Figure 65: Update Trainer Review Screen*

- **Edit Modal Header Panel:** Displays modal title "Edit Trainer Review", operational subtitle with coach name, and close button (X).
- **Rating Selector Component:** Interactive 5-star rating selector pre-filled with the current review score, allowing adjustments from 1 to 5 stars with live rating status labels.
- **Detailed Feedback Textarea:** Multi-line text field pre-populated with existing qualitative feedback, supporting up to 500 characters with a live character counter.
- **Modal Action Buttons:** "Cancel" button to discard unsaved edits (AF-1) and primary "Save Changes" submit button with loading state indicator ("Saving...").

---

## 3.65.3 Function Details

### Input Data

| Data Name | Description |
|---|---|
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for customer authentication (`Bearer <token>`). |
| `id` | Unique trainer identifier (UUID) passed via URL path parameter (`/api/trainers/:id/reviews/:reviewId`). |
| `reviewId` | Unique review identifier (UUID) passed via URL path parameter (`/api/trainers/:id/reviews/:reviewId`). |
| `rating` | Updated star satisfaction rating selected by the member (Integer from `1` to `5`). |
| `comment` | Updated qualitative feedback detailing experience with trainer (Optional, string, maximum `500` characters). |

### Validation Rules

- Must provide a valid, unexpired JWT Bearer Token with role `CUSTOMER`; invalid or missing token returns HTTP 401 Unauthorized.
- Target review record must exist in `trainer_reviews`; if not found, throw HTTP 404 NotFoundException ("Trainer review not found in the system.").
- Authenticated customer must be the author of the review (`review.customerId === customerId`); unauthorized attempts throw HTTP 403 ForbiddenException ("You do not have permission to edit this review.").
- Customer account must be active; suspended or locked accounts throw HTTP 403 ForbiddenException ("Member account is currently suspended or deactivated.").
- Customer must own at least one valid training package with this trainer with `status = 'ACTIVE'` and `end_date >= current_date`; expired packages throw HTTP 400 BadRequestException ("Members can only edit reviews while the corresponding training package is actively valid.").
- Customer must have completed at least 1 session with this trainer; otherwise throw HTTP 400 BadRequestException.
- Review cannot exceed 2 edits within the same active package cycle (`edit_count < 2`); exceeding throws HTTP 400 BadRequestException ("Each review can only be edited up to 2 times while the training package is active.").
- Comment text must not contain vulgarity or prohibited keywords; violations throw HTTP 400 BadRequestException ("Review content contains inappropriate language or violates community guidelines.").
- Rating must be an integer between 1 and 5; invalid values throw HTTP 400 BadRequestException via ValidationPipe.

### Output Data

| Data Name | Description |
|---|---|
| `statusCode` | HTTP response status code (`200`). |
| `message` | User-facing confirmation message: "Trainer review updated successfully." |
| `data` | Object containing updated review details (`reviewId`, `trainerId`, `packageId`, `packageName`, `rating`, `comment`, `newTrainerRatingAvg`, `editCount`, `maxEditsAllowed: 2`, `remainingEdits`, `updatedAt`). |
