import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CONFIG } from './config.js';

fs.mkdirSync(path.dirname(CONFIG.dbPath), { recursive: true });

export const db = new DatabaseSync(CONFIG.dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS staff_users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'hr')),
    title TEXT NOT NULL DEFAULT 'Staff Member',
    department TEXT NOT NULL DEFAULT 'Operations',
    location TEXT NOT NULL DEFAULT 'Hyderabad',
    status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
    last_active_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS smtp_accounts (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    host TEXT NOT NULL,
    port INTEGER NOT NULL DEFAULT 465,
    secure INTEGER NOT NULL DEFAULT 1,
    auth_user TEXT NOT NULL,
    encrypted_passkey TEXT NOT NULL DEFAULT '',
    is_default INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Configured',
    last_verified_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL CHECK (category IN ('IT', 'Non-IT')),
    programming_enabled INTEGER NOT NULL DEFAULT 1,
    qna_count INTEGER NOT NULL DEFAULT 20,
    qna_max_marks INTEGER NOT NULL DEFAULT 20,
    coding_count INTEGER NOT NULL DEFAULT 1,
    coding_max_marks INTEGER NOT NULL DEFAULT 20,
    behaviour_max_marks INTEGER NOT NULL DEFAULT 10,
    total_max_marks INTEGER NOT NULL DEFAULT 50,
    duration_minutes INTEGER NOT NULL DEFAULT 45,
    active INTEGER NOT NULL DEFAULT 1,
    aliases_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS campaigns (
    id TEXT PRIMARY KEY,
    reference_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    department TEXT NOT NULL DEFAULT '',
    domain TEXT NOT NULL,
    registration_start TEXT NOT NULL,
    registration_end TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    eligibility_json TEXT NOT NULL DEFAULT '{}',
    rounds_json TEXT NOT NULL DEFAULT '[]',
    communication_json TEXT NOT NULL DEFAULT '{}'
  );

  CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    prompt TEXT NOT NULL,
    domain TEXT NOT NULL,
    topic TEXT NOT NULL DEFAULT '',
    difficulty TEXT NOT NULL DEFAULT 'Medium',
    marks INTEGER NOT NULL DEFAULT 1,
    options_json TEXT,
    correct_answer_json TEXT NOT NULL,
    explanation TEXT NOT NULL DEFAULT '',
    starter_code TEXT,
    coding_languages_json TEXT,
    starter_code_by_lang_json TEXT,
    test_cases_json TEXT,
    sample_input TEXT,
    sample_output TEXT,
    constraints_json TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS assessments (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    campaign_id TEXT NOT NULL,
    domain TEXT NOT NULL,
    round TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 45,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    total_questions INTEGER NOT NULL DEFAULT 21,
    total_marks INTEGER NOT NULL DEFAULT 50,
    pass_percentage INTEGER NOT NULL DEFAULT 60,
    negative_marking INTEGER NOT NULL DEFAULT 0,
    negative_mark_value REAL NOT NULL DEFAULT 0,
    randomize_questions INTEGER NOT NULL DEFAULT 1,
    randomize_options INTEGER NOT NULL DEFAULT 1,
    allow_question_navigation INTEGER NOT NULL DEFAULT 1,
    review_before_submit INTEGER NOT NULL DEFAULT 1,
    require_fullscreen INTEGER NOT NULL DEFAULT 1,
    require_camera INTEGER NOT NULL DEFAULT 1,
    require_microphone INTEGER NOT NULL DEFAULT 0,
    instructions_json TEXT NOT NULL DEFAULT '[]',
    question_ids_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'Active'
  );

  CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL DEFAULT '',
    college TEXT NOT NULL DEFAULT '',
    degree TEXT NOT NULL DEFAULT 'B.Tech',
    department TEXT NOT NULL DEFAULT '',
    academic_year TEXT NOT NULL DEFAULT '4th Year',
    graduation_year INTEGER NOT NULL DEFAULT 2027,
    skills_json TEXT NOT NULL DEFAULT '[]',
    interested_domain TEXT NOT NULL,
    city TEXT NOT NULL DEFAULT 'India',
    portfolio_url TEXT,
    profile_completion INTEGER NOT NULL DEFAULT 75,
    registered_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS candidates (
    id TEXT PRIMARY KEY,
    application_id TEXT NOT NULL UNIQUE,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    campaign_id TEXT NOT NULL,
    campaign_name TEXT NOT NULL DEFAULT '',
    domain TEXT NOT NULL,
    registration_date TEXT NOT NULL,
    current_round TEXT NOT NULL DEFAULT 'Application Review',
    assessment_status TEXT NOT NULL DEFAULT 'Not Assigned',
    selection_status TEXT NOT NULL DEFAULT 'Registered',
    assigned_hr_id TEXT NOT NULL DEFAULT '',
    round1_score REAL,
    round1_max_score REAL,
    round2_unlocked INTEGER NOT NULL DEFAULT 0,
    round2_status TEXT NOT NULL DEFAULT 'Pending',
    technical_evaluation_status TEXT NOT NULL DEFAULT 'Pending',
    hr_evaluation_status TEXT NOT NULL DEFAULT 'Pending',
    final_decision TEXT NOT NULL DEFAULT 'Pending',
    documents_json TEXT NOT NULL DEFAULT '[]',
    notes_json TEXT NOT NULL DEFAULT '[]',
    retest_approved INTEGER NOT NULL DEFAULT 0,
    retest_count INTEGER NOT NULL DEFAULT 0,
    last_joined_at TEXT,
    invite_token TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS test_attempts (
    id TEXT PRIMARY KEY,
    assessment_id TEXT NOT NULL,
    candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'In Progress',
    started_at TEXT,
    joined_at TEXT,
    last_active_at TEXT,
    submitted_at TEXT,
    remaining_seconds INTEGER NOT NULL DEFAULT 2700,
    current_question_index INTEGER NOT NULL DEFAULT 0,
    answers_json TEXT NOT NULL DEFAULT '{}',
    marked_for_review_json TEXT NOT NULL DEFAULT '[]',
    camera_permission TEXT NOT NULL DEFAULT 'pending',
    fullscreen_active INTEGER NOT NULL DEFAULT 0,
    warning_count INTEGER NOT NULL DEFAULT 0,
    copy_paste_attempts INTEGER NOT NULL DEFAULT 0,
    behaviour_score REAL NOT NULL DEFAULT 10,
    coding_language TEXT NOT NULL DEFAULT 'python',
    coding_code_by_lang_json TEXT NOT NULL DEFAULT '{}',
    coding_passed_cases INTEGER DEFAULT 0,
    coding_total_cases INTEGER DEFAULT 0,
    termination_reason TEXT
  );

  CREATE TABLE IF NOT EXISTS assessment_results (
    id TEXT PRIMARY KEY,
    attempt_id TEXT NOT NULL,
    assessment_id TEXT NOT NULL,
    assessment_title TEXT NOT NULL,
    candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    score REAL NOT NULL,
    max_score REAL NOT NULL,
    percentage REAL NOT NULL,
    passed INTEGER NOT NULL DEFAULT 0,
    qna_score REAL DEFAULT 0,
    qna_max_score REAL DEFAULT 20,
    coding_score REAL DEFAULT 0,
    coding_max_score REAL DEFAULT 0,
    behaviour_score REAL DEFAULT 10,
    behaviour_max_score REAL DEFAULT 10,
    warnings_count INTEGER DEFAULT 0,
    joined_at TEXT,
    questions_attempted INTEGER DEFAULT 0,
    total_questions INTEGER DEFAULT 0,
    termination_reason TEXT,
    round TEXT NOT NULL,
    evaluated_at TEXT NOT NULL,
    is_demo_result INTEGER NOT NULL DEFAULT 0,
    feedback TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS retest_requests (
    id TEXT PRIMARY KEY,
    candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    assessment_id TEXT NOT NULL,
    attempt_id TEXT NOT NULL,
    student_name TEXT NOT NULL,
    student_email TEXT NOT NULL,
    application_id TEXT NOT NULL,
    course TEXT NOT NULL,
    reason_category TEXT NOT NULL,
    student_note TEXT NOT NULL,
    joined_at TEXT NOT NULL,
    requested_at TEXT NOT NULL,
    questions_attempted INTEGER NOT NULL DEFAULT 0,
    total_questions INTEGER NOT NULL DEFAULT 0,
    qna_score REAL NOT NULL DEFAULT 0,
    qna_max_score REAL NOT NULL DEFAULT 20,
    coding_score REAL NOT NULL DEFAULT 0,
    coding_max_score REAL NOT NULL DEFAULT 0,
    behaviour_score REAL NOT NULL DEFAULT 10,
    total_score REAL NOT NULL DEFAULT 0,
    max_score REAL NOT NULL DEFAULT 50,
    warnings_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Pending HR Review',
    hr_decision_by TEXT,
    hr_decision_at TEXT,
    hr_note TEXT,
    retest_link TEXT
  );

  CREATE TABLE IF NOT EXISTS interviews (
    id TEXT PRIMARY KEY,
    candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    candidate_name TEXT NOT NULL,
    application_id TEXT NOT NULL,
    domain TEXT NOT NULL,
    round TEXT NOT NULL,
    interviewer_id TEXT NOT NULL,
    interviewer_name TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    meeting_link TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Scheduled',
    notes TEXT
  );

  CREATE TABLE IF NOT EXISTS evaluations (
    id TEXT PRIMARY KEY,
    interview_id TEXT NOT NULL,
    candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    evaluator_id TEXT NOT NULL,
    evaluator_name TEXT NOT NULL,
    round TEXT NOT NULL,
    scores_json TEXT NOT NULL,
    average_score REAL NOT NULL,
    remarks TEXT NOT NULL,
    recommendation TEXT NOT NULL,
    submitted_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS activity_events (
    id TEXT PRIMARY KEY,
    candidate_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    campaign_id TEXT,
    assessment_id TEXT,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    actor TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Informational',
    source_type TEXT NOT NULL DEFAULT 'user_action',
    review_status TEXT NOT NULL DEFAULT 'Cleared',
    admin_remarks TEXT
  );

  CREATE TABLE IF NOT EXISTS proctoring_records (
    id TEXT PRIMARY KEY,
    candidate_id TEXT NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    assessment_id TEXT NOT NULL,
    assessment_title TEXT NOT NULL,
    candidate_name TEXT NOT NULL,
    application_id TEXT NOT NULL,
    test_start_time TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 45,
    camera_permission TEXT NOT NULL DEFAULT 'Pending',
    monitoring_status TEXT NOT NULL DEFAULT 'Active',
    alert_count INTEGER NOT NULL DEFAULT 0,
    review_status TEXT NOT NULL DEFAULT 'Pending',
    latest_event_summary TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS email_templates (
    id TEXT PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS automation_rules (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    trigger_event TEXT NOT NULL,
    condition_domain TEXT NOT NULL,
    condition_campaign_id TEXT NOT NULL,
    condition_round TEXT NOT NULL,
    action TEXT NOT NULL,
    template_id TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    last_triggered_at TEXT
  );

  CREATE TABLE IF NOT EXISTS communication_logs (
    id TEXT PRIMARY KEY,
    candidate_id TEXT NOT NULL,
    candidate_name TEXT NOT NULL,
    sender_email TEXT NOT NULL DEFAULT 'contact@korlance.in',
    recipient_email TEXT NOT NULL,
    template_name TEXT NOT NULL,
    rule_name TEXT NOT NULL,
    trigger_event TEXT NOT NULL,
    subject TEXT NOT NULL,
    body_preview TEXT NOT NULL,
    action_link TEXT,
    action_label TEXT,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_edited_at TEXT,
    delivery_error TEXT
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    read INTEGER NOT NULL DEFAULT 0,
    target_route TEXT,
    roles_json TEXT NOT NULL DEFAULT '["admin","hr"]'
  );

  CREATE TABLE IF NOT EXISTS platform_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data_json TEXT NOT NULL
  );
`);

function ensureColumnExists(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumnExists('candidates', 'invite_expires_at', 'TEXT');
ensureColumnExists('test_attempts', 'deadline_at', 'TEXT');

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_candidates_token ON candidates(invite_token);
  CREATE INDEX IF NOT EXISTS idx_attempts_cand_asm ON test_attempts(candidate_id, assessment_id);
  CREATE INDEX IF NOT EXISTS idx_activities_cand ON activity_events(candidate_id);
`);

export function purgeAllStudentData() {
  db.exec(`
    DELETE FROM retest_requests;
    DELETE FROM evaluations;
    DELETE FROM interviews;
    DELETE FROM assessment_results;
    DELETE FROM test_attempts;
    DELETE FROM proctoring_records;
    DELETE FROM activity_events;
    DELETE FROM communication_logs;
    DELETE FROM candidates;
    DELETE FROM students;
    DELETE FROM notifications;
  `);
}
