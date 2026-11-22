# 3.52.2 Function: View Gym Reviews Detail

## 3.52.2.1 Function Description
Interface: Web Management Portal - Gym Review Detail Modal (/admin/blog-reviews) (UC-52.2)

## 3.52.2.2 Screen Layout

Figure 3.52.2.1: Staff Gym Review Detail Modal

Header & Status Tag: Modal title 'Gym Review Details' with star icon, status badge ('Replied' in green or 'Pending Reply' in amber), and close button ('X').
Member Profile Card: Member avatar thumbnail, full name, member code badge ('CUS-XXXX'), gender, contact details (phone and email), and active membership package title.
Evaluation Rating & Date: Visual 5-star rating display with numeric score and localized submission date and time.
Qualitative Feedback Section: Full-text customer feedback container describing facility condition, hygiene, equipment, or staff services.
Official Response Box: Highlighted panel displaying official gym response text, responder identity, and reply timestamp (or dashed pending banner with shortcut 'Compose Reply' button if unreplied).
Modal Footer: Action button 'Close' to dismiss modal dialog.
Loading State: Displays skeleton cards while fetching review metadata from the server.
Empty / Error State: Displays error alert modal if review record is not found or has been deleted.

## 3.52.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique UUID of the gym review in URL path (Required, UUIDv4 format). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message. |
| id | Unique UUID of the gym review record. |
| rating | Submitted star rating score (1 to 5). |
| comment | Complete customer evaluation text. |
| replyComment | Official management/staff reply text (nullable). |
| createdAt | ISO 8601 creation timestamp. |
| formattedDate | Localized submission date and time string. |
| status | Response status string ('Replied' or 'Pending Reply'). |
| customerName | Full name of the reviewing customer. |
| customerCode | Unique member code identifier. |
| customerEmail | Registered email address of the customer. |
| customerPhone | Registered telephone number of the customer. |
| customerAvatar | Avatar image URL of the customer account. |
| customerGender | Gender specification of the customer. |
| packageName | Name of customer's active gym package. |
| packageType | Classification of active package (e.g., 'MEMBERSHIP'). |
