import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CONFIG } from './config.js';

export type SupportedLanguage = 'python' | 'java' | 'c' | 'cpp';

export interface BackendTestCase {
  id: string;
  name: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

export interface ExecutionCaseResult {
  testCaseId: string;
  name: string;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  passed: boolean;
  isHidden: boolean;
  runtimeMs: number;
}

export interface ExecutionReport {
  language: SupportedLanguage;
  compiled: boolean;
  executionMode: 'native-python' | 'native-compiled' | 'judge0' | 'sandbox-fallback';
  diagnostic: string;
  stdout: string;
  passedCount: number;
  totalCount: number;
  results: ExecutionCaseResult[];
}

function getIsolatedChildEnv(): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
    HOME: os.tmpdir(),
    TMPDIR: os.tmpdir(),
    TEMP: os.tmpdir(),
    PYTHONNOUSERSITE: '1',
    PYTHONDONTWRITEBYTECODE: '1',
  };
}

let cachedNobodyUid: { uid: number; gid: number } | null | undefined;
function getUnprivilegedIds(): { uid: number; gid: number } | null {
  if (process.platform === 'win32' || process.getuid?.() !== 0) return null;
  if (cachedNobodyUid !== undefined) return cachedNobodyUid;
  try {
    const uidOut = spawnSync('id', ['-u', 'nobody'], { encoding: 'utf8' });
    const gidOut = spawnSync('id', ['-g', 'nobody'], { encoding: 'utf8' });
    const uid = Number(uidOut.stdout?.trim());
    const gid = Number(gidOut.stdout?.trim());
    if (Number.isInteger(uid) && Number.isInteger(gid) && uid > 0) {
      cachedNobodyUid = { uid, gid };
      return cachedNobodyUid;
    }
  } catch {
    // Fallback
  }
  cachedNobodyUid = { uid: 65534, gid: 65534 };
  return cachedNobodyUid;
}

function runProcessWithStdin(
  cmd: string,
  args: string[],
  stdin: string,
  cwd: string,
  timeoutMs = 3500
): Promise<{ ok: boolean; stdout: string; stderr: string; elapsedMs: number }> {
  return new Promise((resolve) => {
    const start = Date.now();
    const unpriv = getUnprivilegedIds();
    const child = spawn(cmd, args, {
      cwd,
      env: getIsolatedChildEnv(),
      stdio: ['pipe', 'pipe', 'pipe'],
      ...(unpriv ? { uid: unpriv.uid, gid: unpriv.gid } : {}),
    });
    let stdout = '';
    let stderr = '';
    let finished = false;

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        child.kill('SIGKILL');
        resolve({
          ok: false,
          stdout: stdout.slice(0, 8000),
          stderr: 'Execution timed out (> 3.5s)',
          elapsedMs: Date.now() - start,
        });
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < 32768) stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 16384) stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        resolve({ ok: false, stdout: '', stderr: err.message, elapsedMs: Date.now() - start });
      }
    });

    child.on('close', (code) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        resolve({
          ok: code === 0,
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          elapsedMs: Date.now() - start,
        });
      }
    });

    child.stdin.write(stdin);
    child.stdin.end();
  });
}

function emptyFailureReport(
  language: SupportedLanguage,
  testCases: BackendTestCase[],
  diagnostic: string,
  stdout = '',
  mode: ExecutionReport['executionMode'] = 'sandbox-fallback'
): ExecutionReport {
  return {
    language,
    compiled: false,
    executionMode: mode,
    diagnostic,
    stdout,
    passedCount: 0,
    totalCount: testCases.length,
    results: testCases.map((tc) => ({
      testCaseId: tc.id,
      name: tc.name,
      input: tc.isHidden ? '[Hidden]' : tc.input,
      expectedOutput: tc.isHidden ? '[Hidden]' : tc.expectedOutput,
      actualOutput: '',
      passed: false,
      isHidden: tc.isHidden,
      runtimeMs: 0,
    })),
  };
}

async function runViaJudge0(params: {
  language: SupportedLanguage;
  code: string;
  testCases: BackendTestCase[];
  customInput?: string;
}): Promise<ExecutionReport> {
  const langIdMap: Record<SupportedLanguage, number> = {
    c: 50,
    cpp: 54,
    java: 62,
    python: 71,
  };
  const baseUrl = CONFIG.judge0ApiUrl.replace(/\/+$/, '');
  const languageId = langIdMap[params.language];

  const runCase = async (stdin: string) => {
    const resp = await fetch(`${baseUrl}/submissions?base64_encoded=false&wait=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source_code: params.code,
        language_id: languageId,
        stdin,
        cpu_time_limit: 3.5,
      }),
    });
    if (!resp.ok) {
      throw new Error(`Judge0 HTTP ${resp.status}`);
    }
    return (await resp.json()) as {
      stdout?: string;
      stderr?: string;
      compile_output?: string;
      status?: { id: number; description: string };
      time?: string;
    };
  };

  if (params.customInput !== undefined && params.customInput.length > 0) {
    const res = await runCase(params.customInput);
    const compiled = !res.compile_output;
    const ok = compiled && !res.stderr && (res.status?.id ?? 0) === 3;
    return {
      language: params.language,
      compiled,
      executionMode: 'judge0',
      diagnostic: compiled
        ? ok
          ? `Judge0 executed cleanly (${res.time || '0'}s).`
          : res.stderr || res.status?.description || 'Runtime error'
        : `Compile Error: ${res.compile_output}`,
      stdout: (res.stdout || res.compile_output || res.stderr || '').trim(),
      passedCount: 0,
      totalCount: params.testCases.length,
      results: emptyFailureReport(params.language, params.testCases, '').results,
    };
  }

  const results: ExecutionCaseResult[] = [];
  for (const tc of params.testCases) {
    const res = await runCase(tc.input);
    if (res.compile_output) {
      return emptyFailureReport(
        params.language,
        params.testCases,
        `Compile Error: ${res.compile_output}`,
        res.compile_output,
        'judge0'
      );
    }
    const actual = (res.stdout || '').trim();
    const ok = (res.status?.id ?? 0) === 3 && actual === tc.expectedOutput.trim();
    results.push({
      testCaseId: tc.id,
      name: tc.name,
      input: tc.isHidden ? '[Hidden Test Input]' : tc.input,
      expectedOutput: tc.isHidden ? '[Hidden Expected Output]' : tc.expectedOutput,
      actualOutput: tc.isHidden
        ? ok
          ? '[Hidden Case Passed]'
          : '[Hidden Case Failed]'
        : ok || !res.stderr
        ? actual
        : res.stderr,
      passed: ok,
      isHidden: tc.isHidden,
      runtimeMs: Math.round(Number(res.time || 0) * 1000),
    });
  }
  const passedCount = results.filter((r) => r.passed).length;
  return {
    language: params.language,
    compiled: true,
    executionMode: 'judge0',
    diagnostic: `Judge0 sandbox execution: ${passedCount}/${params.testCases.length} test cases passed.`,
    stdout: results
      .filter((r) => !r.isHidden)
      .map((r) => `[${r.name}] ${r.passed ? 'PASSED' : 'FAILED'} -> ${r.actualOutput}`)
      .join('\n'),
    passedCount,
    totalCount: params.testCases.length,
    results,
  };
}

export async function executeCodeSubmission(params: {
  prompt: string;
  language: SupportedLanguage;
  code: string;
  testCases: BackendTestCase[];
  customInput?: string;
}): Promise<ExecutionReport> {
  const { language, code, testCases, customInput } = params;

  if (!code.trim()) {
    return emptyFailureReport(language, testCases, 'Editor is empty.');
  }
  if (code.length > 50_000) {
    return emptyFailureReport(language, testCases, 'Code size exceeds 50 KB limit.');
  }
  const boundedInput = customInput !== undefined ? customInput.slice(0, 16_384) : undefined;

  const evaluateCommandCases = async (
    cmd: string,
    args: string[],
    cwd: string,
    mode: ExecutionReport['executionMode'],
    label: string
  ): Promise<ExecutionReport> => {
    if (boundedInput !== undefined && boundedInput.length > 0) {
      const run = await runProcessWithStdin(cmd, args, boundedInput, cwd);
      const results = testCases.map((tc) => ({
        testCaseId: tc.id,
        name: tc.name,
        input: tc.isHidden ? '[Hidden]' : tc.input,
        expectedOutput: tc.isHidden ? '[Hidden]' : tc.expectedOutput,
        actualOutput: tc.isHidden ? '[Hidden]' : run.stdout,
        passed: run.ok && run.stdout === tc.expectedOutput.trim(),
        isHidden: tc.isHidden,
        runtimeMs: run.elapsedMs,
      }));
      return {
        language,
        compiled: run.ok,
        executionMode: mode,
        diagnostic: run.ok
          ? `${label} executed cleanly against custom stdin (${run.elapsedMs}ms).`
          : `${label} runtime error: ${run.stderr}`,
        stdout: run.ok ? run.stdout : run.stderr,
        passedCount: results.filter((r) => r.passed).length,
        totalCount: testCases.length,
        results,
      };
    }

    const results: ExecutionCaseResult[] = [];
    for (const tc of testCases) {
      const run = await runProcessWithStdin(cmd, args, tc.input, cwd);
      const passed = run.ok && run.stdout.trim() === tc.expectedOutput.trim();
      results.push({
        testCaseId: tc.id,
        name: tc.name,
        input: tc.isHidden ? '[Hidden Test Input]' : tc.input,
        expectedOutput: tc.isHidden ? '[Hidden Expected Output]' : tc.expectedOutput,
        actualOutput: tc.isHidden
          ? passed
            ? '[Hidden Case Passed]'
            : '[Hidden Case Failed]'
          : run.ok
          ? run.stdout
          : run.stderr,
        passed,
        isHidden: tc.isHidden,
        runtimeMs: run.elapsedMs,
      });
    }

    const passedCount = results.filter((r) => r.passed).length;
    return {
      language,
      compiled: true,
      executionMode: mode,
      diagnostic: `Real ${label} execution: ${passedCount}/${testCases.length} test cases passed.`,
      stdout: results
        .filter((r) => !r.isHidden)
        .map((r) => `[${r.name}] ${r.passed ? 'PASSED' : 'FAILED'} -> ${r.actualOutput}`)
        .join('\n'),
      passedCount,
      totalCount: testCases.length,
      results,
    };
  };

  if (language === 'python') {
    const pyBin =
      process.platform === 'win32'
        ? 'python'
        : spawnSync('python3', ['--version']).status === 0
          ? 'python3'
          : 'python';
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'korlance-py-'));
    try {
      fs.chmodSync(tmpDir, 0o755);
      const scriptPath = path.join(tmpDir, 'solution.py');
      fs.writeFileSync(scriptPath, code, 'utf8');
      fs.chmodSync(scriptPath, 0o644);
      // -I runs Python in isolated mode (no user-site, ignores PYTHON* env vars, safe sys.path)
      return await evaluateCommandCases(pyBin, ['-I', scriptPath], tmpDir, 'native-python', 'Python 3');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  // Native C / C++ execution if gcc/g++ is installed
  if (language === 'c' || language === 'cpp') {
    const compiler = language === 'c' ? 'gcc' : 'g++';
    const hasCompiler = spawnSync(compiler, ['--version'], { env: getIsolatedChildEnv() }).status === 0;
    if (hasCompiler) {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `korlance-${language}-`));
      try {
        fs.chmodSync(tmpDir, 0o755);
        const srcFile = path.join(tmpDir, language === 'c' ? 'solution.c' : 'solution.cpp');
        const outBin = path.join(tmpDir, process.platform === 'win32' ? 'solution.exe' : 'solution');
        fs.writeFileSync(srcFile, code, 'utf8');
        const comp = await runProcessWithStdin(compiler, ['-O2', srcFile, '-o', outBin], '', tmpDir, 8000);
        if (!comp.ok) {
          return emptyFailureReport(
            language,
            testCases,
            `${language.toUpperCase()} Compile Error`,
            comp.stderr || 'Compilation failed.',
            'native-compiled'
          );
        }
        if (process.platform !== 'win32') fs.chmodSync(outBin, 0o755);
        return await evaluateCommandCases(outBin, [], tmpDir, 'native-compiled', language.toUpperCase());
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }
  }

  // Native Java execution if javac + java are installed
  if (language === 'java') {
    const hasJavac = spawnSync('javac', ['-version'], { env: getIsolatedChildEnv() }).status === 0;
    const hasJava = spawnSync('java', ['-version'], { env: getIsolatedChildEnv() }).status === 0;
    if (hasJavac && hasJava) {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'korlance-java-'));
      try {
        fs.chmodSync(tmpDir, 0o755);
        const classMatch = code.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
        const mainClass = classMatch?.[1] || 'Main';
        const srcFile = path.join(tmpDir, `${mainClass}.java`);
        fs.writeFileSync(srcFile, code, 'utf8');
        const comp = await runProcessWithStdin('javac', [srcFile], '', tmpDir, 10_000);
        if (!comp.ok) {
          return emptyFailureReport(
            language,
            testCases,
            'Java Compile Error',
            comp.stderr || 'javac compilation failed.',
            'native-compiled'
          );
        }
        return await evaluateCommandCases('java', ['-Xmx128m', mainClass], tmpDir, 'native-compiled', 'Java');
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }
  }

  // Remote Judge0 API execution when configured
  if (CONFIG.judge0ApiUrl) {
    try {
      return await runViaJudge0({ language, code, testCases, customInput: boundedInput });
    } catch (err) {
      return emptyFailureReport(
        language,
        testCases,
        `Remote Judge0 runner error: ${err instanceof Error ? err.message : 'Request failed'}`,
        '',
        'judge0'
      );
    }
  }

  return emptyFailureReport(
    language,
    testCases,
    `${language.toUpperCase()} compiler is not installed on this server and JUDGE0_API_URL is unset. Switch language to Python 3 / C / C++ or configure JUDGE0_API_URL.`,
    `Unavailable runtime: ${language.toUpperCase()} requires native JDK or JUDGE0_API_URL.`
  );
}
