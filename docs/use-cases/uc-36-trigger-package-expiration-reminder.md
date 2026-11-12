**ID and Name:**  
UC-36 Trigger Package Expiration Reminder Notification

**Created By:**  
Dao Van Ha Phuong (CE181438)

**Date Created:**  
2026-10-27

**Primary Actor:**  
System Scheduler (Tiến trình quét tự động định kỳ Cron Job của hệ thống)

**Secondary Actors:**  
Customer (Khách hàng nhận thông báo), Push Notification Gateway (Cổng thông báo đẩy FCM / APNs)

**Description:**  
Hệ thống tự động thực thi tác vụ quét định kỳ hàng ngày đối với toàn bộ các hợp đồng gói tập đang hoạt động (`customer_packages` trạng thái `ACTIVE`). Hệ thống tính toán thời hạn sử dụng còn lại và số buổi tập PT chưa sử dụng, sau đó tự động phát hành thông báo nhắc nhở đến tài khoản khách hàng khi gói tập chạm các mốc quy định: 14 ngày, 7 ngày, 3 ngày, 24 giờ trước khi hết hạn, hoặc khi số buổi tập còn lại $\le 2$ buổi đối với gói tập có huấn luyện viên cá nhân (BR-060).

**Trigger:**  
Tiến trình lập lịch Cron Job tự động kích hoạt hàng ngày (hoặc Quản trị viên / Hệ thống kích hoạt thủ công thông qua endpoint `POST /api/notifications/cron/expiring-packages`).

**Preconditions:**  
1. Hệ thống OmniGym đang vận hành bình thường và kết nối ổn định đến cơ sở dữ liệu trung tâm.
2. Dịch vụ phân phối thông báo đẩy (FCM / APNs) hoạt động bình thường.
3. Trong cơ sở dữ liệu có các hợp đồng gói tập `customer_packages` ở trạng thái `ACTIVE` kèm thông tin khách hàng và tài khoản (`accounts`).

**Postconditions:**  
1. Các thông báo nhắc nhở gói tập sắp hết hạn được tạo lập thành công trong bảng `notifications` tương ứng với từng tài khoản khách hàng đủ điều kiện.
2. Khách hàng nhận được thông báo tức thời qua cổng thông báo đẩy (BR-059, BR-060) và hiển thị trên hòm thư thông báo hệ thống.
3. Hệ thống ghi nhận kết quả thực thi quét (số lượng hợp đồng đã kiểm tra, số lượng thông báo đã phát hành) vào nhật ký hệ thống (System Logs).

**Normal Flow:**  
1. Tiến trình hệ thống (System Scheduler) kích hoạt tác vụ quét tự động gói tập sắp hết hạn.
2. Dịch vụ `NotificationsService.scanAndNotifyExpiringPackages()` truy vấn tất cả các hợp đồng `customer_packages` đang có trạng thái `ACTIVE` từ cơ sở dữ liệu, kèm thông tin chi tiết gói tập (`packages`), hồ sơ khách hàng (`customers`) và tài khoản liên kết (`accounts`).
3. Với từng hợp đồng gói tập, hệ thống xác định thời điểm hết hạn (`endDate`) và số buổi tập còn lại (`remainingSessions`):
   - Tính toán số ngày còn lại đến khi hết hạn: $\Delta \text{days} = \lfloor(\text{endDate} - \text{now}) / (1000 \times 60 \times 60 \times 24)\rfloor$.
   - Tính toán số giờ còn lại: $\Delta \text{hours} = \lfloor(\text{endDate} - \text{now}) / (1000 \times 60 \times 60)\rfloor$.
4. Hệ thống kiểm tra điều kiện kích hoạt thông báo theo quy định **BR-060**:
   - Nếu $\Delta \text{days} = 14$: Gói tập hết hạn trong 14 ngày tới.
   - Nếu $\Delta \text{days} = 7$: Gói tập hết hạn trong 7 ngày tới.
   - Nếu $\Delta \text{days} = 3$: Gói tập hết hạn trong 3 ngày tới.
   - Nếu $\Delta \text{hours} \le 24$ và $\Delta \text{hours} > 0$: Gói tập sẽ hết hạn trong 24 giờ tới.
   - Nếu hợp đồng là gói tập có Huấn luyện viên (`remainingSessions` được theo dõi) và $0 < \text{remainingSessions} \le 2$: Gói PT sắp hết buổi tập.
5. Hệ thống kiểm tra trùng lặp: Xác minh xem trong ngày hiện tại tài khoản khách hàng đã nhận thông báo nhắc nhở tương tự cho gói tập này hay chưa. Nếu đã gửi, bỏ qua để tránh làm phiền khách hàng.
6. Hệ thống tạo mới bản ghi thông báo trong bảng `notifications` với loại `type = 'PAYMENT_SUCCESS'` (hoặc `PACKAGE_EXPIRING`), tiêu đề cảnh báo rõ ràng và liên kết điều hướng `linkUrl = '/tai-khoan?tab=packages'`.
7. Hệ thống chuyển tiếp thông báo đến cổng Push Notification Gateway để gửi thông báo đẩy tới thiết bị của khách hàng trong vòng 3 giây (BR-059).
8. Hệ thống tổng kết số lượng thông báo đã phát hành và kết thúc tiến trình quét.

**Alternative Flows:**  
- **AF-1. Gói tập không thuộc bất kỳ mốc cảnh báo nào (Bước 4):**  
  Nếu gói tập còn nhiều thời gian sử dụng (> 14 ngày) và số buổi tập còn > 2 buổi, hệ thống bỏ qua hợp đồng đó và chuyển sang kiểm tra hợp đồng tiếp theo.
- **AF-2. Quản trị viên kích hoạt quét thủ công:**  
  Quản trị viên gửi yêu cầu `POST /api/notifications/cron/expiring-packages` từ bảng điều khiển quản trị, hệ thống thực thi quy trình tương tự và trả về kết quả số lượng thông báo đã phát hành.

**Exceptions:**  
- **EX-01. Mất kết nối cơ sở dữ liệu khi đang quét:**  
  Hệ thống ghi nhận lỗi vào log hệ thống, hủy giao dịch hiện tại và lên lịch thử lại (Retry) trong phiên quét tiếp theo.

**Priority:**  
High (Chăm sóc khách hàng và gia hạn dịch vụ phòng gym)

**Frequency of Use:**  
Định kỳ hàng ngày (Chạy vào 00:00 hoặc 07:00 mỗi sáng)

**Business Rules:**  
- **BR-059 (Communications):** Thông báo đẩy (Push notification) phải được gửi qua FCM/APNs trong vòng 3 giây kể từ khi phát sinh sự kiện kích hoạt (lên lịch, hủy lịch, nhắc nhở, thanh toán). *(Push notifications are dispatched via FCM/APNs within 3 seconds of triggering event - booking, cancel, reminder).*
- **BR-060 (Package Expiration Notification):** Thông báo nhắc nhở gói tập sắp hết hạn (Package Expiration Notification) được hệ thống tự động gửi tới học viên theo các mốc: 14 ngày, 7 ngày, 3 ngày, 24 giờ trước thời điểm hết hạn của gói, hoặc khi số buổi tập còn lại nhỏ hơn hoặc bằng 2 buổi đối với gói tập có huấn luyện viên cá nhân (PT Package). *(Package expiration reminders are sent at 14 days, 7 days, 3 days, 24 hours prior to expiration, or when remaining PT sessions <= 2).*

**Other Information:**  
- Cơ chế chống spam (Debounce): Hệ thống chỉ gửi tối đa 1 thông báo nhắc hạn cho mỗi gói tập trong một ngày dương lịch.
