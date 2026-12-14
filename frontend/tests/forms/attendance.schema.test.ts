import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { attendanceRecordSchema, bulkAttendanceSchema } from '../../src/features/attendance/schemas/attendance.schema';

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-14T06:00:00Z')); });
afterEach(() => { vi.useRealTimers(); });

describe('attendanceRecordSchema', () => {
  const valid = {"studentId": "S1", "status": "PRESENT", "remarks": ""};
  it('accepts valid input', () => { expect(attendanceRecordSchema.safeParse(valid).success).toBe(true); });
  it("rejects studentId case 1", () => { expect(attendanceRecordSchema.safeParse({ ...valid, ...{"studentId": ""} }).success).toBe(false); });
  it("rejects status case 1", () => { expect(attendanceRecordSchema.safeParse({ ...valid, ...{"status": "INVALID"} }).success).toBe(false); });
  it("rejects remarks case 1", () => { expect(attendanceRecordSchema.safeParse({ ...valid, ...{"remarks": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("normalizes or accepts status", () => { expect(attendanceRecordSchema.parse({ ...valid, ...{"status": "ABSENT"} })).toMatchObject({"status": "ABSENT"}); });
  it("normalizes or accepts status", () => { expect(attendanceRecordSchema.parse({ ...valid, ...{"status": "LATE"} })).toMatchObject({"status": "LATE"}); });
  it("normalizes or accepts status", () => { expect(attendanceRecordSchema.parse({ ...valid, ...{"status": "EXCUSED"} })).toMatchObject({"status": "EXCUSED"}); });
});

describe('bulkAttendanceSchema', () => {
  const valid = {"courseId": "C1", "subjectId": "SB1", "date": "2026-12-14", "records": [{"studentId": "S1", "status": "PRESENT", "remarks": ""}]};
  it('accepts valid input', () => { expect(bulkAttendanceSchema.safeParse(valid).success).toBe(true); });
  it("rejects courseId case 1", () => { expect(bulkAttendanceSchema.safeParse({ ...valid, ...{"courseId": ""} }).success).toBe(false); });
  it("rejects subjectId case 1", () => { expect(bulkAttendanceSchema.safeParse({ ...valid, ...{"subjectId": ""} }).success).toBe(false); });
  it("rejects date case 1", () => { expect(bulkAttendanceSchema.safeParse({ ...valid, ...{"date": "2026-12-15"} }).success).toBe(false); });
  it("rejects date case 2", () => { expect(bulkAttendanceSchema.safeParse({ ...valid, ...{"date": "bad"} }).success).toBe(false); });
  it("rejects records case 1", () => { expect(bulkAttendanceSchema.safeParse({ ...valid, ...{"records": []} }).success).toBe(false); });
  it("rejects records case 2", () => { expect(bulkAttendanceSchema.safeParse({ ...valid, ...{"records": [{"studentId": "S1", "status": "PRESENT", "remarks": ""}, {"studentId": "S1", "status": "PRESENT", "remarks": ""}]} }).success).toBe(false); });
});

describe('bulkAttendanceSchema boundaries', () => {
  const base = {"courseId": "C1", "subjectId": "SB1", "date": "2026-12-14"};
  const records = (n: number) => Array.from({ length: n }, (_, i) => ({ ...{"status": "PRESENT", "remarks": ""}, studentId: `S${i}` }));
  it('accepts 500 records', () => expect(bulkAttendanceSchema.safeParse({ ...base, records: records(500) }).success).toBe(true));
  it('rejects 501 records', () => expect(bulkAttendanceSchema.safeParse({ ...base, records: records(501) }).success).toBe(false));
  it('identifies the duplicate student field', () => {
    const row = records(1)[0];
    const result = bulkAttendanceSchema.safeParse({ ...base, records: [row, row] });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues).toEqual(expect.arrayContaining([expect.objectContaining({ path: ['records', 1, 'studentId'] })]));
  });
});
