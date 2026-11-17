import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CalculateFitnessDto } from '../../src/fitness/dto/calculate-fitness.dto';

describe('Fitness input validation boundaries', () => {
  const validInput = { gender: 'male', age: 30, heightCm: 170, weightKg: 70, activityLevel: 'sedentary' };
  it.each([
    ['age', 9, false], ['age', 10, true], ['age', 11, true],
    ['age', 119, true], ['age', 120, true], ['age', 121, false],
    ['heightCm', 49.9, false], ['heightCm', 50, true], ['heightCm', 50.1, true],
    ['heightCm', 249.9, true], ['heightCm', 250, true], ['heightCm', 250.1, false],
    ['weightKg', 19.9, false], ['weightKg', 20, true], ['weightKg', 20.1, true],
    ['weightKg', 299.9, true], ['weightKg', 300, true], ['weightKg', 300.1, false],
  ])('%s = %s validation should be %s', async (field, value, valid) => {
    const dto = plainToInstance(CalculateFitnessDto, { ...validInput, [field]: value });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === field)).toBe(!valid);
  });
  it('rejects a fractional age even when within the range', async () => {
    const errors = await validate(plainToInstance(CalculateFitnessDto, { ...validInput, age: 20.5 }));
    expect(errors.find((error) => error.property === 'age')?.constraints).toHaveProperty('isInt');
  });
});
