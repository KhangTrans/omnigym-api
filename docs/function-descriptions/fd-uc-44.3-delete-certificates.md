# 3.44.3 Function: Delete Certificates (UC-44.3)

## 3.44.3.1 Function Description

- **Primary Actor:** Trainer
- **Interface:** Web Page (`/trainer/profile`) — Trainer Profile Screen (Section: Professional Certificates & Credentials) -> Confirmation Modal Dialog.
- **Data Processing Overview:**
  - **Receive:** Accept certificate deletion request (`DELETE /api/trainers/certificates/:id`) along with JWT Bearer Token in `Authorization` header and path parameter `id` (`certId`).
  - **Validate Session & Role:** Authenticate active session via `JwtAuthGuard`, verify role permissions via `RolesGuard` (`TRAINER`, `MANAGER`, `SYSTEM_ADMIN`), and extract user identifier `userId` (`sub`) from token payload.
  - **Check Existence & Ownership:** Query `trainer_certificates` table by primary key `id = :certId`. If the record does not exist or `cert.trainerId !== userId`, reject the request and return HTTP 404 `NotFoundException` ("Không tìm thấy chứng chỉ hoặc bạn không có quyền xóa chứng chỉ này") (EX-01, EX-02).
  - **Enforce Business Constraints (BR-014 - Minimum Qualification Rule):** 
    - If the target certificate has review status `APPROVED`, verify that the trainer maintains at least one other verified credential.
    - Query count of approved certificates: `prisma.trainerCertificate.count({ where: { trainerId: userId, status: 'APPROVED' } })`.
    - If `approvedCount <= 1`, abort deletion and return HTTP 400 `BadRequestException` ("Không thể xóa chứng chỉ này. Huấn luyện viên bắt buộc phải duy trì ít nhất 1 chứng chỉ chuyên môn đã được xác thực trên hồ sơ") (EX-03).
  - **Execute Deletion:** Remove the certificate record from `trainer_certificates` table via `prisma.trainerCertificate.delete({ where: { id: certId } })`.
  - **Return:** Return HTTP 200 OK with response payload `{ success: true, message: 'Đã xóa chứng chỉ thành công.' }`.
  - **Client UI Update:** On receiving HTTP 200, close the confirmation modal, display success toast ("Đã xóa chứng chỉ thành công khỏi hồ sơ!"), and re-fetch trainer profile to immediately refresh the credentials list and public profile badges.

---

## 3.44.3.2 Screen Layout

*Figure 44.3: Delete Certificate Confirmation Dialog*

The certificate deletion interaction is initiated directly from the certificate list card and handled via a dedicated modal confirmation dialog:

- **Trigger Button (Certificate Card):**
  - Located in the actions toolbar of each certificate item on the Trainer Profile page.
  - Rendered as a red-tinted text button with trash icon (`Trash2`) labeled "Xóa".
  - Clicking sets `certToDelete` state and opens the confirmation modal.
- **Confirmation Modal Dialog:**
  - **Modal Header:** Danger icon container with red-tinted border/background, bold title "Xác nhận xóa chứng chỉ" (Confirm Certificate Deletion), and subtitle "Hành động này không thể hoàn tác" (This action cannot be undone).
  - **Target Certificate Info Box:** Dark callout container with border highlighting:
    - Text prompt: "Bạn có chắc chắn muốn xóa chứng chỉ:"
    - Certificate Name: Bold white font displaying the certificate title (`certToDelete.name`).
    - **Verified Warning Callout (Conditional):** If `certToDelete.status === 'APPROVED'`, displays an amber warning message: *"Lưu ý: Đây là chứng chỉ đã được Quản lý xác thực. Nếu xóa, chứng chỉ sẽ bị gỡ bỏ khỏi hồ sơ công khai của bạn."* (Notice: This certificate has been verified by Management. Deleting it will revoke verification badges and update your public profile).
  - **Modal Footer Actions:**
    - **"Hủy" Button (Cancel):** Outline secondary button, closes the modal and preserves the certificate record (`setCertToDelete(null)`).
    - **"Xác nhận xóa" Button (Destructive Confirm):** Red destructive action button. When clicked, dispatches the HTTP DELETE request, enters loading state with spinning loader (`Loader2`) and label "Đang xóa...", and disables actions to prevent duplicate submissions.
- **Toast Notifications:**
  - **Success Toast:** Green banner "Đã xóa chứng chỉ thành công khỏi hồ sơ!" on HTTP 200 response.
  - **Error Toast:** Red banner presenting the specific failure reason (e.g., minimum verified certificate requirement or unauthorized access).

---

## 3.44.3.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| `Authorization` | JWT Bearer Token provided in HTTP Request Header for trainer session authentication (`Bearer <token>`). |
| `id` | Unique UUID of the certificate record to delete (passed as URL path parameter). |

### Validation Rules

- **Active Session:** Must provide a valid, unexpired JWT Bearer Token belonging to `TRAINER` (or `MANAGER`, `SYSTEM_ADMIN`).
- **UUID Format:** The certificate identifier `id` must be a valid UUID string.
- **Existence Check (EX-01):** The certificate record must exist in the `trainer_certificates` table.
- **Ownership Constraint (EX-02):** Trainers can only delete certificates linked to their own account (`cert.trainerId === userId`). Accessing or attempting to delete another trainer's certificate returns HTTP 404 `NotFoundException`.
- **Minimum Qualification Enforcement (BR-014):**
  - If the certificate status is `PENDING` or `REJECTED`, deletion is unrestricted.
  - If the certificate status is `APPROVED`, the trainer must possess at least one other `APPROVED` certificate. Deleting the last remaining approved certificate is strictly prohibited to guarantee that active Personal Trainers continuously maintain accredited credentials on their professional profile.

### Output Data

| Data Name | Description |
| :--- | :--- |
| `success` | Operation success status flag (`true`). |
| `message` | User-facing confirmation message: "Đã xóa chứng chỉ thành công." |
