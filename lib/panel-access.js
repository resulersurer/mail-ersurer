import { createHash, timingSafeEqual } from 'node:crypto';

const digest = value => createHash('sha256').update(value).digest();

export function panelAuthorized(req, key) {
  return typeof key === 'string' && key.length >= 32 &&
    timingSafeEqual(digest(req.headers.authorization ?? ''), digest('Bearer '+key));
}
