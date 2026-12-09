import type { FilterQuery } from 'mongoose';

import { Exam } from './exam.model.js';

import '../subjects/subject.model.js';
import '../courses/course.model.js';
import '../teachers/teacher.model.js';

import type { IExam } from './exam.types.js';

import type {
  CreateExamInput,
  UpdateExamInput,
  ExamQueryInput,
  UpcomingExamQueryInput,
} from './exam.validation.js';

// Nested population configuration
const examPopulation = {
  path: 'subjectId',

  select: 'subjectCode name credits courseId',

  populate: {
    path: 'courseId',

    select: 'courseCode name teacherId status',

    populate: {
      path: 'teacherId',

      select: 'teacherCode firstName lastName',
    },
  },
};

// Escape special regular expression characters
const escapeRegex = (value: string): string => {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    '\\$&'
  );
};

// Reusable date-range filter
const buildDateFilter = (
  fromDate?: Date,
  toDate?: Date
): FilterQuery<IExam> => {
  if (!fromDate && !toDate) {
    return {};
  }

  return {
    examDate: {
      ...(fromDate && { $gte: fromDate }),
      ...(toDate && { $lte: toDate }),
    },
  };
};

export const examRepository = {
  // Create exam
  async create(data: CreateExamInput) {
    const exam = await Exam.create(data);

    await exam.populate(examPopulation);

    return exam.toObject();
  },

  // Get all exams
  async findAll(query: ExamQueryInput) {
    const {
      page,
      limit,
      search,
      subjectId,
      fromDate,
      toDate,
      sortBy,
      sortOrder,
    } = query;

    const filter: FilterQuery<IExam> = {
      ...buildDateFilter(fromDate, toDate),
    };

    if (subjectId) {
      filter.subjectId = subjectId;
    }

    if (search) {
      filter.name = {
        $regex: escapeRegex(search),
        $options: 'i',
      };
    }

    const skip = (page - 1) * limit;

    const direction: 1 | -1 =
      sortOrder === 'asc' ? 1 : -1;

    const sort = {
      [sortBy]: direction,
      _id: direction,
    };

    const [exams, total] = await Promise.all([
      Exam.find(filter)
        .populate(examPopulation)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      Exam.countDocuments(filter).exec(),
    ]);

    return {
      exams,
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

  // Get populated exam by ID
  async findById(id: string) {
    return Exam.findById(id)
      .populate(examPopulation)
      .lean()
      .exec();
  },

  // Get raw exam without population
  async findRawById(id: string) {
    return Exam.findById(id)
      .lean()
      .exec();
  },

  // Get exams belonging to a subject
  async findBySubjectId(
    subjectId: string,
    query: ExamQueryInput
  ) {
    return this.findAll({
      ...query,
      subjectId,
    });
  },

  // Get upcoming examinations
  async findUpcoming(
    query: UpcomingExamQueryInput
  ) {
    const {
      page,
      limit,
      subjectId,
      toDate,
    } = query;

    const now = new Date();

    const filter: FilterQuery<IExam> = {
      examDate: {
        $gte: now,

        ...(toDate && {
          $lte: toDate,
        }),
      },
    };

    if (subjectId) {
      filter.subjectId = subjectId;
    }

    const skip = (page - 1) * limit;

    const [exams, total] = await Promise.all([
      Exam.find(filter)
        .populate(examPopulation)
        .sort({
          examDate: 1,
          _id: 1,
        })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),

      Exam.countDocuments(filter).exec(),
    ]);

    return {
      exams,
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

  // Update examination
  async updateById(
    id: string,
    data: UpdateExamInput
  ) {
    const exam = await Exam.findById(id).exec();

    if (!exam) {
      return null;
    }

    exam.set(data);

    // Execute complete document validation
    await exam.save();

    await exam.populate(examPopulation);

    return exam.toObject();
  },

  // Delete examination
  async deleteById(id: string) {
    return Exam.findByIdAndDelete(id)
      .lean()
      .exec();
  },

  // Check exam existence
  async existsById(
    id: string
  ): Promise<boolean> {
    const exam = await Exam.exists({
      _id: id,
    });

    return Boolean(exam);
  },

  // Check subject dependencies
  async existsBySubjectId(
    subjectId: string
  ): Promise<boolean> {
    const exam = await Exam.exists({
      subjectId,
    });

    return Boolean(exam);
  },
};