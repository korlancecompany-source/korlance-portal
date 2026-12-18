import { CONFIG } from './config.js';
import { db } from './db.js';
import { encryptSecret, hashPassword } from './security.js';
import {
  SEED_CODING_PROBLEMS,
  SEED_CORE_QUESTIONS,
  SEED_COURSES,
  SEED_EMAIL_TEMPLATES,
  SEED_EXTENDED_QUESTIONS,
  SEED_FINANCE_QUESTIONS,
} from './seedData.js';

export function ensureDatabaseSeeded() {
  const now = new Date().toISOString();

  // 1. Seed Staff Logins (Admin & HR ONLY) if table empty
  const staffCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM staff_users').get() as {
    cnt: number;
  };
  if (staffCountRow.cnt === 0) {
    const insertStaff = db.prepare(`
      INSERT INTO staff_users (id, name, email, password_hash, role, title, department, location, status, last_active_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertStaff.run(
      'usr-admin-1',
      CONFIG.seedAdmin.name,
      CONFIG.seedAdmin.email.toLowerCase(),
      hashPassword(CONFIG.seedAdmin.password),
      'admin',
      'Super Admin & Portal Owner',
      'Assessment & Operations',
      'Hyderabad',
      'Active',
      now,
      now
    );
    insertStaff.run(
      'usr-hr-1',
      CONFIG.seedHr.name,
      CONFIG.seedHr.email.toLowerCase(),
      hashPassword(CONFIG.seedHr.password),
      'hr',
      'HR & Talent Lead',
      'Talent & Cohort Coordination',
      'Hyderabad',
      'Active',
      now,
      now
    );
    insertStaff.run(
      'usr-hr-2',
      'Nandini Kulkarni',
      'nandini.k@korlance.in',
      hashPassword(CONFIG.seedHr.password),
      'hr',
      'Campus & Cohort Specialist',
      'Talent & Cohort Coordination',
      'Bengaluru',
      'Active',
      now,
      now
    );
  }

  // 2. Seed Default SMTP Sender Account Placeholders if empty
  const smtpCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM smtp_accounts').get() as {
    cnt: number;
  };
  if (smtpCountRow.cnt === 0) {
    const insertSmtp = db.prepare(`
      INSERT INTO smtp_accounts (id, label, email, host, port, secure, auth_user, encrypted_passkey, is_default, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const envHasPass = Boolean(CONFIG.envSmtp.user && CONFIG.envSmtp.pass);
    insertSmtp.run(
      'smtp-1',
      'KORLANCE HR Desk',
      'hr@korlance.in',
      CONFIG.envSmtp.host,
      CONFIG.envSmtp.port,
      CONFIG.envSmtp.secure ? 1 : 0,
      envHasPass ? CONFIG.envSmtp.user : 'hr@korlance.in',
      envHasPass ? encryptSecret(CONFIG.envSmtp.pass) : '',
      1,
      envHasPass ? 'Configured' : 'Needs Passkey',
      now
    );
    insertSmtp.run(
      'smtp-2',
      'KORLANCE Assessments Desk',
      'assessments@korlance.in',
      CONFIG.envSmtp.host,
      CONFIG.envSmtp.port,
      CONFIG.envSmtp.secure ? 1 : 0,
      'assessments@korlance.in',
      '',
      0,
      'Needs Passkey',
      now
    );
    insertSmtp.run(
      'smtp-3',
      'KORLANCE Official Admissions',
      'contact@korlance.in',
      CONFIG.envSmtp.host,
      CONFIG.envSmtp.port,
      CONFIG.envSmtp.secure ? 1 : 0,
      'contact@korlance.in',
      '',
      0,
      'Needs Passkey',
      now
    );
  }

  // 3. Seed Official Courses if empty
  const courseCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM courses').get() as { cnt: number };
  const insertCourse = db.prepare(`
    INSERT OR IGNORE INTO courses (id, name, category, programming_enabled, qna_count, qna_max_marks, coding_count, coding_max_marks, behaviour_max_marks, total_max_marks, duration_minutes, active, aliases_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  if (courseCountRow.cnt === 0) {
    for (const c of SEED_COURSES) {
      insertCourse.run(
        c.id,
        c.name,
        c.category,
        c.programmingEnabled ? 1 : 0,
        c.qnaCount,
        c.qnaMaxMarks,
        c.codingCount,
        c.codingMaxMarks,
        c.behaviourMaxMarks,
        c.totalMaxMarks,
        c.durationMinutes,
        c.active ? 1 : 0,
        JSON.stringify(c.aliases),
        now
      );
    }
  } else {
    const finCourse = SEED_COURSES.find((c) => c.id === 'crs-20');
    if (finCourse) {
      insertCourse.run(
        finCourse.id,
        finCourse.name,
        finCourse.category,
        finCourse.programmingEnabled ? 1 : 0,
        finCourse.qnaCount,
        finCourse.qnaMaxMarks,
        finCourse.codingCount,
        finCourse.codingMaxMarks,
        finCourse.behaviourMaxMarks,
        finCourse.totalMaxMarks,
        finCourse.durationMinutes,
        finCourse.active ? 1 : 0,
        JSON.stringify(finCourse.aliases),
        now
      );
    }
  }

  // 4. Seed Questions Bank if empty (plus Finance bank idempotently)
  const qCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM questions').get() as { cnt: number };
  const insertQ = db.prepare(`
    INSERT OR IGNORE INTO questions (id, type, prompt, domain, topic, difficulty, marks, options_json, correct_answer_json, explanation, starter_code, coding_languages_json, starter_code_by_lang_json, test_cases_json, sample_input, sample_output, constraints_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  if (qCountRow.cnt === 0) {
    for (const q of [...SEED_CORE_QUESTIONS, ...SEED_EXTENDED_QUESTIONS, ...SEED_FINANCE_QUESTIONS]) {
      insertQ.run(
        q.id,
        q.type,
        q.prompt,
        q.domain,
        q.topic,
        q.difficulty,
        q.marks,
        JSON.stringify(q.options),
        JSON.stringify(q.correctAnswer),
        q.explanation,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        q.createdAt
      );
    }
    for (const cq of SEED_CODING_PROBLEMS) {
      insertQ.run(
        cq.id,
        cq.type,
        cq.prompt,
        cq.domain,
        cq.topic,
        cq.difficulty,
        cq.marks,
        null,
        JSON.stringify(cq.correctAnswer),
        cq.explanation,
        cq.starterCode,
        JSON.stringify(cq.codingLanguages),
        JSON.stringify(cq.starterCodeByLanguage),
        JSON.stringify(cq.testCases),
        cq.sampleInput,
        cq.sampleOutput,
        JSON.stringify(cq.constraints),
        cq.createdAt
      );
    }
  } else {
    for (const q of SEED_FINANCE_QUESTIONS) {
      insertQ.run(
        q.id,
        q.type,
        q.prompt,
        q.domain,
        q.topic,
        q.difficulty,
        q.marks,
        JSON.stringify(q.options),
        JSON.stringify(q.correctAnswer),
        q.explanation,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        q.createdAt
      );
    }
  }

  // 5. Seed Default Active Campaigns if empty
  const cmpCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM campaigns').get() as { cnt: number };
  if (cmpCountRow.cnt === 0) {
    const insertCmp = db.prepare(`
      INSERT INTO campaigns (id, reference_id, name, description, department, domain, registration_start, registration_end, status, created_at, eligibility_json, rounds_json, communication_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertCmp.run(
      'cmp-01',
      'KRL-2026-Q4',
      'KORLANCE Winter Cohort Hiring & Internship Drive',
      'Primary assessment campaign across all 19 KORLANCE engineering, AI, cloud, design, and domain cohorts.',
      'Engineering & Technology',
      'Full Stack Web Development',
      '2026-12-01',
      '2027-02-28',
      'Active',
      now,
      JSON.stringify({
        qualifications: ['B.Tech', 'B.E', 'MCA', 'M.Tech', 'B.Sc'],
        departments: ['All Eligible Streams'],
        academicYears: ['3rd Year', '4th Year', 'Graduate'],
        graduationYears: [2026, 2027, 2028],
        requiredSkills: ['Problem Solving', 'Domain Fundamentals'],
      }),
      JSON.stringify([
        {
          id: 'rnd-1',
          name: 'Round 1 Assessment',
          durationMinutes: 45,
          totalQuestions: 21,
          maxMarks: 50,
          passingPercentage: 60,
          scheduledDate: '2026-12-15',
        },
        {
          id: 'rnd-2',
          name: 'HR Interview',
          durationMinutes: 30,
          totalQuestions: 0,
          maxMarks: 10,
          passingPercentage: 70,
          scheduledDate: '2026-12-20',
        },
      ]),
      JSON.stringify({
        sendRegistrationConfirmation: true,
        sendTestInvitation: true,
        reminderHoursBefore: 24,
        notifyHrOnSubmission: true,
      })
    );
  }

  // 6. Seed Course Assessments if empty (and ensure Finance assessment exists idempotently)
  const asmCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM assessments').get() as { cnt: number };
  const coreIds = SEED_CORE_QUESTIONS.map((q) => q.id);
  const extIds = SEED_EXTENDED_QUESTIONS.map((q) => q.id);
  const finIds = SEED_FINANCE_QUESTIONS.map((q) => q.id);
  const insertAsm = db.prepare(`
    INSERT OR IGNORE INTO assessments (id, title, description, campaign_id, domain, round, duration_minutes, start_date, end_date, total_questions, total_marks, pass_percentage, negative_marking, negative_mark_value, randomize_questions, randomize_options, allow_question_navigation, review_before_submit, require_fullscreen, require_camera, require_microphone, instructions_json, question_ids_json, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seedSingleCourseAssessment = (course: (typeof SEED_COURSES)[number], idx: number) => {
    const id =
      course.id === 'crs-01'
        ? 'asm-101'
        : course.id === 'crs-03'
        ? 'asm-102'
        : `asm-crs-${String(idx + 1).padStart(2, '0')}`;
    const codingId =
      course.id === 'crs-02' || course.id === 'crs-04'
        ? 'q-code-twosum'
        : 'q-code-dedup';
    const qIds = course.programmingEnabled
      ? [...coreIds, codingId]
      : course.id === 'crs-20'
      ? [...coreIds, ...finIds]
      : [...coreIds, ...extIds];
    const desc = course.programmingEnabled
      ? `Round 1 Screening for ${course.name}: 20 QnA (20 marks) + 1 Multi-Language Coding Compiler problem in Java/C/C++/Python (20 marks) + 10 Behaviour marks = 50 Total Marks.`
      : `Round 1 MCQ Assessment for ${course.name}: 30 QnA (20 core + 10 extended = 40 marks) + 10 Behaviour marks = 50 Total Marks.`;
    const instructions = [
      'Mandatory camera check & agreement required on both phone and laptop before starting.',
      'Do not exit Full-Screen mode during the assessment. Every exit logs a warning; more than 3 exits triggers automatic submission and 0/10 Behaviour marks.',
      'Copy, Paste, Cut, and Right-Click are blocked throughout the entire test.',
      course.programmingEnabled
        ? 'Scoring: 20 QnA (20 marks) + 1 Multi-Language Coding (20 marks) + 10 Behaviour = 50 Total Marks.'
        : 'Scoring: 30 QnA (20 Core x 1 + 10 Extended x 2 = 40 marks) + 10 Behaviour = 50 Total Marks.',
    ];

    insertAsm.run(
      id,
      `${course.name} – Round 1 Assessment`,
      desc,
      'cmp-01',
      course.name,
      'Round 1 Assessment',
      course.durationMinutes,
      '2026-12-08',
      '2027-06-30',
      qIds.length,
      50,
      60,
      0,
      0,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      JSON.stringify(instructions),
      JSON.stringify(qIds),
      'Active'
    );
  };
  if (asmCountRow.cnt === 0) {
    SEED_COURSES.forEach(seedSingleCourseAssessment);
  } else {
    const finIdx = SEED_COURSES.findIndex((c) => c.id === 'crs-20');
    if (finIdx >= 0) {
      seedSingleCourseAssessment(SEED_COURSES[finIdx], finIdx);
    }
  }

  // 7. Seed Email Templates if empty
  const tplCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM email_templates').get() as {
    cnt: number;
  };
  if (tplCountRow.cnt === 0) {
    const insertTpl = db.prepare(`
      INSERT INTO email_templates (id, key, name, subject, body, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const t of SEED_EMAIL_TEMPLATES) {
      insertTpl.run(t.id, t.key, t.name, t.subject, t.body, now);
    }
  }

  // 8. Seed Default Automation Rules if empty
  const ruleCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM automation_rules').get() as {
    cnt: number;
  };
  if (ruleCountRow.cnt === 0) {
    const insertRule = db.prepare(`
      INSERT INTO automation_rules (id, name, trigger_event, condition_domain, condition_campaign_id, condition_round, action, template_id, enabled, last_triggered_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const rules = [
      ['rule-1', 'Registration Acknowledgement', 'Student registered', 'All Domains', 'All Campaigns', 'Application Review', 'Generate confirmation email preview', 'tpl-1', 1],
      ['rule-2', 'Round 1 Assessment Invitation', 'Round 1 scheduled', 'All Domains', 'All Campaigns', 'Round 1 Assessment', 'Generate assessment invitation preview', 'tpl-2', 1],
      ['rule-3', 'Test Submission Confirmation', 'Test submitted', 'All Domains', 'All Campaigns', 'Round 1 Assessment', 'Generate confirmation email preview', 'tpl-4', 1],
      ['rule-4', 'Round 2 Selection Mail', 'Student selected for Round 2', 'All Domains', 'All Campaigns', 'Round 2 Selection', 'Generate Round 2 invitation preview', 'tpl-5', 1],
      ['rule-5', 'Video Interview Invitation', 'Interview scheduled', 'All Domains', 'All Campaigns', 'Technical Interview', 'Generate interview invitation preview', 'tpl-7', 1],
    ] as const;
    for (const r of rules) {
      insertRule.run(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], null);
    }
  }

  // 9. Seed Platform Settings singleton if empty
  const setRow = db.prepare('SELECT id FROM platform_settings WHERE id = 1').get();
  if (!setRow) {
    const defaultSettings = {
      companyDisplayName: 'KORLANCE',
      tagline: 'Build today. Lead tomorrow.',
      contactEmail: 'contact@korlance.in',
      senderEmails: ['hr@korlance.in', 'assessments@korlance.in', 'contact@korlance.in'],
      brandTheme: 'korlance-violet',
      defaultExamDuration: 45,
      defaultCameraRequired: true,
      defaultFullscreenRequired: true,
      defaultInstructions:
        'Ensure a quiet workspace, grant camera permission, and stay in locked full-screen throughout the examination.',
      notifyOnSubmission: true,
      notifyOnProctoringAlert: true,
      sessionTimeoutMinutes: 60,
      mfaPlaceholderEnabled: false,
    };
    db.prepare('INSERT INTO platform_settings (id, data_json) VALUES (1, ?)').run(
      JSON.stringify(defaultSettings)
    );
  }
}
