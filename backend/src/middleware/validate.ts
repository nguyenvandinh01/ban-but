import { zValidator } from '@hono/zod-validator';
import type { Context } from 'hono';
import type { ZodType } from 'zod';
import { fail } from '../utils/response';

type ValidationResult = {
  success: boolean;
  error?: { issues: unknown };
};

function handleValidation(result: ValidationResult, c: Context) {
  if (!result.success) {
    return fail(
      c,
      'VALIDATION_ERROR',
      'Dữ liệu đầu vào không hợp lệ',
      400,
      result.error?.issues,
    );
  }
  return undefined;
}

export const validateJson = <T extends ZodType>(schema: T) =>
  zValidator('json', schema, (result, c) =>
    handleValidation(result as ValidationResult, c),
  );

export const validateQuery = <T extends ZodType>(schema: T) =>
  zValidator('query', schema, (result, c) =>
    handleValidation(result as ValidationResult, c),
  );

export const validateParam = <T extends ZodType>(schema: T) =>
  zValidator('param', schema, (result, c) =>
    handleValidation(result as ValidationResult, c),
  );
