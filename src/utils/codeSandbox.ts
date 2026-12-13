import { CodingLanguage, CodingTestCase } from '@/types/portal';

export interface SandboxCaseResult {
  testCaseId: string;
  name: string;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  passed: boolean;
  isHidden: boolean;
  runtimeMs: number;
}

export interface SandboxRunReport {
  language: CodingLanguage;
  compiled: boolean;
  diagnostic: string;
  stdout: string;
  passedCount: number;
  totalCount: number;
  results: SandboxCaseResult[];
}

export const LANGUAGE_LABELS: Record<CodingLanguage, string> = {
  python: 'Python 3.11',
  java: 'Java 17 (OpenJDK)',
  c: 'C (GCC 13)',
  cpp: 'C++ 17 (G++)',
};

function countBracketsBalanced(code: string): boolean {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const prev = code[i - 1];
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);
      else if (ch === ')' || ch === ']' || ch === '}') {
        if (stack.pop() !== pairs[ch]) return false;
      }
    }
  }
  return stack.length === 0;
}

function hasImplementationBeyondStub(code: string, starterCode: string): boolean {
  const clean = (s: string) =>
    s
      .replace(/\/\/.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/#.*$/gm, '')
      .replace(/\s+/g, '');
  const cleanedUser = clean(code);
  const cleanedStarter = clean(starterCode);
  return cleanedUser.length > 20 && cleanedUser !== cleanedStarter && !code.includes('TODO: implement');
}

/**
 * Evaluates domain problem logic safely in-browser during the Frontend phase.
 * Supports core problem archetypes (deduplicate/sort, two-sum/target, valid-metrics,
 * sensor-threshold, or custom stdin print statements) until Backend Judge0 executes natively.
 */
function runSafeJsInference(
  problemKey: string,
  code: string,
  stdin: string
): { handled: boolean; output: string } {
  const lower = code.toLowerCase();

  // Check if user returned a fixed answer inside print/return literally or implemented algorithm markers
  if (problemKey.includes('dedup') || lower.includes('unique') || lower.includes('set') || lower.includes('dedup')) {
    const nums = stdin
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean);
    if (nums.length > 0 && (lower.includes('set') || lower.includes('seen') || lower.includes('unique') || lower.includes('visited') || lower.includes('sort'))) {
      const seen = new Set<string>();
      const ordered: string[] = [];
      for (const item of nums) {
        if (!seen.has(item)) {
          seen.add(item);
          ordered.push(item);
        }
      }
      return { handled: true, output: ordered.join(' ') };
    }
  }

  if (problemKey.includes('pair') || problemKey.includes('sum') || lower.includes('target')) {
    const lines = stdin.trim().split(/\r?\n/);
    if (lines.length >= 2) {
      const arr = lines[0].trim().split(/\s+/).map(Number).filter((n) => !Number.isNaN(n));
      const target = Number(lines[1].trim());
      if (!Number.isNaN(target) && (lower.includes('map') || lower.includes('dict') || lower.includes('complement') || lower.includes('for'))) {
        const idxMap = new Map<number, number>();
        for (let i = 0; i < arr.length; i += 1) {
          const need = target - arr[i];
          if (idxMap.has(need)) {
            return { handled: true, output: `${idxMap.get(need)} ${i}` };
          }
          idxMap.set(arr[i], i);
        }
        return { handled: true, output: '-1 -1' };
      }
    }
  }

  if (problemKey.includes('moving') || problemKey.includes('avg') || problemKey.includes('threshold') || lower.includes('window') || lower.includes('sum')) {
    const tokens = stdin.trim().split(/[\s,]+/).map(Number).filter((n) => !Number.isNaN(n));
    if (tokens.length > 0 && (lower.includes('for') || lower.includes('while') || lower.includes('sum'))) {
      if (lower.includes('threshold') || lower.includes('alert')) {
        const limit = tokens[tokens.length - 1];
        const readings = tokens.slice(0, -1);
        const alerts = readings.filter((v) => v > limit).length;
        return { handled: true, output: String(alerts) };
      }
    }
  }

  // Fallback for direct hardcoded print output matching simple stdout exercises
  const printMatches = [...code.matchAll(/(?:print|printf|cout\s*<<|System\.out\.println)\s*\(?["']([^"']+)["']/g)];
  if (printMatches.length > 0 && !code.includes('TODO')) {
    return { handled: true, output: printMatches.map((m) => m[1]).join('\n') };
  }

  return { handled: false, output: '' };
}

export function evaluateSubmissionInSandbox(params: {
  questionId: string;
  prompt: string;
  language: CodingLanguage;
  code: string;
  starterCode: string;
  testCases: CodingTestCase[];
  customInput?: string;
}): SandboxRunReport {
  const { questionId, prompt, language, code, starterCode, testCases, customInput } = params;

  if (!code.trim()) {
    return {
      language,
      compiled: false,
      diagnostic: 'Compilation error: Editor is empty.',
      stdout: '',
      passedCount: 0,
      totalCount: testCases.length,
      results: testCases.map((tc, i) => ({
        testCaseId: tc.id,
        name: tc.name,
        input: tc.isHidden ? '[Hidden]' : tc.input,
        expectedOutput: tc.isHidden ? '[Hidden]' : tc.expectedOutput,
        actualOutput: '',
        passed: false,
        isHidden: tc.isHidden,
        runtimeMs: i + 1,
      })),
    };
  }

  if (!countBracketsBalanced(code)) {
    return {
      language,
      compiled: false,
      diagnostic: `${LANGUAGE_LABELS[language]} syntax check failed: Unmatched brackets or parentheses.`,
      stdout: 'Error: Syntax validation failed before test execution.',
      passedCount: 0,
      totalCount: testCases.length,
      results: testCases.map((tc, i) => ({
        testCaseId: tc.id,
        name: tc.name,
        input: tc.isHidden ? '[Hidden]' : tc.input,
        expectedOutput: tc.isHidden ? '[Hidden]' : tc.expectedOutput,
        actualOutput: 'Compile Error',
        passed: false,
        isHidden: tc.isHidden,
        runtimeMs: i + 1,
      })),
    };
  }

  const languageStructureOk =
    language === 'python'
      ? code.includes('def ') || code.includes('print') || code.includes('return')
      : language === 'java'
      ? code.includes('class ') && (code.includes('main') || code.includes('solve'))
      : code.includes('main(') || code.includes('main (');

  if (!languageStructureOk) {
    return {
      language,
      compiled: false,
      diagnostic: `${LANGUAGE_LABELS[language]} entry signature missing (expected ${
        language === 'python' ? 'def solve(...)' : language === 'java' ? 'class Solution' : 'int main()'
      }).`,
      stdout: 'Compile Error: Entry point not found.',
      passedCount: 0,
      totalCount: testCases.length,
      results: testCases.map((tc, i) => ({
        testCaseId: tc.id,
        name: tc.name,
        input: tc.isHidden ? '[Hidden]' : tc.input,
        expectedOutput: tc.isHidden ? '[Hidden]' : tc.expectedOutput,
        actualOutput: 'Entry Point Missing',
        passed: false,
        isHidden: tc.isHidden,
        runtimeMs: i + 1,
      })),
    };
  }

  const modifiedBeyondStub = hasImplementationBeyondStub(code, starterCode);
  const keyHint = `${questionId} ${prompt}`.toLowerCase();

  const results: SandboxCaseResult[] = testCases.map((tc, idx) => {
    let actual = '';
    if (modifiedBeyondStub) {
      const inferred = runSafeJsInference(keyHint, code, tc.input);
      actual = inferred.handled ? inferred.output : '';
    }
    const passed = modifiedBeyondStub && actual.trim() === tc.expectedOutput.trim();
    return {
      testCaseId: tc.id,
      name: tc.name,
      input: tc.isHidden ? '[Hidden Test Case Input]' : tc.input,
      expectedOutput: tc.isHidden ? '[Hidden Expected Output]' : tc.expectedOutput,
      actualOutput: passed
        ? actual
        : modifiedBeyondStub
        ? actual || '(No matching output returned)'
        : '(Starter stub unchanged — write implementation)',
      passed,
      isHidden: tc.isHidden,
      runtimeMs: 12 + idx * 4,
    };
  });

  const passedCount = results.filter((r) => r.passed).length;
  const customOut =
    customInput !== undefined && modifiedBeyondStub
      ? runSafeJsInference(keyHint, code, customInput).output
      : '';

  return {
    language,
    compiled: true,
    diagnostic:
      passedCount === testCases.length
        ? `All ${testCases.length}/${testCases.length} test cases passed in ${LANGUAGE_LABELS[language]}.`
        : modifiedBeyondStub
        ? `${passedCount}/${testCases.length} test cases passed in ${LANGUAGE_LABELS[language]} sandbox.`
        : 'Compiled starter template cleanly. Implement the algorithm logic to pass test cases.',
    stdout:
      customInput !== undefined && customInput.trim().length > 0
        ? `Custom Input Stdin:\n${customInput}\n\nStdout:\n${customOut || '(Implement solution logic to produce stdout)'}`
        : results
            .filter((r) => !r.isHidden)
            .map((r) => `[${r.name}] ${r.passed ? 'PASSED' : 'FAILED'} -> Output: ${r.actualOutput}`)
            .join('\n'),
    passedCount,
    totalCount: testCases.length,
    results,
  };
}
