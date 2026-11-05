**ID and Name:**  
UC-29 Chat Real-time

**Created By:**  
CE180189 Trần Nhất Khang

**Date Created:**  
2026-11-05

**Primary Actor:**  
Customer, Personal Trainer

**Secondary Actors:**  
None

**Description:**  
Provides a direct, secure, bi-directional real-time messaging workspace between an authenticated Customer and an approved Personal Trainer. Messages are delivered instantaneously (< 200ms) over WebSocket (Socket.IO) and encrypted end-to-end and at rest using AES-256 (BR-058). Access is strictly restricted to assigned participants (BR-073). Customers can only initiate conversations and exchange messages if they possess an active, unexpired Personal Trainer package with available sessions (BR-114). Once a package expires or exhausts session credits, conversations transition into permanent Read-Only mode to preserve history while preventing new message submissions (BR-115).

**Trigger:**  
Customer or Personal Trainer opens the Chat portal (`/messages` or `/trainer/chat`) and selects a participant.

**Preconditions:**  
1. Both Customer and Trainer accounts are authenticated with active status (`accounts.status = 'ACTIVE'`).
2. Trainer profile has been approved by gym management (`trainers.approval_status = 'APPROVED'`).
3. For Customers initiating or sending messages: Customer holds an active Personal Trainer contract (`customer_packages`) with this trainer where `status = 'ACTIVE'`, `end_date >= CURRENT_DATE`, and `remaining_sessions > 0` (BR-114).

**Postconditions:**  
1. Chat messages are encrypted with AES-256 and persisted into the `messages` table (BR-058).
2. Real-time events (`new_message`, `message_notification`, `messages_read`) are emitted across dedicated rooms (`room_${user1}_${user2}`) and user-specific rooms (`user_${receiverId}`).
3. Read status (`isRead = true`) is updated upon participant viewing.

**Normal Flow:**  
1. Customer or Trainer navigates to the Chat interface.
2. System retrieves existing conversations, showing partner avatar, name, decrypted last message, timestamp, and unread counts.
3. User selects a conversation partner.
4. System establishes a WebSocket connection to the `/chat` namespace, joins the bilateral room, loads up to 100 recent decrypted messages, and marks unread messages as read (`isRead = true`).
5. User enters message content (and/or attaches a valid image/document within size constraints per BR-016).
6. System verifies package validity and eligibility (BR-114): package is active, unexpired, and has remaining sessions.
7. System encrypts text content using AES-256 and saves the record to the `messages` table (BR-058).
8. System broadcasts the message via WebSocket to the bilateral room and recipient's user channel.
9. Recipient receives the message instantaneously without page refresh.

**Alternative Flows:**  
- **AF-01. Expired or Consumed Package (Read-Only Mode - BR-115):**  
  At Step 6, if the customer's PT package has expired (`end_date < CURRENT_DATE`) or all sessions are used (`remaining_sessions = 0`), the system locks the message composer, disables the send button, displays a persistent banner indicating the package has expired, and provides a CTA button to renew or purchase a new PT package. Historical messages remain fully visible and searchable.

**Exceptions:**  
- **EX-01. Unauthorized Chat Access (Step 4, 7):** A user attempts to read or post messages in a room where they are neither the customer nor the trainer. System rejects the request with a `403 Forbidden` error (BR-073).
- **EX-02. Ineligible Customer / No Active Package (Step 6):** A customer without an active PT package with the trainer attempts to send a message. System rejects with a `403 Forbidden` error and `PACKAGE_INELIGIBLE` code (BR-114).
- **EX-03. Attachment Exceeds Limit (Step 5):** Uploaded image exceeds 5MB or document exceeds 10MB. System rejects with a `400 Bad Request` error (BR-016).
- **EX-04. Empty Message Submission (Step 5):** Both content and attachment URL are empty. System rejects with a `400 Bad Request` error.

**Priority:**  
High

**Frequency of Use:**  
High (Daily ongoing communication)

**Business Rules:**  
- **BR-016:** Media Upload Limits (Image <= 5MB, Document <= 10MB)
- **BR-058:** Message Encryption (TLS 1.3 & AES-256 storage)
- **BR-073:** Chat Privacy & Access Control (Zero peeping by staff/managers)
- **BR-087:** Session & Token Invalidation on Logout/Lock
- **BR-114:** PT Chat Eligibility Policy (Active package, end_date valid, remaining_sessions > 0)
- **BR-115:** Expired Package Chat Behavior & Read-Only Policy (Lock composer, preserve history, display renewal CTA)

**Other Information:**  
- **Security:** Messages are encrypted in transit via TLS 1.3/WSS and encrypted at rest using AES-256 standard. Privacy is strictly enforced between the customer and trainer; staff and managers cannot view private chats.
- **Authorization:** Restricted to authenticated Customer and Trainer roles via JWT access tokens.
- **Performance:** Instant message delivery with latency under 200ms via WebSocket connections.
- **Data Retention:** Chat history and media files are permanently preserved for workout tracking.

**Assumptions:**  
1. Both customer and trainer devices have an active internet connection supporting WebSocket.
2. The trainer profile is verified and approved by gym management.
3. The customer holds an active personal training package with remaining sessions to send messages.

---

## UML Diagrams

### 1. Class Diagram

```mermaid
classDiagram
    direction TB

    class MessagesPage {
        +partnerId: string
        +inputText: string
        +selectedFile: File
        +isSending: boolean
        +handleSubmit(e: FormEvent) Promise~void~
    }

    class ChatController {
        -chatService: ChatService
        +sendMessage(user: JwtPayload, dto: SendMessageDto) Promise~FormattedMessage~
    }

    class ChatService {
        -chatRepository: ChatRepository
        -key: Buffer
        -algorithm: string
        -encrypt(plainText: string) string
        +sendMessage(userId: string, role: string, dto: SendMessageDto) Promise~FormattedMessage~
    }

    class ChatRepository {
        -prisma: PrismaService
        +createMessage(data: object) Promise~any~
    }

    class SendMessageDto {
        +partnerId: string
        +content: string
        +attachmentUrl: string
    }

    class FormattedMessage {
        +id: string
        +cusId: string
        +trnId: string
        +senderType: string
        +content: string
        +attachmentUrl: string
        +isRead: boolean
        +sentAt: Date
        +isMe: boolean
    }

    MessagesPage ..> ChatController : invokes POST /api/chat/send
    ChatController --> ChatService : delegates
    ChatService --> ChatRepository : queries data
    ChatController ..> SendMessageDto : validates
    ChatController ..> FormattedMessage : returns
    ChatService ..> SendMessageDto : receives
    ChatService ..> FormattedMessage : maps & returns
```

### 2. Sequence Diagram: Real-time Message Sending (BR-058 & BR-114)

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Khách Hàng (Customer)
    participant UI as Next.js Client (/messages)
    participant Socket as Socket.IO Client
    participant Gateway as ChatGateway (/chat)
    participant Svc as ChatService
    participant DB as PostgreSQL
    actor Trainer as Huấn Luyện Viên (Trainer)

    Customer->>UI: 1. Nhập tin nhắn và gửi
    UI->>Socket: 2. emit("send_message", payload)
    Socket->>Gateway: 3. WS Event: send_message
    Gateway->>Svc: 4. sendMessage(userId, role, dto)
    Svc->>Svc: 5. checkPackageEligibility(cusId, trnId) (BR-114)
    Svc->>DB: 5.1. Query ACTIVE customer_packages
    DB-->>Svc: 5.2. Gói hợp lệ (status: ACTIVE, end_date >= today, sessions > 0)
    Svc->>Svc: 6. encrypt(content) with AES-256-GCM (BR-058)
    Svc->>DB: 7. INSERT INTO messages
    DB-->>Svc: 7.1. Message saved
    Svc-->>Gateway: 8. Return FormattedMessage
    Gateway->>Socket: 9. to("room_cus_trn").emit("new_message", savedMsg)
    Gateway->>Socket: 10. to("user_trnId").emit("message_notification")
    Socket-->>UI: 11. Cập nhật state & hiển thị bong bóng chat
    Socket-->>Trainer: 12. Real-time push: Tin nhắn hiển thị tức thì trên màn hình HLV (< 200ms)
```

### 3. Sequence Diagram: Read-Only Policy on Package Expiration (BR-115)

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Khách Hàng (Customer)
    participant UI as Next.js Client (/messages)
    participant Ctrl as ChatController
    participant Svc as ChatService
    participant Enc as ChatEncryptionService
    participant DB as PostgreSQL

    Customer->>UI: 1. Mở hội thoại với Huấn Luyện Viên
    UI->>Ctrl: 2. GET /api/chat/messages/:partnerId
    Ctrl->>Svc: 3. getMessages(userId, role, partnerId)
    Svc->>Svc: 4. checkPackageEligibility(cusId, trnId) (BR-114, BR-115)
    Svc->>DB: 4.1. Query customer_packages
    DB-->>Svc: 4.2. Gói hết hạn (end_date < today HOẶC remaining_sessions == 0)
    Svc->>DB: 5. UPDATE messages SET is_read = true WHERE sender_type = 'TRAINER'
    Svc->>DB: 6. Query raw messages
    DB-->>Svc: 6.1. Return Encrypted Messages
    loop Giải mã từng tin nhắn (BR-058)
        Svc->>Enc: 7. decrypt(cipherText)
        Enc-->>Svc: 7.1. Plain text
    end
    Svc-->>Ctrl: 8. Return { partner, messages, canChat: false, isReadOnly: true, packageInfo }
    Ctrl-->>UI: 9. 200 OK
    UI->>UI: 10. Khóa Input gõ tin nhắn (disabled), ẩn nút gửi
    UI->>UI: 11. Hiển thị Read-Only Amber Banner (BR-115)
    UI-->>Customer: 12. Hiển thị lịch sử chat đầy đủ + Nút CTA "Renew Package"
```
