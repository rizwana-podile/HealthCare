import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { BadRequestError } from '../utils/errors.js';

interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function requireValidObjectId(paramName = 'id') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const raw = req.params[paramName];
    const val = Array.isArray(raw) ? raw[0] : raw;
    if (!val || !/^[0-9a-fA-F]{24}$/.test(val)) {
      return next(new BadRequestError(`Invalid ${paramName} identifier`));
    }
    return next();
  };
}
