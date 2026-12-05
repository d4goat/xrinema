import express from 'express';

function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS || '';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function isAllowedOrigin(
  value: string | undefined,
  allowedList: string[],
  requestHost: string | undefined
): boolean {
  if (!value) return false;
  if (value.includes('localhost') || value.includes('127.0.0.1')) return true;
  if (requestHost) {
    try {
      if (new URL(value).host === requestHost) return true;
    } catch {
      // Ignore malformed origin/referer header
    }
  }
  return allowedList.some((allowed) => value.startsWith(allowed));
}

export const verifyApiKey = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const origin = req.get('Origin');
  const referer = req.get('Referer');
  const requestHost = req.get('x-forwarded-host') || req.get('host');
  const allowedList = getAllowedOrigins();

  if (
    isAllowedOrigin(origin, allowedList, requestHost) ||
    isAllowedOrigin(referer, allowedList, requestHost) ||
    Boolean(req.headers.authorization)
  ) {
    next();
  } else {
    res.status(403).json({ error: 'Forbidden: Unauthorized access' });
  }
};
