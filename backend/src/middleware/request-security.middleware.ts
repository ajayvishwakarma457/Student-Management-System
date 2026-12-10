import type { RequestHandler } from 'express';
import { ApiError } from '../utils/api-error.js';

const forbiddenKey = (key: string): boolean =>
  key === '__proto__' || key === 'constructor' || key === 'prototype' ||
  key.startsWith('$') || key.includes('.');

export const validateRequestEnvelope: RequestHandler = (req, _res, next) => {
  if (req.method === 'OPTIONS') return next();
  for (const [key, value] of Object.entries(req.query)) {
    if (forbiddenKey(key) || key.includes('[') || key.includes(']') || Array.isArray(value)) {
      return next(new ApiError(400, 'Invalid or duplicate query parameter'));
    }
  }
  const length = req.get('content-length');
  const hasBody = req.get('transfer-encoding') !== undefined ||
    (length !== undefined && Number(length) > 0);
  if (hasBody) {
    if (!req.is('application/json')) {
      return next(new ApiError(415, 'Only application/json request bodies are supported'));
    }
    const encoding = req.get('content-encoding');
    if (encoding && encoding.toLowerCase() !== 'identity') {
      return next(new ApiError(415, 'Unsupported content encoding'));
    }
  }
  next();
};

export const validateJsonBody: RequestHandler = (req, _res, next) => {
  if (req.body === undefined) return next();
  if (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return next(new ApiError(400, 'JSON body must be an object'));
  }
  const stack: Array<{ value: unknown; depth: number }> = [{ value: req.body, depth: 0 }];
  while (stack.length) {
    const { value, depth } = stack.pop()!;
    if (depth > 32) return next(new ApiError(400, 'JSON nesting limit exceeded'));
    if (value === null || typeof value !== 'object') continue;
    for (const [key, child] of Object.entries(value)) {
      if (forbiddenKey(key)) return next(new ApiError(400, 'Invalid JSON property'));
      if (child !== null && typeof child === 'object') stack.push({ value: child, depth: depth + 1 });
    }
  }
  next();
};
