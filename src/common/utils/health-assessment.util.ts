/**
 * Kiểm tra xem học viên đã hoàn thành khảo sát sức khỏe ban đầu (Health Assessment) hay chưa.
 * Một bản khảo sát hợp lệ cần là JSON chứa đồng thời `medicalHistory` và `fitnessGoals`.
 */
export function isHealthAssessmentCompleted(
  healthNotes?: string | null,
): boolean {
  if (!healthNotes) return false;
  try {
    const assessment = JSON.parse(healthNotes);
    return Boolean(
      assessment && assessment.medicalHistory && assessment.fitnessGoals,
    );
  } catch {
    return false;
  }
}
