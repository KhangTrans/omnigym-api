# 3.16 Function: View Gym Information (UC-12)


## 3.16.1 Function Description

Interface:
A centralized administrative settings suite located at /admin/settings (accessible via /admin/gym-info). The interface is divided into 6 functional screens (tabs):
Screen 1 (General Profile): Brand identity, contact channels, address, and interactive Google Map preview.
Screen 2 (Operating Hours): Weekday, weekend, peak hours, and holiday schedules.
Screen 3 (Workout Zones): Catalog of specialized training zones with area, images, and equipment lists.
Screen 4 (Amenities): Feature grid to enable/disable available gym amenities.
Screen 5 (Gallery): Media gallery for gym promotional photographs.
Screen 6 (Gym Rules): List of gym regulations and membership conduct guidelines.
Data Processing Overview:
Data Loading: When entering the page, the client sends a GET /api/gym-info request. The backend retrieves the active GymInformation record from PostgreSQL via Prisma ORM and returns the unified JSON payload.
Tab Navigation: The user switches between the 6 tabs to inspect configurations.
Audit & Synchronization: When modifications are submitted via PUT /api/gym-info, the backend validates input DTOs, logs the Admin ID and IP for audit trails (BR-072), and commits the updates.

## 3.16.2 Screen Layout

Figure 3.16.1: Gym General Profile Tab
Figure 3.16.2: Operating Hours Tab
Figure 3.16.3: Workout Zones Management
Figure 3.16.34: Amenities & Facilities Tab
Figure 3.16.5: Gallery Media Tab
Figure 3.16.6:  Gym Rules & Conduct Tab
Figure 3.16.1: Screen 1 – Gym General Profile Tab (GymGeneralTab)
Elements: Gym Name, Slogan, Overview Description, Total Area, Established Year, Capacity, Hotline, Support Phone, Email, Website, Social Links (Facebook, Instagram), Address, and Google Maps Embed Preview.
Figure 3.16.2: Screen 2 – Operating Hours Tab (GymHoursTab)
Elements: Weekday Open/Close time pickers, Weekend Open/Close time pickers, Peak morning/evening hours, and Holiday note textarea.
Figure 3.16.3: Screen 3 – Workout Zones Management (GymZonesTab & WorkoutZoneModal)
Elements: Zone card grid (showing image, area badge, tag), "Thêm Không Gian Mới" button, modal inputs (Zone Name, Area, Tag, Image upload/URL, Highlights list, and Equipments list), Edit/Delete buttons.
Figure 3.16.4: Screen 4 – Amenities & Facilities Tab (GymAmenitiesTab)
Elements: Interactive amenity cards (Free Weights, Sauna, Yoga Studio, Swimming Pool, Lockers, Parking, Beverage Bar, High-speed Wi-Fi) with toggle switches and an active ratio counter (e.g., 8/8 tiện ích khả dụng).
Figure 3.16.5: Screen 5 – Gallery Media Tab (GymGalleryTab & UploadImageModal)
Elements: Image photo grid, image title caption, trash delete icon, and modal for uploading image files or pasting external URLs.
Figure 3.16.6: Screen 6 – Gym Rules & Conduct Tab (GymRulesTab)
Elements: Ordered rule list with sequential number badges, quick delete icons, new rule input field, and "Thêm quy định" button.

## 3.16.3 Function Details

Input Data

| Data Name | Description |
| :--- | :--- |
| name, slogan | Gym brand name and operational motto. |
| description | Detailed introduction of the gym center. |
| totalArea, capacity | Total gym area in square meters and maximum capacity. |
| establishedYear | Founding year (e.g., 2024). |
| address, mapEmbedUrl | Physical location and Google Map iframe link. |
| hotline, phone, email | Primary customer support contact channels. |
| website, facebook, instagram | Official digital channels and social media URLs. |
| weekdayOpen, weekdayClose | Operating timeframe from Monday to Friday (e.g., 05:30 - 22:00). |
| weekendOpen, weekendClose | Operating timeframe for Saturday & Sunday (e.g., 06:00 - 21:30). |
| peakHoursMorning, peakHoursEvening | High-traffic rush hour notations. |
| holidayNote | holidayNote |
| name, area, tag | Zone title, floor size, and category tag (weights, cardio, functional). |
| image, description | Zone cover photo URL and descriptive text. |
| highlights, equipments | Key training advantages and machine lists |
| id, name, enabled | Unique amenity ID, display label, and active status toggle. |
| id, title, url | Photographic record with image URL and descriptive title. |
| rules | List of official rules and code of conduct. |

Validation Rules
Permission: User must possess ADMIN or SYSTEM_ADMIN role to save modifications.
Format Checks:
Contact email must satisfy standard email syntax.
Hotline/phone must match valid telephone digit patterns.
Numerical fields (establishedYear, capacity) must be positive integers.
Time fields must follow HH:mm 24-hour time format.
Media Rules: Uploaded image files must not exceed 5MB in size.
Output Data

| Data Name | Description |
| :--- | :--- |
| HTTP Status Code | 200 OK on successful load / update; 401 Unauthorized or 403 Forbidden if permissions are insufficient. |
| Message | Response message (e.g., "Lấy thông tin phòng gym thành công" or "Cập nhật thông tin phòng gym thành công"). |
| Data Payload | Response message (e.g., "Lấy thông tin phòng gym thành công" or "Cập nhật thông tin phòng gym thành công"). |
| Toast Notification | Interactive green success alert ("Đã lưu toàn bộ thông tin phòng gym vào cơ sở dữ liệu") upon saving. |
