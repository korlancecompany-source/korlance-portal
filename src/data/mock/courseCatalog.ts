import {
  Assessment,
  AssessmentQuestion,
  CodingLanguage,
  CourseConfig,
} from '@/types/portal';

const NOW_ISO = '2026-12-10T09:00:00+05:30';

export const DEFAULT_COURSES: CourseConfig[] = [
  // Programming test ENABLED by default (Courses 1-8)
  {
    id: 'crs-01',
    name: 'Full Stack Web Development',
    category: 'IT',
    programmingEnabled: true,
    qnaCount: 20,
    qnaMaxMarks: 20,
    codingCount: 1,
    codingMaxMarks: 20,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 45,
    active: true,
    aliases: ['Full Stack Development', 'Full Stack', 'Web Development', 'MERN'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-02',
    name: 'Data Science',
    category: 'IT',
    programmingEnabled: true,
    qnaCount: 20,
    qnaMaxMarks: 20,
    codingCount: 1,
    codingMaxMarks: 20,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 45,
    active: true,
    aliases: ['DS', 'Applied Data Science'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-03',
    name: 'Artificial Intelligence & Machine Learning (AIML)',
    category: 'IT',
    programmingEnabled: true,
    qnaCount: 20,
    qnaMaxMarks: 20,
    codingCount: 1,
    codingMaxMarks: 20,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 45,
    active: true,
    aliases: ['AI / Machine Learning', 'AIML', 'AI & ML', 'Machine Learning', 'Artificial Intelligence'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-04',
    name: 'Python with Data Science',
    category: 'IT',
    programmingEnabled: true,
    qnaCount: 20,
    qnaMaxMarks: 20,
    codingCount: 1,
    codingMaxMarks: 20,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 45,
    active: true,
    aliases: ['Python Data Science', 'Python DS'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-05',
    name: 'Python with Machine Learning',
    category: 'IT',
    programmingEnabled: true,
    qnaCount: 20,
    qnaMaxMarks: 20,
    codingCount: 1,
    codingMaxMarks: 20,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 45,
    active: true,
    aliases: ['Python ML', 'Python Machine Learning'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-06',
    name: 'App Development',
    category: 'IT',
    programmingEnabled: true,
    qnaCount: 20,
    qnaMaxMarks: 20,
    codingCount: 1,
    codingMaxMarks: 20,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 45,
    active: true,
    aliases: ['Mobile App Development', 'Android', 'Flutter'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-07',
    name: 'Embedded System',
    category: 'IT',
    programmingEnabled: true,
    qnaCount: 20,
    qnaMaxMarks: 20,
    codingCount: 1,
    codingMaxMarks: 20,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 45,
    active: true,
    aliases: ['Embedded Systems', 'Firmware'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-08',
    name: 'Internet of Things (IOT)',
    category: 'IT',
    programmingEnabled: true,
    qnaCount: 20,
    qnaMaxMarks: 20,
    codingCount: 1,
    codingMaxMarks: 20,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 45,
    active: true,
    aliases: ['IoT', 'Internet of Things'],
    updatedAt: NOW_ISO,
  },

  // MCQ test only by default (Courses 9-19) -> 20 base QnA + 10 extra QnA = 30 QnA (40 marks) + 10 Behaviour = 50 total
  {
    id: 'crs-09',
    name: 'Cloud Computing',
    category: 'IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['Cloud & DevOps', 'AWS', 'Cloud'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-10',
    name: 'UI-UX',
    category: 'IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['UI / UX Design', 'UI/UX', 'Product Design'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-11',
    name: 'Auto CAD & CATIA',
    category: 'Non-IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['AutoCAD & CATIA', 'CATIA', 'Mechanical CAD'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-12',
    name: 'Cyber Security',
    category: 'IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['Cybersecurity', 'InfoSec'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-13',
    name: 'VLSI',
    category: 'Non-IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['VLSI Design', 'RTL'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-14',
    name: 'Human Resource',
    category: 'Non-IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['HR', 'Human Resources'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-15',
    name: 'Data Analytics',
    category: 'IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['Business Analytics', 'Analytics'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-16',
    name: 'Digital Marketing',
    category: 'Non-IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['Marketing', 'SEO & Growth'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-17',
    name: 'Hybrid Electric Vehicles',
    category: 'Non-IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['HEV', 'Electric Vehicles', 'EV'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-18',
    name: 'Agriculture Domains',
    category: 'Non-IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['Agriculture', 'AgriTech'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-19',
    name: 'Auto CAD, SketchUp, Revit',
    category: 'Non-IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['Civil CAD', 'SketchUp', 'Revit', 'Architecture CAD'],
    updatedAt: NOW_ISO,
  },
  {
    id: 'crs-20',
    name: 'Finance',
    category: 'Non-IT',
    programmingEnabled: false,
    qnaCount: 30,
    qnaMaxMarks: 40,
    codingCount: 0,
    codingMaxMarks: 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
    durationMinutes: 40,
    active: true,
    aliases: ['Finance', 'FinTech', 'Corporate Finance', 'Financial Analysis'],
    updatedAt: NOW_ISO,
  },
];

/** Behaviour mark out of 10: 0 warnings -> 10, 1..3 warnings -> 5, >3 warnings -> 0 (auto-submit). */
export function calculateBehaviourScore(warningCount: number): number {
  if (warningCount <= 0) return 10;
  if (warningCount <= 3) return 5;
  return 0;
}

export function resolveCourseConfig(
  domainOrCourse: string,
  courses: CourseConfig[] = DEFAULT_COURSES
): CourseConfig {
  const needle = domainOrCourse.trim().toLowerCase();
  const exact = courses.find((c) => c.name.toLowerCase() === needle);
  if (exact) return exact;

  const byAlias = courses.find((c) =>
    c.aliases?.some((a) => a.toLowerCase() === needle || needle.includes(a.toLowerCase()))
  );
  if (byAlias) return byAlias;

  const partial = courses.find(
    (c) =>
      c.name.toLowerCase().includes(needle) ||
      (needle.length >= 3 && needle.includes(c.name.toLowerCase()))
  );
  return partial ?? courses[0] ?? DEFAULT_COURSES[0];
}

export function buildCourseConfigWithMode(
  base: Omit<
    CourseConfig,
    | 'qnaCount'
    | 'qnaMaxMarks'
    | 'codingCount'
    | 'codingMaxMarks'
    | 'behaviourMaxMarks'
    | 'totalMaxMarks'
  >,
  programmingEnabled: boolean
): CourseConfig {
  return {
    ...base,
    programmingEnabled,
    qnaCount: programmingEnabled ? 20 : 30,
    qnaMaxMarks: programmingEnabled ? 20 : 40,
    codingCount: programmingEnabled ? 1 : 0,
    codingMaxMarks: programmingEnabled ? 20 : 0,
    behaviourMaxMarks: 10,
    totalMaxMarks: 50,
  };
}

export const MULTI_LANGUAGE_LANGUAGES: CodingLanguage[] = ['python', 'java', 'c', 'cpp'];

export const CODING_PROBLEM_DEDUP: AssessmentQuestion = {
  id: 'q-code-dedup',
  type: 'CODING',
  prompt:
    'Unique Submission IDs (Order-Preserving Deduplication): Given space-separated integers or submission IDs from standard input, output the unique IDs in their exact first-seen order separated by single spaces.',
  domain: 'Full Stack Web Development',
  topic: 'Arrays, Sets & Deduplication',
  difficulty: 'Medium',
  marks: 20,
  sampleInput: '104 205 104 309 205 412',
  sampleOutput: '104 205 309 412',
  constraints: [
    '1 <= N <= 10^4 elements per input line',
    'Preserve original first-occurrence ordering',
    'Languages supported: Python 3, Java 17, C, C++ 17',
  ],
  codingLanguages: MULTI_LANGUAGE_LANGUAGES,
  starterCodeByLanguage: {
    python: `def solve(tokens):\n    # TODO: implement order-preserving deduplication and return space-separated string\n    pass\n\nif __name__ == "__main__":\n    import sys\n    print(solve(sys.stdin.read().split()))`,
    java: `import java.util.*;\n\npublic class Solution {\n    public static String solve(String[] tokens) {\n        // TODO: implement order-preserving deduplication\n        return "";\n    }\n\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        List<String> list = new ArrayList<>();\n        while (sc.hasNext()) list.add(sc.next());\n        System.out.println(solve(list.toArray(new String[0])));\n    }\n}`,
    c: `#include <stdio.h>\n\nint main(void) {\n    /* TODO: implement duplicate filtering over input integers */\n    return 0;\n}`,
    cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    // TODO: implement duplicate filtering preserving first-seen order\n    return 0;\n}`,
  },
  starterCode:
    'def solve(tokens):\n    # TODO: implement order-preserving deduplication\n    pass',
  testCases: [
    {
      id: 'tc-1',
      name: 'Sample Case 1',
      input: '104 205 104 309 205 412',
      expectedOutput: '104 205 309 412',
      isHidden: false,
    },
    {
      id: 'tc-2',
      name: 'Sample Case 2',
      input: '5 5 5 5',
      expectedOutput: '5',
      isHidden: false,
    },
    {
      id: 'tc-3',
      name: 'Hidden Case 1 (Reverse Duplicates)',
      input: '9 3 7 3 9 1 8',
      expectedOutput: '9 3 7 1 8',
      isHidden: true,
    },
    {
      id: 'tc-4',
      name: 'Hidden Case 2 (Unique Ordered Sequence)',
      input: '11 22 33 44',
      expectedOutput: '11 22 33 44',
      isHidden: true,
    },
  ],
  correctAnswer: '104 205 309 412',
  explanation: 'Uses a hash set to filter seen items in O(N) while preserving order.',
  createdAt: NOW_ISO,
};

export const CODING_PROBLEM_TWO_SUM: AssessmentQuestion = {
  id: 'q-code-twosum',
  type: 'CODING',
  prompt:
    'Telemetry Alert Pair Indices: Line 1 contains space-separated latency integers; Line 2 contains target sum T. Print 0-based indices i j (i < j) whose values sum to T, or "-1 -1".',
  domain: 'Data Science',
  topic: 'Hash Maps & Complexity',
  difficulty: 'Medium',
  marks: 20,
  sampleInput: '2 7 11 15\n9',
  sampleOutput: '0 1',
  constraints: [
    '2 <= N <= 10^4 elements',
    'Expected O(N) single-pass hash lookup',
    'Languages supported: Python 3, Java 17, C, C++ 17',
  ],
  codingLanguages: MULTI_LANGUAGE_LANGUAGES,
  starterCodeByLanguage: {
    python: `def solve(nums, target):\n    # TODO: implement hash-map pair complement lookup\n    return "-1 -1"`,
    java: `import java.util.*;\n\npublic class Solution {\n    public static String solve(int[] nums, int target) {\n        // TODO: implement HashMap pair complement lookup\n        return "-1 -1";\n    }\n}`,
    c: `#include <stdio.h>\n\nint main(void) {\n    /* TODO: implement two-sum index lookup */\n    return 0;\n}`,
    cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    // TODO: implement unordered_map pair lookup\n    return 0;\n}`,
  },
  starterCode: 'def solve(nums, target):\n    # TODO: implement hash-map lookup\n    pass',
  testCases: [
    {
      id: 'ts-1',
      name: 'Sample Case 1',
      input: '2 7 11 15\n9',
      expectedOutput: '0 1',
      isHidden: false,
    },
    {
      id: 'ts-2',
      name: 'Sample Case 2',
      input: '3 2 4\n6',
      expectedOutput: '1 2',
      isHidden: false,
    },
    {
      id: 'ts-3',
      name: 'Hidden Case 1 (No Match)',
      input: '1 5 9\n100',
      expectedOutput: '-1 -1',
      isHidden: true,
    },
    {
      id: 'ts-4',
      name: 'Hidden Case 2',
      input: '4 8 12 16\n24',
      expectedOutput: '1 3',
      isHidden: true,
    },
  ],
  correctAnswer: '0 1',
  explanation: 'Single-pass hash map maps value to index in O(N) time.',
  createdAt: NOW_ISO,
};

function makeCore20Qna(): AssessmentQuestion[] {
  const specs: [string, string, string[], string][] = [
    [
      'Which HTTP status code specifically confirms that a new resource was created?',
      'Backend APIs',
      ['200 OK', '201 Created', '204 No Content', '400 Bad Request'],
      '201 Created',
    ],
    [
      'Which data structure provides O(1) average lookup for unique session keys?',
      'Data Structures',
      ['Hash Table / Map', 'Singly Linked List', 'Binary Tree', 'Queue'],
      'Hash Table / Map',
    ],
    [
      'In SQL databases, what guarantees a column cannot hold NULL and must uniquely identify rows?',
      'Databases',
      ['PRIMARY KEY', 'FOREIGN INDEX', 'GROUP BY', 'VIEW'],
      'PRIMARY KEY',
    ],
    [
      'What does a Git pull request review primarily prevent before merging code?',
      'Software Engineering',
      [
        'Unreviewed defects, breaking changes, and style drift',
        'Compiling TypeScript files locally',
        'Creating browser bookmarks',
        'Installing npm packages',
      ],
      'Unreviewed defects, breaking changes, and style drift',
    ],
    [
      'If an algorithm processes N items in two nested loops of length N, its time complexity is:',
      'Algorithms',
      ['O(1)', 'O(log N)', 'O(N)', 'O(N^2)'],
      'O(N^2)',
    ],
    [
      'Which protocol encrypts browser-to-server traffic using TLS certificates?',
      'Networking',
      ['HTTP', 'HTTPS', 'FTP', 'Telnet'],
      'HTTPS',
    ],
    [
      'What is the main advantage of splitting monolithic endpoints into modular service contracts?',
      'Architecture',
      [
        'Independent testing, clean replacement, and loose coupling',
        'Removing all validation rules',
        'Eliminating network timeouts',
        'Bypassing authentication headers',
      ],
      'Independent testing, clean replacement, and loose coupling',
    ],
    [
      'A log table shows response latencies: 40ms, 45ms, 50ms, 55ms, 260ms. Which statistic best avoids outlier skew?',
      'Analytical Reasoning',
      ['Mean', 'Median', 'Range', 'Maximum'],
      'Median',
    ],
    [
      'If Team Alpha deploys 3 features/week and increases velocity by 50%, how many features deploy in 4 weeks?',
      'Logical Reasoning',
      ['12', '15', '18', '20'],
      '18',
    ],
    [
      'Which status code instructs a client to re-authenticate because its token is missing or expired?',
      'API Security',
      ['401 Unauthorized', '404 Not Found', '301 Moved Permanently', '500 Internal Error'],
      '401 Unauthorized',
    ],
    [
      'In RESTful design, which HTTP method should replace an entire existing record idempotently?',
      'Web Engineering',
      ['POST', 'PUT', 'CONNECT', 'TRACE'],
      'PUT',
    ],
    [
      'What does Continuous Integration (CI) execute automatically on every pushed commit?',
      'DevOps Basics',
      [
        'Automated build, linting, and unit/integration test checks',
        'Manual server restarts in production only',
        'Customer billing emails',
        'Hardware RAM upgrades',
      ],
      'Automated build, linting, and unit/integration test checks',
    ],
    [
      'If a dataset has 98% healthy rows and 2% anomalies, why can raw accuracy be misleading?',
      'Evaluation Metrics',
      [
        'Predicting healthy for every row still scores 98% while missing all anomalies',
        'Precision and recall always exceed 100%',
        'Cross-validation only works on balanced text',
        'F1 score requires zero true negatives',
      ],
      'Predicting healthy for every row still scores 98% while missing all anomalies',
    ],
    [
      'What is the purpose of an index on a frequently queried database foreign-key column?',
      'Databases',
      [
        'Significantly speeds up read lookups and join queries',
        'Encrypts plain-text passwords automatically',
        'Compresses frontend CSS stylesheets',
        'Deletes stale transactions hourly',
      ],
      'Significantly speeds up read lookups and join queries',
    ],
    [
      'All KORLANCE sprints require code documentation; Sprint B is a KORLANCE sprint. Which statement holds?',
      'Logical Deduction',
      [
        'Sprint B requires code documentation',
        'Only Sprint B uses documentation',
        'No sprint tests software',
        'Documentation replaces testing',
      ],
      'Sprint B requires code documentation',
    ],
    [
      'Why must user-submitted form inputs be validated on BOTH client and server?',
      'Security',
      [
        'Client validation helps UX while server validation enforces trust boundaries',
        'Browser storage automatically prevents SQL injection',
        'HTML forms cannot send strings over JSON',
        'Servers skip validation when CSS loads cleanly',
      ],
      'Client validation helps UX while server validation enforces trust boundaries',
    ],
    [
      'Which approach helps verify root cause cleanly before writing a bug fix?',
      'Debugging',
      [
        'Reproduce reliably with minimal input and inspect failing assertions/logs',
        'Delete failing unit tests immediately',
        'Reboot the browser repeatedly',
        'Disable TypeScript strict checks',
      ],
      'Reproduce reliably with minimal input and inspect failing assertions/logs',
    ],
    [
      'What is the output of a First-In First-Out (FIFO) queue after enqueue(10), enqueue(20), dequeue()?',
      'Data Structures',
      ['10', '20', '30', 'Empty'],
      '10',
    ],
    [
      'A pipeline stage drops 20% of 500 applicants before interview. How many reach the interview stage?',
      'Quantitative Reasoning',
      ['350', '400', '420', '450'],
      '400',
    ],
    [
      'Why should production secrets (API keys, DB passwords) live in environment variables rather than source commits?',
      'Security Hygiene',
      [
        'Prevents credential leaks across git history and builds',
        'Makes CSS load faster',
        'Converts TypeScript into Python',
        'Enables webcam access without permissions',
      ],
      'Prevents credential leaks across git history and builds',
    ],
  ];

  return specs.map(([prompt, topic, options, correctAnswer], idx) => ({
    id: `q-core-${String(idx + 1).padStart(2, '0')}`,
    type: 'MCQ',
    prompt,
    domain: 'Core Engineering & Aptitude',
    topic,
    difficulty: idx % 3 === 0 ? 'Easy' : idx % 3 === 1 ? 'Medium' : 'Hard',
    marks: 1,
    options,
    correctAnswer,
    explanation: `Core fundamental concept tested for KORLANCE Round 1 (${topic}).`,
    createdAt: NOW_ISO,
  }));
}

function makeExtended10NonItQna(): AssessmentQuestion[] {
  const specs: [string, string, string[], string][] = [
    [
      'When auditing engineering drawings (AutoCAD / Revit / CATIA), what is the primary benefit of standardized layer naming?',
      'CAD & Design Standards',
      [
        'Consistent multi-team visibility, clash checks, and plotting accuracy',
        'Eliminating dimension units',
        'Preventing file saves in PDF',
        'Auto-generating PCB traces',
      ],
      'Consistent multi-team visibility, clash checks, and plotting accuracy',
    ],
    [
      'In Hybrid Electric Vehicles (HEVs), regenerative braking primarily recovers kinetic energy to:',
      'Electric Powertrain',
      [
        'Recharge the traction battery pack during deceleration',
        'Increase exhaust manifold temperature',
        'Bypass the inverter continuously',
        'Reduce tire pressure mechanically',
      ],
      'Recharge the traction battery pack during deceleration',
    ],
    [
      'In VLSI verification, what does Static Timing Analysis (STA) validate without running full dynamic vectors?',
      'VLSI Timing',
      [
        'Setup and hold timing constraints across synchronous paths',
        'PCB enclosure paint durability',
        'Mechanical torque tolerance',
        'Cloud CDN caching rules',
      ],
      'Setup and hold timing constraints across synchronous paths',
    ],
    [
      'In Digital Marketing funnels, which metric divides total conversions by total landing page visits?',
      'Growth & Analytics',
      ['Conversion Rate', 'Bounce Count', 'Impressions', 'Domain Authority'],
      'Conversion Rate',
    ],
    [
      'In HR talent screening, why should structured interview scorecards follow a fixed rubric?',
      'Human Resource Practice',
      [
        'Reduces evaluator bias and enables fair candidate comparisons',
        'Eliminates role-specific technical checks',
        'Hides interview feedback from hiring managers',
        'Replaces written job descriptions',
      ],
      'Reduces evaluator bias and enables fair candidate comparisons',
    ],
    [
      'In precision Agriculture Domains, soil moisture telemetry drives automated irrigation primarily to:',
      'Precision Agriculture',
      [
        'Optimize water conservation while maintaining crop root hydration',
        'Increase fertilizer runoff intentionally',
        'Disable weather forecasting',
        'Store raw images inside batteries',
      ],
      'Optimize water conservation while maintaining crop root hydration',
    ],
    [
      'In Cloud & Cyber Security architecture, applying the Principle of Least Privilege guarantees:',
      'Security & Governance',
      [
        'Users and services receive only the minimum permissions needed for their task',
        'Every account holds administrator rights temporarily',
        'Passwords never require rotation',
        'Public buckets stay writable by default',
      ],
      'Users and services receive only the minimum permissions needed for their task',
    ],
    [
      'In UI-UX design usability testing, what does maintaining WCAG AA contrast ratio ensure?',
      'Accessibility & UI-UX',
      [
        'Text and controls remain legible for users with low vision or glare',
        'Animations run at 240 FPS',
        'Forms submit without labels',
        'Buttons hide focus outlines',
      ],
      'Text and controls remain legible for users with low vision or glare',
    ],
    [
      'A cohort campaign drops cost-per-lead from INR 400 to INR 280 across 50 leads. What is total savings?',
      'Applied Data Analytics',
      ['INR 4,000', 'INR 5,000', 'INR 6,000', 'INR 8,500'],
      'INR 6,000',
    ],
    [
      'In BIM / Revit collaborative modeling, maintaining a central shared coordinate origin ensures:',
      'BIM & Construction',
      [
        'Structural, architectural, and MEP models align cleanly without spatial offset',
        'Structural sheets print without scale bars',
        'Materials omit thickness properties',
        'Revisions delete prior comments',
      ],
      'Structural, architectural, and MEP models align cleanly without spatial offset',
    ],
  ];

  return specs.map(([prompt, topic, options, correctAnswer], idx) => ({
    id: `q-ext-${String(idx + 1).padStart(2, '0')}`,
    type: 'MCQ',
    prompt,
    domain: 'Extended Domain Reasoning',
    topic,
    difficulty: 'Medium',
    marks: 2, // 10 extra questions x 2 marks = 20 extra marks (+ 20 core x 1 = 40 QnA + 10 Behaviour = 50 total)
    options,
    correctAnswer,
    explanation: `Extended applied domain assessment item (${topic}).`,
    createdAt: NOW_ISO,
  }));
}

function makeFinance10Qna(): AssessmentQuestion[] {
  const specs: Array<[string, string, string[], string]> = [
    [
      'In corporate financial analysis, which statement reports a company’s assets, liabilities, and shareholders’ equity at a specific point in time?',
      'Financial Statements',
      ['Balance Sheet', 'Income Statement', 'Cash Flow Statement', 'Trial Adjustment Ledger'],
      'Balance Sheet',
    ],
    [
      'What does Net Working Capital (NWC) measure for short-term business liquidity?',
      'Working Capital',
      [
        'Current Assets minus Current Liabilities',
        'Total Debt minus Cash Equivalents',
        'Operating Revenue minus Fixed Assets',
        'Net Profit plus Depreciation',
      ],
      'Current Assets minus Current Liabilities',
    ],
    [
      'In capital budgeting, a project with a positive Net Present Value (NPV > 0) at the company’s hurdle rate indicates that:',
      'Capital Budgeting',
      [
        'Expected cash inflows exceed costs in present value terms',
        'The project will lose money relative to the discount rate',
        'Internal Rate of Return (IRR) is below cost of capital',
        'Payback period equals infinite years',
      ],
      'Expected cash inflows exceed costs in present value terms',
    ],
    [
      'Why is EBITDA commonly used when comparing operating performance across companies in different capital structures?',
      'Valuation & Profitability',
      [
        'It isolates core operating cash profitability before interest, tax, and non-cash depreciation differences',
        'It eliminates all operating expenses from the income statement',
        'It replaces audited cash flow statements legally',
        'It excludes customer revenue collections',
      ],
      'It isolates core operating cash profitability before interest, tax, and non-cash depreciation differences',
    ],
    [
      'A firm earns INR 12,00,000 in annual revenue with Cost of Goods Sold (COGS) of INR 7,20,000. What is its Gross Profit Margin?',
      'Financial Ratios',
      ['30%', '40%', '50%', '60%'],
      '40%',
    ],
    [
      'Under double-entry accounting rules, how is an increase in Accounts Receivable from a credit sale recorded?',
      'Accounting Principles',
      [
        'As a Debit to Accounts Receivable (Asset) and Credit to Revenue',
        'As a Credit to Assets and Debit to Expenses',
        'Only when physical cash arrives next quarter',
        'Directly subtracted from Retained Earnings',
      ],
      'As a Debit to Accounts Receivable (Asset) and Credit to Revenue',
    ],
    [
      'Why does the Quick Ratio (Acid-Test Ratio) exclude inventory from Current Assets when evaluating immediate liquidity?',
      'Liquidity Analysis',
      [
        'Inventory typically takes longer to convert into cash without discounting',
        'Inventory is classified as a long-term liability',
        'Quick Ratio ignores cash and bank balances',
        'Accounting rules forbid valuing raw materials',
      ],
      'Inventory typically takes longer to convert into cash without discounting',
    ],
    [
      'According to the Time Value of Money principle, receiving INR 1,00,000 today is worth more than receiving INR 1,00,000 three years from now primarily because:',
      'Time Value of Money',
      [
        'Capital available today can be invested immediately to earn positive returns',
        'Compound interest always decreases nominal cash over time',
        'Future cash flows carry zero inflation risk',
        'Present value increases when discount rates rise',
      ],
      'Capital available today can be invested immediately to earn positive returns',
    ],
    [
      'What is the primary financial purpose of maintaining internal audit controls and segregation of duties in accounts payable?',
      'Audit & Risk Governance',
      [
        'Prevent unauthorized disbursements, fraud, and reconciliation errors',
        'Delay legitimate vendor invoices indefinitely',
        'Eliminate statutory tax filing requirements',
        'Combine approval and payment execution in a single user account',
      ],
      'Prevent unauthorized disbursements, fraud, and reconciliation errors',
    ],
    [
      'If a SaaS company’s Customer Acquisition Cost (CAC) is INR 6,000 and Customer Lifetime Value (LTV) is INR 24,000, what is its LTV:CAC ratio?',
      'Unit Economics',
      ['2:1', '3:1', '4:1', '6:1'],
      '4:1',
    ],
  ];

  return specs.map(([prompt, topic, options, correctAnswer], idx) => ({
    id: `q-fin-${String(idx + 1).padStart(2, '0')}`,
    type: 'MCQ',
    prompt,
    domain: 'Finance',
    topic,
    difficulty: idx % 2 === 0 ? 'Medium' : 'Easy',
    marks: 2,
    options,
    correctAnswer,
    explanation: `Applied Finance & Financial Analysis assessment item (${topic}).`,
    createdAt: NOW_ISO,
  }));
}

export const COURSE_CORE_20_QUESTIONS = makeCore20Qna();
export const COURSE_EXTENDED_10_QUESTIONS = makeExtended10NonItQna();
export const COURSE_FINANCE_10_QUESTIONS = makeFinance10Qna();
export const COURSE_DEFAULT_CODING_PROBLEMS = [CODING_PROBLEM_DEDUP, CODING_PROBLEM_TWO_SUM];

export function buildQuestionIdsForCourse(course: CourseConfig): string[] {
  const coreIds = COURSE_CORE_20_QUESTIONS.map((q) => q.id);
  if (course.programmingEnabled) {
    const codingId =
      course.id === 'crs-02' || course.id === 'crs-04'
        ? CODING_PROBLEM_TWO_SUM.id
        : CODING_PROBLEM_DEDUP.id;
    return [...coreIds, codingId];
  }
  if (course.id === 'crs-20' || course.name.toLowerCase() === 'finance') {
    return [...coreIds, ...COURSE_FINANCE_10_QUESTIONS.map((q) => q.id)];
  }
  return [...coreIds, ...COURSE_EXTENDED_10_QUESTIONS.map((q) => q.id)];
}

export function buildDefaultAssessmentsForCourses(
  courses: CourseConfig[],
  campaignId = 'cmp-01'
): Assessment[] {
  return courses.map((course, idx) => {
    const isFullStack = course.id === 'crs-01';
    const isAiml = course.id === 'crs-03';
    const id = isFullStack
      ? 'asm-101'
      : isAiml
      ? 'asm-102'
      : `asm-crs-${String(idx + 1).padStart(2, '0')}`;

    const questionIds = buildQuestionIdsForCourse(course);
    return {
      id,
      title: `${course.name} – Round 1 Assessment`,
      description: course.programmingEnabled
        ? `Round 1 Screening for ${course.name}: 20 QnA (20 marks) + 1 Multi-Language Coding Compiler problem in Java/C/C++/Python (20 marks) + 10 Behaviour marks = 50 Total Marks.`
        : `Round 1 MCQ Assessment for ${course.name}: 30 QnA (20 core + 10 extended = 40 marks) + 10 Behaviour marks = 50 Total Marks.`,
      campaignId,
      domain: course.name,
      round: 'Round 1 Assessment',
      durationMinutes: course.durationMinutes,
      startDate: '2026-12-08',
      endDate: '2026-12-30',
      totalQuestions: questionIds.length,
      totalMarks: 50,
      passPercentage: 60,
      negativeMarking: false,
      negativeMarkValue: 0,
      randomizeQuestions: true,
      randomizeOptions: true,
      allowQuestionNavigation: true,
      reviewBeforeSubmit: true,
      requireFullscreen: true,
      requireCamera: true,
      requireMicrophone: false,
      instructions: [
        'Mandatory camera check & agreement required on both phone and laptop before starting.',
        'Do not exit Full-Screen mode during the assessment. Every exit logs a warning; more than 3 exits triggers automatic submission and 0/10 Behaviour marks.',
        'Copy, Paste, Cut, and Right-Click are blocked throughout the entire test.',
        course.programmingEnabled
          ? 'Scoring: 20 QnA (20 marks) + 1 Multi-Language Coding (20 marks) + 10 Behaviour = 50 Total Marks.'
          : 'Scoring: 30 QnA (20 Core x 1 + 10 Extended x 2 = 40 marks) + 10 Behaviour = 50 Total Marks.',
      ],
      questionIds,
      status: 'Active',
    };
  });
}
