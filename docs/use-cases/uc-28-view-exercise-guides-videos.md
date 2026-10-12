**ID and Name:**  
UC-28 View Exercise Guides/Videos

**Created By:**  
OmniGym Team

**Date Created:**  
2026-10-09

**Primary Actor:**  
Customer

**Secondary Actors:**  
None

**Description:**  
Allows a customer to look up comprehensive technical guides and demonstration videos for specific exercises within their training roadmap or the gym exercise catalog. The system streams high-definition demonstration videos, visualizes targeted primary and secondary muscle groups, provides step-by-step biomechanical execution instructions, and highlights safety precautions to prevent training injuries.

**Trigger:**  
Customer taps or clicks on an exercise item within their roadmap or searches for an exercise in the guide library.

**Preconditions:**  
1. The gym management system is operational.
2. The user is authenticated with a Customer account.
3. The target exercise exists in the system exercise repository with associated media assets.

**Postconditions:**  
1. The system displays the exercise guide page with functional video playback, anatomical muscle diagrams, and safety tips.

**Normal Flow:**  
1. **Customer** selects an exercise from the training roadmap or exercise list to view instructions.
2. **System** retrieves exercise data including demonstration video URL, target muscle groups, required gym equipment, step-by-step technique instructions, and safety precautions.
3. **System** loads and initializes the video player alongside anatomical muscle highlight diagrams.
4. **System** displays the detailed guide interface showing execution steps, breathing techniques, and common error warnings.
5. **Customer** plays the video demonstration and reviews proper posture guidance and injury prevention tips.

**Alternative Flows:**  
- **AF-1. Search Alternative Exercise (Step 4):**  
Customer browses alternative exercises targeting the same muscle group if required equipment is unavailable. System queries and displays alternative exercises matching the same muscle group.

**Exceptions:**  
- **EX-01. Video Stream Unavailable (Step 3):**  
The CDN video asset cannot be loaded due to a network disruption. System displays a fallback placeholder notice and presents text instructions and static illustration diagrams.
- **EX-02. Exercise Not Found (Step 2):**  
The exercise identifier is invalid or has been unpublished. System notifies the customer and returns to the previous roadmap screen.

**Priority:**  
Medium

**Frequency of Use:**  
High (During workouts at the gym)

**Business Rules:**

**Other Information:**  
- Security: Media assets are served via secure HTTPS content delivery endpoints.
- Authorization: Accessible to registered customers; public standard exercises can also be accessed without plan restrictions.
- Data Integrity: Demonstration videos and technique guides are curated and validated by certified gym trainers and managers.
- Notification: None.

**Assumptions:**  
1. Demonstration videos and technical guides are standardized across the single gym facility.
2. The customer device has adequate internet connectivity and video playback support.
