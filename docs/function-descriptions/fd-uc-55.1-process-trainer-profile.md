# 3.55.1 Function: Process Trainer Profile (UC-55.1)

## 3.55.1.1 Function Description

- **Interface:** Management Dashboard Interface (Web Admin / Manager Portal)
- **Data Processing Overview:**
  - Authenticate active session and verify managerial roles (only accounts with `MANAGER` or `SYSTEM_ADMIN` roles are authorized).
  - Receive Trainer identifier (`id`) from URL path parameters and decision payload from `PATCH /api/trainers/admin/:id/approval` (`status`: `APPROVED` or `REJECTED`, along with `reason` when rejected).
  - Verify existence of the Trainer profile in the database (`EX-01`). If not found, abort request and throw `NotFoundException`.
  - Check current review status of the profile (`EX-02`). If the profile is no longer in `PENDING` status (already approved or rejected), prevent duplicate processing and throw `BadRequestException`.
  - **Rejection Flow (status = REJECTED - AF-1):**
    - Enforce mandatory rejection explanation for candidate (`EX-03`). If missing, throw `BadRequestException`.
    - Execute database transaction (`prisma.$transaction`):
      - Update trainer review state to `approval_status = REJECTED` in the `trainers` table.
      - Update all attached pending credentials to `status = REJECTED` in `trainer_certificates`.
    - Automatically dispatch formal evaluation notice email detailing rejection reasons to the candidate via `MailService`.
  - **Approval Flow (status = APPROVED - Normal Flow):**
    - Enforce onboarding business rules (`BR-013`): Trainer profile must contain at least 1 valid attached fitness certificate.
    - Execute synchronous database transaction (`prisma.$transaction` / `EX-04`):
      - Update trainer review state to `approval_status = APPROVED` in the `trainers` table.
      - Activate user account to `status = ACTIVE` in the `accounts` table.
      - Automatically approve attached pending fitness certificates to `status = APPROVED` and record evaluator manager identifier (`mgr_id`) in `trainer_certificates` (`BR-014`).
    - Automatically dispatch congratulatory welcome and account activation email via `MailService`.
  - Return success confirmation payload, update Modal UI state, and refresh trainer management data list.

## 3.55.1.2 Screen Layout

*Figure 55.1: Process Trainer Profile Screen (Approval and Rejection Actions)*

The profile evaluation actions are integrated directly into the Trainer Details modal window (`TrainerDetailModal`):

- **Modal Footer Actions Container:**
  - *Only visible when profile is in Pending review status:*
  - **Reject Button:** Soft-bordered red button with close icon (`XCircle`), clicking opens rejection reason dialog.
  - **Approve Button:** Emerald green button with checkmark icon (`CheckCircle2`), clicking opens confirmation modal to approve and activate account.
  - **Close Button:** Dismisses the modal window.
- **Approve Confirmation Modal:**
  - Distinct emerald checkmark icon with title "Approve Trainer Profile".
  - Informational summary of automated system actions: Account activated to `ACTIVE`, attached credentials approved, congratulatory email dispatched.
  - Cancel button and Confirm Approval button (with inline loading spinner during submission).
- **Reject Confirmation Modal:**
  - Amber warning icon with title "Reject Trainer Profile".
  - Multiline text area "Rejection Reason": Mandatory input field providing explanation why the application did not meet standards.
  - Immediate inline validation error if the user attempts to submit an empty reason (`EX-03`).
  - Cancel button and Confirm Rejection button.

## 3.55.1.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `id` | Unique identifier of the Trainer under evaluation |
| `status` | Review decision: `APPROVED` (Approve) or `REJECTED` (Reject) |
| `reason` | Formal explanation for rejection (mandatory when `status` = `REJECTED` per `EX-03`) |

### Validation Rules

- Request must carry a valid, unexpired JWT Bearer Token.
- User account role must be `Role.MANAGER` or `Role.SYSTEM_ADMIN`.
- The `status` field must strictly match one of the two allowed values: `APPROVED` or `REJECTED`.
- Existence constraint (`EX-01`): Trainer profile record must exist in the database.
- State conflict constraint (`EX-02`): Profile must currently be in `PENDING` status. If already `APPROVED` or `REJECTED`, system rejects re-processing.
- Rejection reason constraint (`EX-03`): When `status` is `REJECTED`, the `reason` field cannot be empty.
- Minimum accreditation constraint (`BR-013`): When `status` is `APPROVED`, the profile must have at least 1 attached fitness certificate.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `success` | Operation execution success status (`true`) |
| `message` | Informational result message ("Trainer profile approved successfully!" or "Trainer profile rejected successfully.") |
| `trainerId` | Unique identifier of the evaluated Trainer |
| `approvalStatus` | New profile approval state (`APPROVED` or `REJECTED`) |
| `reason` | Stored rejection reason (if rejected) |
