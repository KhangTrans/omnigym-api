**ID and Name:**  
UC-07 Calculate Fitness Metrics

**Created By:**  
MinhLKB

**Date Created:**  
2026-09-21

**Primary Actor:**  
Guest, Customer

**Secondary Actors:**  
None

**Description:**  
Allows guests and customers to input basic physical and biometric parameters to compute key fitness indicators. The system calculates standardized body metrics including Body Mass Index (BMI), Basal Metabolic Rate (BMR), and Total Daily Energy Expenditure (TDEE), and delivers preliminary nutritional and workout guidance. This provides users with actionable insights into their fitness baseline.

**Trigger:**  
User accesses the fitness metric calculation tool and submits physical parameters.

**Preconditions:**  
1. The gym management system is operational and accessible.
2. User has navigated to the fitness metric calculation page.

**Postconditions:**  
1. The system calculates and displays the user's BMI, BMR, and TDEE along with tailored baseline recommendations.

**Normal Flow:**  
1. User accesses the fitness metric calculation page.
2. System displays the metric calculator form requesting gender, age, height, weight, and daily activity level.
3. User enters biometric measurements and selects daily physical activity level.
4. User submits the calculation request.
5. System validates the entered biometric parameters for logical numeric ranges.
6. System computes Body Mass Index (BMI), Basal Metabolic Rate (BMR), and Total Daily Energy Expenditure (TDEE) based on standard physiological formulas.
7. System generates baseline dietary caloric recommendations and exercise suggestions corresponding to the calculated metrics.
8. System displays the calculated health metrics and guidance to the user.

**Alternative Flows:**  
N/A

**Exceptions:**  
- EX-01. Invalid Biometric Inputs (Step 5): The user enters non-numeric values, negative numbers, or physically improbable values for height, weight, or age. System rejects the calculation, highlights the invalid input fields, and prompts the user to enter valid values.
- EX-02. Missing Required Input Fields (Step 5): One or more required fields such as gender, height, or activity level are left blank. System halts the calculation and requests the user to complete all required entries.

**Priority:**  
Medium

**Frequency of Use:**  
High (Daily)

**Business Rules:**  
BR-038

- **BR-038 (Physiological Biometric Range):** Dữ liệu đo chỉ số cơ thể phải nằm trong khoảng sinh lý cho phép của con người: tuổi từ 10 đến 120, chiều cao từ 50 đến 250 cm, cân nặng từ 20 đến 300 kg (Body measurement inputs and physical assessment metrics must enforce realistic human physiological bounds).

**Other Information:**  
- Security: Calculations are executed in-session; guest biometric inputs are not permanently stored in the database.
- Authorization: Publicly usable by both guests and registered customers without authentication.
- Data Integrity: Computation adheres to established scientific formulas (e.g., Mifflin-St Jeor equation for BMR and standard BMI formulas).
- Notification: None.

**Assumptions:**  
1. Metric calculations serve as informational guidance rather than clinical medical diagnoses.
2. Standard metric units (kilograms and centimeters) are applied for biometric processing.
