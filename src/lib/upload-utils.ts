import crypto from 'node:crypto';

export function userUploadPrefix(userId: string): string {
  return crypto.createHash('sha256').update(userId).digest('hex').slice(0, 14);
}
