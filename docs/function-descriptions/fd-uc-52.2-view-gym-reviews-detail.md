# 3.52.2 Function: View Gym Reviews Detail (UC-52.2)

## 3.52.2.1 Function Description
- **Interface:** Web Management Portal - Gym Review Detail Modal (`/admin/reviews`) (UC-52.2)

---

## 3.52.2.2 Screen Layout

*[Insert UI screenshot here]*  
*Figure 3.52.2.1: Staff Gym Review Detail Modal*

- **Modal Header:** Star badge icon, modal title 'Gym Facility Review Details', monospace review identifier ('Review ID: {id}'), and dismiss button ('✕').
- **Member Profile Card:**
  - Avatar placeholder showing the member's first letter initial.
  - Member full name and customer code badge ('CUS-XXXXXX').
  - Contact information row displaying phone number and email address with respective icons.
  - Membership badge with package icon displaying the active membership package name.
- **Rating Score & Submission Date:**
  - 'Rating Score:' label with visual 5-star rating graphic and numeric indicator ('X / 5 stars').
  - Displayed review date and time with calendar icon, based on the last update when available.
- **Feedback Content Section:** Labeled 'Feedback Content (Facilities & Cleanliness)' presenting the member's qualitative comments in a dark panel.
- **Official Response Section:** Labeled 'Official Response from Gym' in emerald green, showing the staff's reply comment (rendered when review has been responded to).
- **Modal Footer Actions:**
  - 'Close' button to dismiss modal.
  - Contextual action button: 'Edit Reply' with pencil icon (if review is replied) or 'Compose Reply' with message icon (if review is pending reply).
- **Empty / Error State:** Toast error notification if the review record is not found.

---

## 3.52.2.3 Function Details

### Input Data

| Data Name | Description |
| :--- | :--- |
| Authorization | Bearer JWT token in HTTP request header authenticating Staff, Manager, or Admin session (Required). |
| id | Unique identifier of the gym review in the URL path (Required). |

### Output Data

| Data Name | Description |
| :--- | :--- |
| statusCode | HTTP response status code (200 OK). |
| message | Human-readable confirmation message ("Gym review details retrieved successfully."). |
| id | Unique UUID of the gym review record. |
| rating | Submitted star rating score (1 to 5). |
| comment | Complete customer evaluation text. |
| replyComment | Official management/staff reply text (or null). |
| createdAt | ISO 8601 creation timestamp. |
| updatedAt | ISO 8601 last update timestamp (or null). |
| formattedDate | Localized last update date and time, or creation date and time if no update exists. |
| editCount | Number of times the review has been edited. |
| isEdited | Boolean flag indicating whether the review has been modified. |
| status | Current response status ('Replied' or 'Pending Reply'). |
| targetType | Target entity type label ('Phòng gym'). |
| targetName | Facility target name ('OmniGym Fitness & Yoga Center'). |
| images | Array of image URLs; the current service returns an empty array. |
| customer | Member profile information object. |
| id | Unique UUID of the customer record, field of `customer`. |
| fullName | Full name of the reviewing customer, field of `customer`. |
| customerCode | Unique membership code identifier, field of `customer`. |
| email | Registered email address of the customer, field of `customer`. |
| phone | Registered telephone number of the customer, field of `customer`. |
| avatarUrl | Avatar image URL of the member account (or null), field of `customer`. |
| gender | Gender specification of the customer (or null), field of `customer`. |
| packageName | Name of customer's active membership package, field of `customer`. |
| packageType | Classification type of active package ('MEMBERSHIP'), field of `customer`. |
