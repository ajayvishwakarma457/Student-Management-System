import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

type ValidationTarget = 'body' | 'params' | 'query';

export const validate = (
  schema: ZodType,
  target: ValidationTarget = 'body'
): RequestHandler => {
  return (req, res, next) => {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      next(result.error);
      return;
    }

    res.locals.validated ??= {};
    res.locals.validated[target] = result.data;

    next();
  };
};