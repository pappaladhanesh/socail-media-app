import { ApiError } from '../utils/ApiError.js';

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    }));
    // Use next(error) — explicit error forwarding, never throws synchronously
    return next(new ApiError(422, 'Validation failed', errors));
  }
  req.body = result.data;
  next();
};
