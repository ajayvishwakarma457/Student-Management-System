import type {
  Grade,
  ResultCalculation,
} from '../types/result.types';

export function calculateResult(
  marksObtained: number,
  totalMarks: number,
  passingMarks: number
): ResultCalculation {
  if (
    !Number.isInteger(marksObtained) ||
    !Number.isInteger(totalMarks) ||
    !Number.isInteger(passingMarks) ||
    totalMarks <= 0 ||
    passingMarks <= 0 ||
    passingMarks > totalMarks ||
    marksObtained < 0 ||
    marksObtained > totalMarks
  ) {
    throw new Error('Invalid examination marks.');
  }

  const rawPercentage =
    (marksObtained / totalMarks) * 100;

  const percentage = Number(
    rawPercentage.toFixed(2)
  );

  const status =
    marksObtained >= passingMarks
      ? 'PASS'
      : 'FAIL';

  let grade: Grade;

  if (status === 'FAIL') {
    grade = 'F';
  } else if (rawPercentage >= 90) {
    grade = 'A+';
  } else if (rawPercentage >= 80) {
    grade = 'A';
  } else if (rawPercentage >= 70) {
    grade = 'B+';
  } else if (rawPercentage >= 60) {
    grade = 'B';
  } else if (rawPercentage >= 50) {
    grade = 'C';
  } else {
    grade = 'D';
  }

  return {
    percentage,
    grade,
    status,
  };
}