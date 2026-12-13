import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Play,
  RotateCcw,
  ShieldAlert,
  Terminal,
  XCircle,
} from 'lucide-react';
import { usePortal, ServerCodeExecutionReport } from '@/context/PortalContext';
import { AssessmentQuestion, CodingLanguage } from '@/types/portal';
import { cn } from '@/utils/cn';
import {
  evaluateSubmissionInSandbox,
  LANGUAGE_LABELS,
  SandboxRunReport,
} from '@/utils/codeSandbox';

interface MultiLanguageCompilerProps {
  attemptId?: string;
  question: AssessmentQuestion;
  activeLanguage: CodingLanguage;
  codeByLanguage: Partial<Record<CodingLanguage, string>>;
  onCodeChange: (
    language: CodingLanguage,
    nextCode: string,
    codeMap: Partial<Record<CodingLanguage, string>>
  ) => void;
  onTestRunResult: (passedCount: number, totalCount: number, language: CodingLanguage) => void;
  onBlockedClipboard?: (action: string) => void;
}

const DEFAULT_FALLBACK_STUBS: Record<CodingLanguage, string> = {
  python: 'def solve(data):\n    # TODO: implement solution\n    pass\n',
  java: 'public class Solution {\n    public static void main(String[] args) {\n        // TODO: implement solution\n    }\n}\n',
  c: '#include <stdio.h>\n\nint main(void) {\n    /* TODO: implement solution */\n    return 0;\n}\n',
  cpp: '#include <iostream>\nusing namespace std;\n\nint main() {\n    // TODO: implement solution\n    return 0;\n}\n',
};

export const MultiLanguageCompiler: React.FC<MultiLanguageCompilerProps> = ({
  attemptId,
  question,
  activeLanguage,
  codeByLanguage,
  onCodeChange,
  onTestRunResult,
  onBlockedClipboard,
}) => {
  const { executeCodeOnServer } = usePortal();
  const [running, setRunning] = useState(false);
  const availableLanguages: CodingLanguage[] = question.codingLanguages ?? [
    'python',
    'java',
    'c',
    'cpp',
  ];

  const getStarter = (lang: CodingLanguage) =>
    question.starterCodeByLanguage?.[lang] ??
    (lang === 'python' && question.starterCode ? question.starterCode : undefined) ??
    DEFAULT_FALLBACK_STUBS[lang];

  const [consoleTab, setConsoleTab] = useState<'cases' | 'stdin' | 'output'>('cases');
  const [customInput, setCustomInput] = useState(question.sampleInput ?? '');
  const [lastReport, setLastReport] = useState<
    (SandboxRunReport | ServerCodeExecutionReport) | null
  >(null);

  useEffect(() => {
    setCustomInput(question.sampleInput ?? '');
    setLastReport(null);
    setConsoleTab('cases');
  }, [question.id, question.sampleInput]);

  const currentCode = codeByLanguage[activeLanguage] ?? getStarter(activeLanguage);
  const lineCount = Math.max(14, currentCode.split('\n').length);

  const testCases = question.testCases ?? [
    {
      id: 'default-tc-1',
      name: 'Sample Case 1',
      input: question.sampleInput ?? '1 2 3',
      expectedOutput: question.sampleOutput ?? '1 2 3',
      isHidden: false,
    },
  ];

  const handleLanguageSwitch = (nextLang: CodingLanguage) => {
    const existing = codeByLanguage[nextLang] ?? getStarter(nextLang);
    const updatedMap = {
      ...codeByLanguage,
      [activeLanguage]: currentCode,
      [nextLang]: existing,
    };
    onCodeChange(nextLang, existing, updatedMap);
  };

  const handleEditorChange = (val: string) => {
    const updatedMap = {
      ...codeByLanguage,
      [activeLanguage]: val,
    };
    onCodeChange(activeLanguage, val, updatedMap);
  };

  const handleRun = async (withCustomStdin: boolean) => {
    setRunning(true);
    try {
      const report = await executeCodeOnServer({
        attemptId,
        questionId: question.id,
        language: activeLanguage,
        code: currentCode,
        customInput: withCustomStdin ? customInput : undefined,
      });
      setLastReport(report);
      setConsoleTab(withCustomStdin ? 'output' : 'cases');
      onTestRunResult(report.passedCount, report.totalCount, activeLanguage);
    } catch {
      const report = evaluateSubmissionInSandbox({
        questionId: question.id,
        prompt: question.prompt,
        language: activeLanguage,
        code: currentCode,
        starterCode: getStarter(activeLanguage),
        testCases,
        customInput: withCustomStdin ? customInput : undefined,
      });
      setLastReport(report);
      setConsoleTab(withCustomStdin ? 'output' : 'cases');
      onTestRunResult(report.passedCount, report.totalCount, activeLanguage);
    } finally {
      setRunning(false);
    }
  };

  const blockClipboard = (e: React.ClipboardEvent | React.MouseEvent, label: string) => {
    e.preventDefault();
    onBlockedClipboard?.(label);
  };

  const handleTabIndent = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = `${currentCode.slice(0, start)}    ${currentCode.slice(end)}`;
      handleEditorChange(next);
      window.requestAnimationFrame(() => {
        target.selectionStart = start + 4;
        target.selectionEnd = start + 4;
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Sample Input / Output & Constraints Card */}
      {(question.sampleInput || question.constraints) && (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-4 sm:grid-cols-2 text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6f6878]">
              Sample Input
            </span>
            <pre className="mt-1 rounded-lg border border-[#eae6f0] bg-white p-2.5 font-mono text-[11px] text-[#17131f] overflow-x-auto">
              {question.sampleInput ?? '—'}
            </pre>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6f6878]">
              Expected Output
            </span>
            <pre className="mt-1 rounded-lg border border-[#eae6f0] bg-white p-2.5 font-mono text-[11px] text-[#17131f] overflow-x-auto">
              {question.sampleOutput ?? '—'}
            </pre>
          </div>
          {question.constraints && question.constraints.length > 0 && (
            <div className="sm:col-span-2 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6f6878]">
                Constraints &amp; Rules
              </span>
              <ul className="mt-1 flex flex-wrap gap-2 text-[11px] text-[#514a59]">
                {question.constraints.map((c, idx) => (
                  <li
                    key={idx}
                    className="rounded-md border border-[#ded5e9] bg-white px-2 py-0.5 font-medium"
                  >
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Multi-Language Compiler Toolbar */}
      <div className="overflow-hidden rounded-xl border border-[#2a194d] bg-[#130a24]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#1a0f33] px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#c4b5fd]">
              <Code2 className="h-3.5 w-3.5" />
              Compiler:
            </span>
            <select
              aria-label="Select programming language"
              value={activeLanguage}
              onChange={(e) => handleLanguageSwitch(e.target.value as CodingLanguage)}
              className="rounded-lg border border-white/20 bg-[#130a24] px-2.5 py-1 text-xs font-bold text-white focus:outline-none"
            >
              {availableLanguages.map((lang) => (
                <option key={lang} value={lang}>
                  {LANGUAGE_LABELS[lang]}
                </option>
              ))}
            </select>
            <span className="hidden md:inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
              <ShieldAlert className="h-3 w-3" />
              Copy/Paste Blocked
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleEditorChange(getStarter(activeLanguage))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/80 hover:bg-white/10"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Code
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => void handleRun(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-white/20 disabled:opacity-50"
            >
              <Terminal className="h-3 w-3 text-[#c4b5fd]" />
              {running ? 'Running...' : 'Run Code'}
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => void handleRun(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#671eb8] disabled:opacity-50"
            >
              <Play className="h-3 w-3" />
              {running ? 'Executing...' : `Run Test Cases (${testCases.length})`}
            </button>
          </div>
        </div>

        {/* Code Editor with Line Numbers & Clipboard Lock */}
        <div className="flex max-h-[360px] overflow-auto">
          <div
            aria-hidden="true"
            className="select-none border-r border-white/10 bg-[#0d0718] px-3 py-3.5 text-right font-mono text-xs leading-5 text-white/35"
          >
            {Array.from({ length: lineCount }).map((_, idx) => (
              <div key={idx}>{idx + 1}</div>
            ))}
          </div>
          <textarea
            aria-label="Multi-language code editor"
            rows={lineCount}
            value={currentCode}
            onChange={(e) => handleEditorChange(e.target.value)}
            onKeyDown={handleTabIndent}
            onCopy={(e) => blockClipboard(e, 'Copy')}
            onPaste={(e) => blockClipboard(e, 'Paste')}
            onCut={(e) => blockClipboard(e, 'Cut')}
            onContextMenu={(e) => blockClipboard(e, 'Right-click menu')}
            spellCheck={false}
            wrap="off"
            className="w-full resize-y overflow-x-auto whitespace-pre bg-transparent p-3.5 font-mono text-xs leading-5 text-[#e9d5ff] select-text focus:outline-none"
          />
        </div>

        {/* Test Cases, Stdin & Output Console */}
        <div className="border-t border-white/10 bg-[#0d0718] p-3 text-xs text-white">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['cases', `Test Cases (${testCases.length})`],
                  ['stdin', 'Custom Input'],
                  ['output', 'Console Output'],
                ] as const
              ).map(([tabKey, tabLabel]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setConsoleTab(tabKey)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors',
                    consoleTab === tabKey
                      ? 'bg-[#7c3aed] text-white'
                      : 'text-white/65 hover:bg-white/10'
                  )}
                >
                  {tabLabel}
                </button>
              ))}
            </div>

            {lastReport && (
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                  lastReport.passedCount === lastReport.totalCount
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                    : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                )}
              >
                {lastReport.passedCount === lastReport.totalCount ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                {lastReport.passedCount}/{lastReport.totalCount} Test Cases Passed
              </span>
            )}
          </div>

          {consoleTab === 'cases' && (
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {testCases.map((tc) => {
                const res = lastReport?.results.find((r) => r.testCaseId === tc.id);
                return (
                  <div
                    key={tc.id}
                    className={cn(
                      'rounded-lg border p-2.5 space-y-1',
                      res
                        ? res.passed
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : 'border-rose-500/40 bg-rose-500/10'
                        : 'border-white/10 bg-white/[0.03]'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[11px] text-white">
                        {tc.name}
                      </span>
                      {res ? (
                        <span
                          className={cn(
                            'text-[10px] font-bold',
                            res.passed ? 'text-emerald-300' : 'text-rose-300'
                          )}
                        >
                          {res.passed ? `PASSED (${res.runtimeMs}ms)` : 'FAILED'}
                        </span>
                      ) : (
                        <span className="text-[10px] text-white/50">
                          {tc.isHidden ? 'Hidden Evaluation Case' : 'Sample Case'}
                        </span>
                      )}
                    </div>
                    {!tc.isHidden && (
                      <div className="font-mono text-[10px] text-white/75 space-y-0.5">
                        <p>Input: {tc.input.replace(/\n/g, ' | ')}</p>
                        <p>Expected: {tc.expectedOutput}</p>
                        {res && <p>Output: {res.actualOutput}</p>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {consoleTab === 'stdin' && (
            <div className="mt-2.5 space-y-2">
              <textarea
                rows={3}
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onPaste={(e) => blockClipboard(e, 'Paste')}
                placeholder="Enter custom stdin values..."
                className="w-full rounded-lg border border-white/15 bg-[#130a24] p-2.5 font-mono text-xs text-white focus:outline-none"
              />
            </div>
          )}

          {consoleTab === 'output' && (
            <pre className="mt-2.5 max-h-40 overflow-auto rounded-lg border border-white/10 bg-[#130a24] p-3 font-mono text-[11px] text-white/85 whitespace-pre-wrap">
              {lastReport
                ? `${lastReport.diagnostic}\n\n${lastReport.stdout}`
                : 'Click "Run Code" or "Run Test Cases" to view compiler output.'}
            </pre>
          )}
          <p className="mt-2 text-[10px] text-white/45">
            Live KORLANCE Backend Compiler (Native Python 3 server execution + sandboxed Java / C / C++ evaluation against hidden server test cases).
          </p>
        </div>
      </div>
    </div>
  );
};
