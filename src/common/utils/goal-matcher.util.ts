export enum FitnessGoalEnum {
  FAT_LOSS = 'FAT_LOSS',
  MUSCLE_GAIN = 'MUSCLE_GAIN',
  STRENGTH = 'STRENGTH',
  ENDURANCE = 'ENDURANCE',
  REHABILITATION = 'REHABILITATION',
}

export const GOAL_LABELS: Record<FitnessGoalEnum, string> = {
  [FitnessGoalEnum.FAT_LOSS]: 'Giảm mỡ & Giảm cân',
  [FitnessGoalEnum.MUSCLE_GAIN]: 'Tăng cơ & Thể hình',
  [FitnessGoalEnum.STRENGTH]: 'Tăng sức mạnh (Strength)',
  [FitnessGoalEnum.ENDURANCE]: 'Sức bền & Thể lực (Endurance)',
  [FitnessGoalEnum.REHABILITATION]: 'Phục hồi chức năng (Rehab)',
};

/**
 * Bộ từ điển ánh xạ từ khóa (tiếng Việt có dấu, không dấu và tiếng Anh)
 * sang các mã mục tiêu thể hình chuẩn hóa.
 */
export const GOAL_KEYWORDS: Record<FitnessGoalEnum, string[]> = {
  [FitnessGoalEnum.FAT_LOSS]: [
    'giam mo',
    'giảm mỡ',
    'fat loss',
    'giam can',
    'giảm cân',
    'weight loss',
    'dot mo',
    'đốt mỡ',
    'lean',
    'cardio',
    'siet co',
    'siết cơ',
    'giam beo',
    'giảm béo',
    'toning',
  ],
  [FitnessGoalEnum.MUSCLE_GAIN]: [
    'tang co',
    'tăng cơ',
    'muscle',
    'hypertrophy',
    'bodybuilding',
    'the hinh',
    'thể hình',
    'tang can',
    'tăng cân',
    'phat trien co',
    'phát triển cơ',
    'bulking',
    'fitness',
  ],
  [FitnessGoalEnum.STRENGTH]: [
    'suc manh',
    'sức mạnh',
    'strength',
    'powerlifting',
    'nang ta',
    'nâng tạ',
    'heavy lifting',
    'suc keo',
    'sức kéo',
  ],
  [FitnessGoalEnum.ENDURANCE]: [
    'suc ben',
    'sức bền',
    'endurance',
    'marathon',
    'chay bo',
    'chạy bộ',
    'stamina',
    'the luc',
    'thể lực',
    'calisthenics',
    'crossfit',
    'hiit',
    'aerobic',
  ],
  [FitnessGoalEnum.REHABILITATION]: [
    'phuc hoi',
    'phục hồi',
    'rehab',
    'rehabilitation',
    'tri lieu',
    'trị liệu',
    'chan thuong',
    'chấn thương',
    'xương khớp',
    'xuong khop',
    'cột sống',
    'cot song',
    'posture',
    'chỉnh dáng',
    'chinh dang',
  ],
};

/**
 * Chuẩn hóa chuỗi bằng cách xóa dấu tiếng Việt và chuyển sang chữ thường
 */
export function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * Bóc tách và phát hiện các mục tiêu chuyên môn từ chuỗi specialization của Huấn luyện viên
 */
export function extractGoalsFromSpecialization(
  specialization: string | null | undefined,
): FitnessGoalEnum[] {
  if (!specialization || !specialization.trim()) {
    return [];
  }

  const rawLower = specialization.toLowerCase();
  const unaccented = removeVietnameseTones(specialization);
  const matchedGoals = new Set<FitnessGoalEnum>();

  for (const [goalKey, keywords] of Object.entries(GOAL_KEYWORDS) as [
    FitnessGoalEnum,
    string[],
  ][]) {
    // 1. Kiểm tra trực tiếp xem có chứa mã enum không (ví dụ "FAT_LOSS,MUSCLE_GAIN")
    if (rawLower.includes(goalKey.toLowerCase())) {
      matchedGoals.add(goalKey);
      continue;
    }

    // 2. So khớp từ khóa qua tiếng Việt có dấu và không dấu
    const isMatched = keywords.some((kw) => {
      const kwLower = kw.toLowerCase();
      const kwUnaccented = removeVietnameseTones(kw);
      return rawLower.includes(kwLower) || unaccented.includes(kwUnaccented);
    });

    if (isMatched) {
      matchedGoals.add(goalKey);
    }
  }

  // 3. Quy tắc hỗ trợ mặc định: Nếu HLV ghi chung chung là "Gym" hoặc "Fitness toàn diện"
  if (
    matchedGoals.size === 0 &&
    (unaccented.includes('gym') ||
      unaccented.includes('fitness') ||
      unaccented.includes('toan dien'))
  ) {
    matchedGoals.add(FitnessGoalEnum.FAT_LOSS);
    matchedGoals.add(FitnessGoalEnum.MUSCLE_GAIN);
  }

  return Array.from(matchedGoals);
}
