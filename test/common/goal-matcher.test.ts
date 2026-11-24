import {
  extractGoalsFromSpecialization,
  FitnessGoalEnum,
} from '../../src/common/utils/goal-matcher.util';

describe('extractGoalsFromSpecialization', () => {
  it('matches canonical specialization codes saved by the trainer form', () => {
    expect(
      extractGoalsFromSpecialization('FAT_LOSS,MUSCLE_GAIN'),
    ).toEqual(expect.arrayContaining([
      FitnessGoalEnum.FAT_LOSS,
      FitnessGoalEnum.MUSCLE_GAIN,
    ]));
  });

  it('continues matching legacy free-text specializations', () => {
    expect(
      extractGoalsFromSpecialization('Yoga & Pilates trị liệu phục hồi'),
    ).toContain(FitnessGoalEnum.REHABILITATION);
  });
});
