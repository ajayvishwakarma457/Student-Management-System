import { Types } from 'mongoose';

import type {
  ClientSession,
  FilterQuery,
  PipelineStage,
} from 'mongoose';

import { Result } from './result.model.js';

import '../students/student.model.js';
import '../exams/exam.model.js';
import '../subjects/subject.model.js';
import '../courses/course.model.js';
import '../teachers/teacher.model.js';

import {
  ResultGrade,
  ResultStatus,
} from './result.types.js';

import type { IResult } from './result.types.js';

import type {
  CreateResultInput,
  UpdateResultInput,
  ResultQueryInput,
  ReportCardQueryInput,
} from './result.validation.js';

// Internal repository input
type CreateResultData = CreateResultInput & {
  grade: ResultGrade;
  status: ResultStatus;
};

// Internal update input
type UpdateResultData = UpdateResultInput & {
  grade?: ResultGrade;
  status?: ResultStatus;
};

// Nested relationship population
const resultPopulation = [
  {
    path: 'studentId',

    select: 'studentCode firstName lastName email status',
  },
  {
    path: 'examId',

    select: 'name examDate totalMarks passingMarks subjectId',

    populate: {
      path: 'subjectId',

      select: 'subjectCode name credits courseId',

      populate: {
        path: 'courseId',

        select: 'courseCode name teacherId',

        populate: {
          path: 'teacherId',

          select: 'teacherCode firstName lastName',
        },
      },
    },
  },
];

// Examination statistics response
interface ExamStatistics {
  totalResults: number;
  passed: number;
  failed: number;
  averageMarks: number | null;
  highestMarks: number | null;
  lowestMarks: number | null;
  passPercentage: number | null;
  gradeDistribution: Record<ResultGrade, number>;
}


export const resultRepository = {
  // All CRUD methods

  async create(data: CreateResultData, session?: ClientSession) {
    const result = new Result(data);
    await result.save({ session });

    await result.populate(resultPopulation.map(item => ({ ...item, options: { session }, ordered: true })));

    return result.toObject();
  },

  async findAll(query: ResultQueryInput) {
    const {
      page,
      limit,
      studentId,
      examId,
      grade,
      status,
      sortBy,
      sortOrder,
    } = query;

    const filter: FilterQuery<IResult> = {};

    if (studentId) filter.studentId = studentId;
    if (examId) filter.examId = examId;
    if (grade) filter.grade = grade;
    if (status) filter.status = status;

    const skip = (page - 1) * limit;
    const direction: 1 | -1 = sortOrder === 'asc' ? 1 : -1;
    const sort = { [sortBy]: direction, _id: direction };

    const [results, total] = await Promise.all([
      Result.find(filter)
        .populate(resultPopulation)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      Result.countDocuments(filter).exec(),
    ]);

    return {
      results,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  },

  async findById(id: string, session?: ClientSession) {
    return Result.findById(id).session(session ?? null)
      .populate(resultPopulation.map(item => ({ ...item, ordered: true })))
      .lean()
      .exec();
  },

  // Get raw result by ID
async findRawById(id: string, session?: ClientSession) {
  return Result.findById(id).session(session ?? null)
    .lean()
    .exec();
},

  async findByStudentId(studentId: string, query: ResultQueryInput) {
    return this.findAll({ ...query, studentId });
  },

  async findByExamId(examId: string, query: ResultQueryInput) {
    return this.findAll({ ...query, examId });
  },

  async findByStudentAndExam(studentId: string, examId: string, session?: ClientSession) {
    return Result.findOne({ studentId, examId }).session(session ?? null)
      .lean()
      .exec();
  },

  async updateById(id: string, data: UpdateResultData, session?: ClientSession) {
    return Result.findByIdAndUpdate(
      id,
      { $set: Object.fromEntries(Object.entries(data).filter(([key, value]) => ['obtainedMarks', 'grade', 'status', 'remarks'].includes(key) && value !== undefined)) },
      { new: true, runValidators: true, session }
    )
      .populate(resultPopulation.map(item => ({ ...item, ordered: true })))
      .lean()
      .exec();
  },

  async deleteById(id: string, session?: ClientSession) {
    return Result.findByIdAndDelete(id).session(session ?? null)
      .lean()
      .exec();
  },

  // Student report card aggregation

  async getStudentReportCard(
    studentId: string,
    query: ReportCardQueryInput
  ) {
    const match: Record<string, unknown> = {
      studentId: new Types.ObjectId(studentId),
    };

    const pipeline: PipelineStage[] = [
      { $match: match },
      {
        $lookup: {
          from: 'exams',
          localField: 'examId',
          foreignField: '_id',
          as: 'exam',
        },
      },
      { $unwind: '$exam' },
      {
        $lookup: {
          from: 'subjects',
          localField: 'exam.subjectId',
          foreignField: '_id',
          as: 'subject',
        },
      },
      { $unwind: '$subject' },
    ];

    if (query.subjectId) {
      pipeline.push({
        $match: { 'subject._id': new Types.ObjectId(query.subjectId) },
      });
    }

    if (query.courseId) {
      pipeline.push({
        $match: { 'subject.courseId': new Types.ObjectId(query.courseId) },
      });
    }

    pipeline.push(
      {
        $project: {
          _id: 1,
          studentId: 1,
          examId: 1,
          obtainedMarks: 1,
          grade: 1,
          status: 1,
          remarks: 1,
          createdAt: 1,
          updatedAt: 1,
          exam: {
            _id: '$exam._id',
            name: '$exam.name',
            examDate: '$exam.examDate',
            totalMarks: '$exam.totalMarks',
            passingMarks: '$exam.passingMarks',
          },
          subject: {
            _id: '$subject._id',
            subjectCode: '$subject.subjectCode',
            name: '$subject.name',
            credits: '$subject.credits',
            courseId: '$subject.courseId',
          },
        },
      },
      { $sort: { 'exam.examDate': 1, _id: 1 } }
    );

    const results = await Result.aggregate(pipeline).exec();
    const totalMarks = results.reduce(
      (sum, result) => sum + result.exam.totalMarks,
      0
    );
    const obtainedMarks = results.reduce(
      (sum, result) => sum + result.obtainedMarks,
      0
    );
    const passed = results.filter(
      (result) => result.status === ResultStatus.PASS
    ).length;

    return {
      studentId: new Types.ObjectId(studentId),
      results,
      summary: {
        totalSubjects: results.length,
        totalMarks,
        obtainedMarks,
        percentage: totalMarks
          ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2))
          : null,
        passed,
        failed: results.length - passed,
      },
    };
  },

  // Examination statistics aggregation

  async getExamStatistics(examId: string): Promise<ExamStatistics> {
    const [statistics] = await Result.aggregate<{
      totalResults: number;
      passed: number;
      failed: number;
      averageMarks: number | null;
      highestMarks: number | null;
      lowestMarks: number | null;
      grades: Array<{ _id: ResultGrade; count: number }>;
    }>([
      { $match: { examId: new Types.ObjectId(examId) } },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalResults: { $sum: 1 },
                passed: {
                  $sum: {
                    $cond: [{ $eq: ['$status', ResultStatus.PASS] }, 1, 0],
                  },
                },
                failed: {
                  $sum: {
                    $cond: [{ $eq: ['$status', ResultStatus.FAIL] }, 1, 0],
                  },
                },
                averageMarks: { $avg: '$obtainedMarks' },
                highestMarks: { $max: '$obtainedMarks' },
                lowestMarks: { $min: '$obtainedMarks' },
              },
            },
          ],
          grades: [
            { $group: { _id: '$grade', count: { $sum: 1 } } },
          ],
        },
      },
      {
        $project: {
          summary: { $arrayElemAt: ['$summary', 0] },
          grades: 1,
        },
      },
      {
        $project: {
          totalResults: '$summary.totalResults',
          passed: '$summary.passed',
          failed: '$summary.failed',
          averageMarks: '$summary.averageMarks',
          highestMarks: '$summary.highestMarks',
          lowestMarks: '$summary.lowestMarks',
          grades: 1,
        },
      },
    ]).exec();

    const totalResults = statistics?.totalResults ?? 0;
    const gradeDistribution = Object.values(ResultGrade).reduce(
      (distribution, grade) => {
        distribution[grade] = statistics?.grades.find(
          (item) => item._id === grade
        )?.count ?? 0;
        return distribution;
      },
      {} as Record<ResultGrade, number>
    );

    return {
      totalResults,
      passed: statistics?.passed ?? 0,
      failed: statistics?.failed ?? 0,
      averageMarks: statistics?.averageMarks ?? null,
      highestMarks: statistics?.highestMarks ?? null,
      lowestMarks: statistics?.lowestMarks ?? null,
      passPercentage: totalResults
        ? Number((((statistics?.passed ?? 0) / totalResults) * 100).toFixed(2))
        : null,
      gradeDistribution,
    };
  },

  async existsByStudentId(studentId: string): Promise<boolean> {
    return Boolean(await Result.exists({ studentId }));
  },

  async existsByExamId(examId: string): Promise<boolean> {
    return Boolean(await Result.exists({ examId }));
  },
};
