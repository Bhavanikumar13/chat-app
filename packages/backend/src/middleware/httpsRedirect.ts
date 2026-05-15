import { NextFunction, Request, Response } from 'express';

/**
 * Middleware that enforces HTTPS in production:
 * - Redirects HTTP requests to HTTPS with a 301 (permanent) redirect.
 * - Adds the HSTS header so browsers remember to use HTTPS for future requests.
 * - In development the middleware is a no-op so local HTTP servers work normally.
 */
export function httpsRedirect(req: Request, res: Response, next: NextFunction): void {
  if (process.env.NODE_ENV !== 'production') {
    return next();
  }

  // req.secure is true when the connection itself is TLS.
  // x-forwarded-proto is set by load-balancers / reverse proxies (e.g. nginx, AWS ALB).
  const isSecure =
    req.secure || req.headers['x-forwarded-proto'] === 'https';

  if (!isSecure) {
    const httpsUrl = `https://${req.headers.host}${req.originalUrl}`;
    res.redirect(301, httpsUrl);
    return;
  }

  // Already on HTTPS — add HSTS so the browser enforces it going forward.
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains',
  );

  next();
}
