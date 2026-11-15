# USE CASE SPECIFICATION: UC-36 TRIGGER PACKAGE EXPIRATION REMINDER

| Field | Content |
|---|---|
| **ID and Name:** | UC-36: Trigger Package Expiration Reminder |
| **Created By:** | PhuongDVH |
| **Date Created:** | 2026-11-01 |
| **Primary Actor:** | Automated System Cron Job |
| **Secondary Actors:** | Customer, Personal Trainer |
| **Description:** | An automated scheduled background job runs daily to inspect active customer packages approaching their expiration dates or reaching low session thresholds. The system generates and dispatches automated reminder notifications and emails to customers and assigned trainers. |
| **Trigger:** | System cron scheduler fires the daily package expiration audit job at configured time (07:00 AM daily). |
| **Preconditions:** | 1. Background worker / cron job service is operational.<br>2. Database has active customer packages with valid end dates or remaining sessions. |
| **Postconditions:** | 1. Expiration reminder notifications and emails are dispatched to qualifying customers and trainers.<br>2. Audit log records the number of notifications dispatched. |
| **Normal Flow:** | 1. **Automated System Cron Job** fires the daily package audit task at 07:00 AM via scheduled background service.<br>2. **System** queries all `customer_packages` records with status `ACTIVE` expiring within 7 days, 3 days, or having $\le 2$ remaining sessions.<br>3. **System** generates expiration reminder records for qualifying customers and assigned trainers.<br>4. **System** dispatches push notifications and emails via MailService containing package name, remaining sessions, expiration date, and renewal links.<br>5. **System** logs the completion of the expiration reminder batch run with total notices sent and timestamps. |
| **Alternative Flows:** | - **AF-1. No Qualifying Packages:**<br>If no customer packages meet expiration warning criteria on that day, system logs a zero-count completion and terminates the job cleanly. |
| **Exceptions:** | - **EX-01. Database Connection Failure (Step 2):**<br>Cron job cannot connect to the database. System logs critical error to Winston logger and retries after configured delay.<br>- **EX-02. Mail Dispatch Error (Step 4):**<br>Mail delivery service fails for individual recipients. System logs failed recipient IDs and continues processing remaining notifications. |
| **Priority:** | High |
| **Frequency of Use:** | Daily (Scheduled) |
| **Business Rules:** |  - **BR-027 (Package Management):** Các buổi tập PT chưa sử dụng sẽ tự động hết hạn và bị vô hiệu hóa khi thời hạn của gói tập kết thúc về 0 ngày. *(Unused PT sessions automatically expire and become void once the package validity duration reaches zero.)*<br>- **BR-059 (Communications):** Thông báo đẩy (Push notification) phải được gửi qua FCM/APNs trong vòng 3 giây kể từ khi phát sinh sự kiện kích hoạt. *(Push notifications are dispatched via FCM/APNs within 3 seconds of triggering event (booking, cancel, reminder).)*<br>- **BR-060 (Expiration Alert):** Hệ thống tự động gửi thông báo nhắc hạn gói tập theo các mốc: 14 ngày, 7 ngày, 3 ngày và 24 giờ trước khi hết hạn. *(System triggers automatic package expiration notifications at 14 days, 7 days, 3 days, and 24 hours prior to expiry.)*  |
| **Other Information:** | - Security: Automated internal service execution with no external API exposure.<br>- Authorization: Executed under system service account permissions.<br>- Data Integrity: Dispatched notification flags prevent duplicate alerts within the same threshold period.<br>- Notification: Dispatches in-app notifications and email alerts. |
| **Assumptions:** | All packages are registered within the single gym facility environment. |
