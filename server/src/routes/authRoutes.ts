import { Router } from 'express';
import { db } from '../db.js';
import { AuthenticatedRequest, requireAuth } from '../middleware.js';
import { checkRateLimit, safeTimingEqual, signToken, verifyPassword } from '../security.js';
import { buildBootstrapStateForAuth } from '../helpers.js';

type Row = Record<string, unknown>;

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

  const rl = checkRateLimit(`login:${clientIp}:${email}`, 20, 5 * 60_000);
  if (!rl.allowed) {
    res.status(429).json({
      error: `Too many login attempts. Try again in ${rl.retryAfterSeconds}s.`,
    });
    return;
  }

  if (!email || !password) {
    res.status(400).json({ error: 'Email ID and password are required.' });
    return;
  }

  const user = db
    .prepare('SELECT * FROM staff_users WHERE LOWER(email) = ?')
    .get(email) as Row | undefined;

  if (!user || !verifyPassword(password, String(user.password_hash))) {
    res.status(401).json({ error: 'Invalid staff email ID or password.' });
    return;
  }

  if (user.status !== 'Active') {
    res.status(403).json({ error: 'This staff account is inactive. Contact Super Admin.' });
    return;
  }

  const role = user.role === 'admin' ? 'admin' : 'hr';
  const now = new Date().toISOString();
  db.prepare('UPDATE staff_users SET last_active_at = ? WHERE id = ?').run(now, String(user.id));

  const token = signToken(
    {
      tokenType: 'staff',
      userId: String(user.id),
      role,
      name: String(user.name),
      email: String(user.email),
    },
    12 * 3600
  );

  res.json({
    token,
    user: {
      isAuthenticated: true,
      role,
      userId: String(user.id),
      userName: String(user.name),
      userEmail: String(user.email),
    },
  });
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const auth = req.auth!;
  if (auth.tokenType === 'staff') {
    res.json({
      isAuthenticated: true,
      role: auth.role,
      userId: auth.userId,
      userName: auth.name,
      userEmail: auth.email,
    });
    return;
  }

  const stu = db
    .prepare('SELECT id, full_name, email FROM students WHERE id = ?')
    .get(auth.studentId) as { id: string; full_name: string; email: string } | undefined;

  if (!stu) {
    res.status(401).json({ error: 'Student invite session expired or removed.' });
    return;
  }

  res.json({
    isAuthenticated: true,
    role: 'student',
    userId: stu.id,
    userName: stu.full_name,
    userEmail: stu.email,
    candidateId: auth.candidateId,
  });
});

authRouter.post('/student-invite', (req, res) => {
  const candidateId = String(req.body?.candidateId || '').trim();
  const tokenParam = String(req.body?.token || '').trim();
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

  const rl = checkRateLimit(`invite:${clientIp}`, 30, 5 * 60_000);
  if (!rl.allowed) {
    res.status(429).json({
      error: `Too many invitation verification attempts. Try again in ${rl.retryAfterSeconds}s.`,
    });
    return;
  }

  if (!candidateId || !tokenParam) {
    res.status(400).json({ error: 'Missing candidate reference or invite token.' });
    return;
  }

  const cand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(candidateId) as
    | Row
    | undefined;
  if (!cand) {
    res.status(404).json({ error: 'Invitation link not found or student record expired.' });
    return;
  }

  const storedToken = String(cand.invite_token || '');
  if (!storedToken || !safeTimingEqual(tokenParam, storedToken)) {
    res.status(403).json({ error: 'Invalid or missing student invite token.' });
    return;
  }

  const expiresAt = cand.invite_expires_at ? Date.parse(String(cand.invite_expires_at)) : NaN;
  if (Number.isFinite(expiresAt) && expiresAt < Date.now()) {
    res.status(403).json({ error: 'This invite link has expired. Please request a fresh invite from HR.' });
    return;
  }

  const stu = db
    .prepare('SELECT id, full_name, email FROM students WHERE id = ?')
    .get(String(cand.student_id)) as { id: string; full_name: string; email: string } | undefined;

  if (!stu) {
    res.status(404).json({ error: 'Student profile not found.' });
    return;
  }

  const jwt = signToken(
    {
      tokenType: 'student_invite',
      studentId: stu.id,
      candidateId: String(cand.id),
    },
    12 * 3600
  );

  res.json({
    token: jwt,
    user: {
      isAuthenticated: true,
      role: 'student',
      userId: stu.id,
      userName: stu.full_name,
      userEmail: stu.email,
      candidateId: String(cand.id),
    },
  });
});

authRouter.get('/bootstrap', requireAuth, (req: AuthenticatedRequest, res) => {
  const snapshot = buildBootstrapStateForAuth(req.auth!);
  res.json(snapshot);
});
