import { db, purgeAllStudentData } from '../db.js';
import { ensureDatabaseSeeded } from '../seed.js';

ensureDatabaseSeeded();
purgeAllStudentData();

const stats = {
  staffUsers: (db.prepare('SELECT COUNT(*) AS c FROM staff_users').get() as { c: number }).c,
  courses: (db.prepare('SELECT COUNT(*) AS c FROM courses').get() as { c: number }).c,
  assessments: (db.prepare('SELECT COUNT(*) AS c FROM assessments').get() as { c: number }).c,
  questions: (db.prepare('SELECT COUNT(*) AS c FROM questions').get() as { c: number }).c,
  students: (db.prepare('SELECT COUNT(*) AS c FROM students').get() as { c: number }).c,
  candidates: (db.prepare('SELECT COUNT(*) AS c FROM candidates').get() as { c: number }).c,
  communicationLogs: (
    db.prepare('SELECT COUNT(*) AS c FROM communication_logs').get() as { c: number }
  ).c,
};

console.log('Clean-slate student purge complete:', JSON.stringify(stats, null, 2));
