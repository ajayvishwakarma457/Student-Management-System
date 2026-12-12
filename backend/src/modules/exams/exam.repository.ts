import type { ClientSession, FilterQuery } from 'mongoose';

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
  async create(data: CreateExamInput, session?: ClientSession) {
    const exam = new Exam(data);
    await exam.save({ session });

    await exam.populate({ ...examPopulation, options: { session } });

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
  async findById(id: string, session?: ClientSession) {
    return Exam.findById(id).session(session ?? null)
      .populate(examPopulation)
      .lean()
      .exec();
  },

  // Get raw exam without population
  async findRawById(id: string, session?: ClientSession) {
    return Exam.findById(id).session(session ?? null)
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
  async updateById(id: string, data: UpdateExamInput, session: ClientSession, existing: IExam) {
    const candidate = Exam.hydrate(existing);
    const changes = Object.fromEntries(Object.entries(data).filter(([key, value]) => ['name', 'examDate', 'totalMarks', 'passingMarks'].includes(key) && value !== undefined));
    candidate.set(changes);
    await candidate.validate();
    return Exam.findOneAndUpdate({ _id: id, subjectId: existing.subjectId, updatedAt: existing.updatedAt, name: existing.name, examDate: existing.examDate, totalMarks: existing.totalMarks, passingMarks: existing.passingMarks }, { $set: changes }, { new: true, session }).lean().exec();
  },

  // Delete examination
  async deleteById(id: string, session?: ClientSession) {
    return Exam.findByIdAndDelete(id).session(session ?? null)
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