# KORLANCE Assessment & Recruitment Portal

Requires **Node.js 22.5+** (built-in `node:sqlite`) and **Python 3** (for native Python execution in the Coding Compiler).

## Quick Start

```bash
npm install
npm run dev
```

- Frontend Portal: `http://localhost:5173`
- Backend Express API: `http://localhost:4000`
- Live Interview WebSocket: `ws://localhost:4000/ws/interview`

Copy `server/.env.example` to `server/.env` if setting up on a fresh machine.

## Default Staff Credentials (Admin & HR Only)

- **Admin**: `admin@korlance.in` / `Korlance@Admin2026`
- **HR**: `hr@korlance.in` / `Korlance@Hr2026`

> Students do **not** use the Staff `/login` page. They authenticate strictly via personalized HR invitation links (`/assessment-invite/<candidateId>/<assessmentId>?token=...` and `/interview-invite/<candidateId>/<interviewId>?token=...`).

## Email / Multi-Sender SMTP Configuration

Configure your company Mail IDs and encrypted App Passwords / SMTP Passkeys under **Admin → Settings → Communication**, or pass a custom Gmail App Password inline on **HR → Excel Bulk Import**. Until an SMTP passkey is entered for the chosen sender, invitations save cleanly as drafts with copyable direct test links.
