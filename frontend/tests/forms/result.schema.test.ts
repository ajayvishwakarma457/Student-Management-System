import { describe, it, expect } from 'vitest';
import { resultRecordSchema, bulkResultSchema } from '../../src/features/results/schemas/result.schema';

describe('resultRecordSchema', () => {
  const valid = {"studentId": "S1", "marksObtained": 50, "remarks": ""};
  it('accepts valid input', () => { expect(resultRecordSchema.safeParse(valid).success).toBe(true); });
  it("rejects studentId case 1", () => { expect(resultRecordSchema.safeParse({ ...valid, ...{"studentId": ""} }).success).toBe(false); });
  it("rejects marksObtained case 1", () => { expect(resultRecordSchema.safeParse({ ...valid, ...{"marksObtained": -1} }).success).toBe(false); });
  it("rejects marksObtained case 2", () => { expect(resultRecordSchema.safeParse({ ...valid, ...{"marksObtained": 1001} }).success).toBe(false); });
  it("rejects marksObtained case 3", () => { expect(resultRecordSchema.safeParse({ ...valid, ...{"marksObtained": 1.5} }).success).toBe(false); });
  it("rejects marksObtained case 4", () => { expect(resultRecordSchema.safeParse({ ...valid, ...{"marksObtained": "50"} }).success).toBe(false); });
  it("rejects remarks case 1", () => { expect(resultRecordSchema.safeParse({ ...valid, ...{"remarks": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"} }).success).toBe(false); });
  it("normalizes or accepts marksObtained", () => { expect(resultRecordSchema.parse({ ...valid, ...{"marksObtained": 0} })).toMatchObject({"marksObtained": 0}); });
  it("normalizes or accepts marksObtained", () => { expect(resultRecordSchema.parse({ ...valid, ...{"marksObtained": 1000} })).toMatchObject({"marksObtained": 1000}); });
});

describe('bulkResultSchema', () => {
  const valid = {"examId": "E1", "records": [{"studentId": "S1", "marksObtained": 50, "remarks": ""}]};
  it('accepts valid input', () => { expect(bulkResultSchema.safeParse(valid).success).toBe(true); });
  it("rejects examId case 1", () => { expect(bulkResultSchema.safeParse({ ...valid, ...{"examId": ""} }).success).toBe(false); });
  it("rejects records case 1", () => { expect(bulkResultSchema.safeParse({ ...valid, ...{"records": []} }).success).toBe(false); });
  it("rejects records case 2", () => { expect(bulkResultSchema.safeParse({ ...valid, ...{"records": [{"studentId": "S1", "marksObtained": 50, "remarks": ""}, {"studentId": "S1", "marksObtained": 50, "remarks": ""}]} }).success).toBe(false); });
});

describe('bulkResultSchema boundaries', () => {
  const base = {"examId": "E1"};
  const records = (n: number) => Array.from({ length: n }, (_, i) => ({ ...{"marksObtained": 50, "remarks": ""}, studentId: `S${i}` }));
  it('accepts 500 records', () => expect(bulkResultSchema.safeParse({ ...base, records: records(500) }).success).toBe(true));
  it('rejects 501 records', () => expect(bulkResultSchema.safeParse({ ...base, records: records(501) }).success).toBe(false));
  it('identifies the duplicate student field', () => {
    const row = records(1)[0];
    const result = bulkResultSchema.safeParse({ ...base, records: [row, row] });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues).toEqual(expect.arrayContaining([expect.objectContaining({ path: ['records', 1, 'studentId'] })]));
  });
});
