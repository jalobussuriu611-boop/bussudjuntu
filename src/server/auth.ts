import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8'),
) as { projectId: string };

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });

export const adminAuth = getAuth(adminApp);

export const ADMIN_EMAIL = 'bussuriujalo1@gmail.com';

export interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

export async function verifyIdTokenString(token: string): Promise<DecodedIdToken | null> {
  if (!token || token.length < 20) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    return null;
  }
}

export function isAdminToken(user?: DecodedIdToken): boolean {
  return Boolean(user && user.email_verified && user.email === ADMIN_EMAIL);
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const decoded = await verifyIdTokenString(token);
  if (!decoded) {
    res.status(401).json({ error: 'Invalid or expired authentication token' });
    return;
  }
  req.user = decoded;
  next();
}
