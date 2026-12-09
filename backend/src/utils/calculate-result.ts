import { ApiError } from './api-error.js';

import {
  ResultGrade,
  ResultStatus,
} from '../modules/results/result.types.js';

interface CalculatedResult {
  percentage: number;
  grade: ResultGrade;
  status: ResultStatus;
}

export const calculateResult = (
  obtainedMarks: number,
  totalMarks: number,
  passingMarks: number
): CalculatedResult => {
  if (
    !Number.isInteger(totalMarks) ||
    !Number.isInteger(passingMarks) ||
    totalMarks <= 0 ||
    passingMarks <= 0 ||
    passingMarks > totalMarks
  ) {
    throw new ApiError(
      400,
      'Invalid examination configuration'
    );
  }

  if (
    !Number.isInteger(obtainedMarks) ||
    obtainedMarks < 0 ||
    obtainedMarks > totalMarks
  ) {
    throw new ApiError(
      400,
      'Invalid obtained marks'
    );
  }

  const percentage =
    (obtainedMarks / totalMarks) * 100;

  const status =
    obtainedMarks >= passingMarks
      ? ResultStatus.PASS
      : ResultStatus.FAIL;

  let grade: ResultGrade;

  if (status === ResultStatus.FAIL) {
    grade = ResultGrade.F;
  } else if (percentage >= 90) {
    grade = ResultGrade.A_PLUS;
  } else if (percentage >= 80) {
    grade = ResultGrade.A;
  } else if (percentage >= 70) {
    grade = ResultGrade.B;
  } else if (percentage >= 60) {
    grade = ResultGrade.C;
  } else {
    grade = ResultGrade.D;
  }

  return {
    percentage: Number(percentage.toFixed(2)),
    grade,
    status,
  };
};