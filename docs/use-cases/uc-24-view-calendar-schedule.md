# Use Case Specification: UC-24 View Calendar Schedule

**ID and Name:**  
UC-24 View Calendar Schedule

**Created By:**  
Đào Văn Hà Phương (CE181438)

**Date Created:**  
2026-10-22

**Primary Actor:**  
Customer

**Secondary Actors:**  
None

**Description:**  
Allows a gym customer to inspect their comprehensive workout calendar through an intuitive scheduling interface. The system visualizes personal training (PT) sessions booked with assigned trainers, confirmed group exercise classes, and upcoming workout reminders across weekly and monthly calendar views.

**Trigger:**  
Customer navigates to the workout calendar page (`/member/schedule` or `/member/calendar`).

**Preconditions:**  
1. Customer has an active, authenticated session in the system.
2. Customer possesses an active membership package or active personal training package.

**Postconditions:**  
The system renders the customer's personal training timeline with full session details, trainer tags, workout locations, and time slots.

**Normal Flow:**  
1. Customer selects the "Lịch tập" (Workout Schedule) tab on their dashboard.
2. The system retrieves scheduled personal training sessions, group fitness classes, and custom workout plans assigned to the customer.
3. The system renders an interactive calendar board displaying day columns, assigned workout time slots, and status badges (e.g., "Lịch hẹn" / Scheduled, "Hoàn thành" / Completed).
4. Customer can toggle between 1-week, 2-week, or monthly view modes.
5. Customer can click on any scheduled session tile to inspect assigned lesson plan details, exercises, sets, reps, and notes from their trainer.

**Alternative Flows:**  
- **Alt 1: No scheduled sessions found**
  - If the customer has not scheduled any workouts, the system renders an empty state illustration with an action button to "Đặt lịch tập với HLV" (Book workout with PT) or "Xem giáo án tự tập" (View self-guided plan).

**Business Rules:**  
- **BR-040 (Member Training Calendar):** The customer training calendar visualizes scheduled sessions mapped against standard gym operating hours and confirmed coach appointments.
