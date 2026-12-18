export function calculateBehaviourScore(warningCount: number): number {
  if (warningCount <= 0) return 10;
  if (warningCount <= 3) return 5;
  return 0;
}

export function formatTime12Backend(timeOrIso: string): string {
  if (!timeOrIso) return '—';
  const amPmMatch = timeOrIso.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (amPmMatch) {
    return `${amPmMatch[1].padStart(2, '0')}:${amPmMatch[2]} ${amPmMatch[3].toUpperCase()}`;
  }
  const hhmmMatch = timeOrIso.match(/^(\d{1,2}):(\d{2})/);
  if (hhmmMatch) {
    const rawH = Number(hhmmMatch[1]);
    const period = rawH >= 12 ? 'PM' : 'AM';
    const h12 = rawH % 12 || 12;
    return `${String(h12).padStart(2, '0')}:${hhmmMatch[2]} ${period}`;
  }
  const d = new Date(timeOrIso);
  if (!Number.isNaN(d.getTime())) {
    const rawH = d.getHours();
    const period = rawH >= 12 ? 'PM' : 'AM';
    const h12 = rawH % 12 || 12;
    return `${String(h12).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} ${period}`;
  }
  return timeOrIso;
}

export function interpolateTemplateText(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? `{{${k}}}`);
}

export function gradeServerAttempt(params: {
  assessment: {
    id: string;
    title: string;
    round: string;
    totalMarks: number;
    passPercentage: number;
    negativeMarking: boolean;
    negativeMarkValue: number;
  };
  questions: Array<{
    id: string;
    type: string;
    marks: number;
    correctAnswer: string | string[];
  }>;
  attempt: {
    id: string;
    candidateId: string;
    studentId: string;
    answers: Record<string, string | string[]>;
    warningCount?: number;
    codingPassedCases?: number;
    codingTotalCases?: number;
    joinedAt?: string;
    startedAt?: string;
    terminationReason?: string;
  };
}) {
  const { assessment, questions, attempt } = params;
  let qnaScore = 0;
  let qnaMaxScore = 0;
  let codingScore = 0;
  let codingMaxScore = 0;
  let questionsAttempted = 0;

  for (const q of questions) {
    const ans = attempt.answers[q.id];
    const hasAns = Array.isArray(ans)
      ? ans.length > 0
      : typeof ans === 'string' && ans.trim().length > 0;
    if (hasAns) questionsAttempted += 1;

    if (q.type === 'CODING') {
      codingMaxScore += q.marks;
      if (
        attempt.codingPassedCases !== undefined &&
        attempt.codingTotalCases &&
        attempt.codingTotalCases > 0
      ) {
        codingScore += Math.round((attempt.codingPassedCases / attempt.codingTotalCases) * q.marks);
      }
      continue;
    }

    qnaMaxScore += q.marks;
    if (!ans) continue;

    if (q.type === 'MCQ' || q.type === 'TRUE_FALSE' || q.type === 'LOGICAL') {
      if (typeof ans === 'string' && ans === q.correctAnswer) {
        qnaScore += q.marks;
      } else if (assessment.negativeMarking) {
        qnaScore -= assessment.negativeMarkValue;
      }
    } else if (q.type === 'MSQ') {
      const expected = Array.isArray(q.correctAnswer) ? [...q.correctAnswer].sort() : [];
      const given = Array.isArray(ans) ? [...ans].sort() : [];
      if (expected.length === given.length && expected.every((v, i) => v === given[i])) {
        qnaScore += q.marks;
      } else if (assessment.negativeMarking && given.length > 0) {
        qnaScore -= assessment.negativeMarkValue;
      }
    } else {
      const text = typeof ans === 'string' ? ans.trim().toLowerCase() : '';
      const expectedText =
        typeof q.correctAnswer === 'string'
          ? q.correctAnswer.trim().toLowerCase()
          : Array.isArray(q.correctAnswer)
          ? q.correctAnswer.join(' ').toLowerCase()
          : '';
      const keywords = expectedText
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4);
      if (text && keywords.length > 0) {
        const matched = keywords.filter((kw) => text.includes(kw)).length;
        const ratio = matched / keywords.length;
        if (ratio >= 0.5) qnaScore += q.marks;
        else if (ratio >= 0.25) qnaScore += Math.round(q.marks * 0.5);
      }
    }
  }

  qnaScore = Math.max(0, qnaScore);

  const behaviourMaxScore = 10;
  const warningsCount = attempt.warningCount ?? 0;
  const behaviourScore = calculateBehaviourScore(warningsCount);
  const score = qnaScore + codingScore + behaviourScore;
  const examMax = qnaMaxScore + codingMaxScore;
  const maxScore = (examMax > 0 ? examMax : Math.max(10, assessment.totalMarks - behaviourMaxScore)) + behaviourMaxScore;
  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0;
  const passed = percentage >= assessment.passPercentage;

  return {
    score,
    maxScore,
    percentage,
    passed,
    qnaScore,
    qnaMaxScore,
    codingScore,
    codingMaxScore,
    behaviourScore,
    behaviourMaxScore,
    warningsCount,
    questionsAttempted,
    totalQuestions: questions.length,
    feedback: passed
      ? 'Evaluation recorded: QnA, Coding Compiler test cases, and Exam Behaviour score met the threshold.'
      : 'Evaluation recorded: QnA, Coding Compiler test cases, and Exam Behaviour score logged for HR review.',
  };
}
