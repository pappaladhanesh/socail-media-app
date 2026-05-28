// ============================================================
// middleware/xss.middleware.js
// Recursively strips XSS attack vectors from all incoming
// request data (body, query, params) using the `xss` package.
//
// Why not xss-clean?
//   The `xss-clean` npm package is deprecated and unmaintained
//   since 2021. The `xss` package is actively maintained, fully
//   configurable, and handles the same attack vectors.
// ============================================================

import xss from 'xss';

/**
 * Recursively sanitize a value.
 * Handles: strings, arrays, plain objects. Passes through
 * everything else (numbers, booleans, null, Date) unchanged.
 *
 * @param {*} value
 * @returns {*} sanitized value
 */
const sanitize = (value) => {
  if (typeof value === 'string') {
    return xss(value);
  }

  if (Array.isArray(value)) {
    return value.map(sanitize);
  }

  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, sanitize(v)])
    );
  }

  return value;
};

/**
 * Express middleware — mutates req.body, req.query, req.params
 * in-place so downstream handlers receive sanitized data.
 *
 * Mount early in app.js, AFTER body parsers.
 */
export const xssSanitize = (req, _res, next) => {
  if (req.body)   req.body   = sanitize(req.body);
  if (req.query)  req.query  = sanitize(req.query);
  if (req.params) req.params = sanitize(req.params);
  next();
};
