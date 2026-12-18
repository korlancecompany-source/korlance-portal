import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Keyboard,
  Lock,
  Maximize2,
  RotateCcw,
  Send,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { MultiLanguageCompiler } from '@/components/assessment/MultiLanguageCompiler';
import { BrandMark } from '@/components/shared/BrandMark';
import { EmptyState } from '@/components/shared/EmptyState';
import { Modal } from '@/components/shared/Modal';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { calculateBehaviourScore } from '@/data/mock/courseCatalog';
import { AssessmentQuestion, AssessmentResult, CodingLanguage, RetestRequest } from '@/types/portal';
import { cn } from '@/utils/cn';
import { formatCountdown, formatDateTime } from '@/utils/format';

/** Deterministic Fisher-Yates shuffle keyed by attempt/candidate seed for randomized questions/options. */
function seededShuffle<T>(items: T[], seed: string): T[] {
  const arr = [...items];
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const j = (hash >>> 0) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const StudentAssessmentAttemptPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    state,
    startOrResumeAttempt,
    updateAttemptState,
    submitTestAttempt,
    requestRetest,
    recordBrowserActivityEvent,
  } = usePortal();

  const assessment = state.assessments.find((a) => a.id === id);
  const student =
    state.students.find((s) => s.id === state.activeDemoStudentId) ?? state.students[0];
  const candidate = state.candidates.find((c) => c.studentId === student?.id);

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<AssessmentResult | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [fullscreenPromptActive, setFullscreenPromptActive] = useState(true);
  const [warningModal, setWarningModal] = useState<{
    count: number;
    reason: string;
    behaviourScore: number;
  } | null>(null);
  const [clipboardBlockedMsg, setClipboardBlockedMsg] = useState('');
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [retestOpen, setRetestOpen] = useState(false);
  const [retestReason, setRetestReason] =
    useState<RetestRequest['reasonCategory']>('Network Issue');
  const [retestNote, setRetestNote] = useState('');
  const [retestSent, setRetestSent] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [camStream, setCamStream] = useState<MediaStream | null>(null);
  const [cameraCoverageStatus, setCameraCoverageStatus] = useState<
    'checking' | 'visible' | 'covered' | 'disconnected'
  >('checking');
  const [cameraCoverageDetail, setCameraCoverageDetail] = useState(
    'Initializing local camera feed...'
  );
  const [cameraRequiredGate, setCameraRequiredGate] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [timerNotice, setTimerNotice] = useState('');
  const [displayRemainingSeconds, setDisplayRemainingSeconds] = useState<number | null>(null);
  const [startBlockedReason, setStartBlockedReason] = useState<string | null>(null);

  const questions = useMemo(() => {
    if (!assessment) return [];
    const mapped = assessment.questionIds
      .map((qId) => state.questions.find((q) => q.id === qId))
      .filter((q): q is AssessmentQuestion => Boolean(q));
    if (assessment.randomizeQuestions) {
      const qna = mapped.filter((q) => q.type !== 'CODING');
      const coding = mapped.filter((q) => q.type === 'CODING');
      return [
        ...seededShuffle(qna, attemptId ?? candidate?.id ?? assessment.id),
        ...coding,
      ];
    }
    return mapped;
  }, [assessment, attemptId, candidate?.id, state.questions]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const camWasEverActiveRef = useRef(false);
  const darkStreakRef = useRef(0);
  const lastCamWarningMsRef = useRef(0);
  const hasAutoSubmittedRef = useRef(false);
  const enteredFullscreenOnceRef = useRef(Boolean(document.fullscreenElement));
  const nativeFullscreenActiveRef = useRef(Boolean(document.fullscreenElement));
  const lastViolationMsRef = useRef(0);
  const endMsRef = useRef<number | null>(null);
  const updateAttemptRef = useRef(updateAttemptState);
  updateAttemptRef.current = updateAttemptState;
  const submitAttemptRef = useRef(submitTestAttempt);
  submitAttemptRef.current = submitTestAttempt;

  const startingRef = useRef(false);

  // Initialize or resume attempt once
  useEffect(() => {
    if (!assessment || !candidate || !student || attemptId || startingRef.current) return;
    startingRef.current = true;
    void startOrResumeAttempt(assessment.id, candidate.id, student.id).then((att) => {
      if (att) {
        setAttemptId(att.id);
        setDisplayRemainingSeconds(att.remainingSeconds);
      } else {
        setStartBlockedReason(
          'This assessment has already been submitted, closed, or expired. Return to your Student Portal to check status or request a retest.'
        );
      }
      startingRef.current = false;
    });
    if (!assessment.requireFullscreen || document.fullscreenElement) {
      setFullscreenPromptActive(false);
      if (document.fullscreenElement) {
        enteredFullscreenOnceRef.current = true;
        nativeFullscreenActiveRef.current = true;
      }
    }
  }, [assessment, attemptId, candidate, startOrResumeAttempt, student]);

  const attempt = state.attempts.find((a) => a.id === attemptId);
  const attemptRef = useRef(attempt);
  attemptRef.current = attempt;

  // Track online/offline state cleanly for mobile/laptop network resilience
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const triggerIntegrityWarning = useCallback(
    (reasonLabel: string, eventType: string, releaseFullscreenFlag = true) => {
      const currentAtt = attemptRef.current;
      if (
        !assessment ||
        !candidate ||
        !student ||
        !currentAtt ||
        currentAtt.status !== 'In Progress' ||
        hasAutoSubmittedRef.current
      ) {
        return;
      }
      const nowMs = Date.now();
      if (nowMs - lastViolationMsRef.current < 1500) return;
      lastViolationMsRef.current = nowMs;

      const nextWarnings = (currentAtt.warningCount ?? 0) + 1;
      const nextBehaviour = calculateBehaviourScore(nextWarnings);

      updateAttemptRef.current(currentAtt.id, {
        warningCount: nextWarnings,
        behaviourScore: nextBehaviour,
        ...(releaseFullscreenFlag ? { fullscreenActive: false } : {}),
      });

      recordBrowserActivityEvent({
        candidateId: candidate.id,
        studentId: student.id,
        assessmentId: assessment.id,
        type: eventType,
        title: `Warning ${nextWarnings}: ${reasonLabel}`,
        description: `${student.fullName} triggered Warning #${nextWarnings} (${reasonLabel}). Behaviour score adjusted to ${nextBehaviour}/10.`,
        category: nextWarnings >= 3 ? 'Requires Human Review' : 'Warning',
      });

      if (nextWarnings > 3) {
        hasAutoSubmittedRef.current = true;
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        setCamStream(null);
        setCamActive(false);
        void submitAttemptRef.current(currentAtt.id, true, 'fullscreen_violations').then((res) => {
          if (res) setSubmittedResult(res);
        });
      } else {
        setWarningModal({
          count: nextWarnings,
          reason: reasonLabel,
          behaviourScore: nextBehaviour,
        });
      }
    },
    [assessment, candidate, recordBrowserActivityEvent, student]
  );

  // Local camera preview + automatic retry & live track disconnect handling
  const startLocalPreview = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraCoverageStatus('disconnected');
      setCameraCoverageDetail('Camera API unavailable in this browser.');
      return;
    }
    const acquireStream = async () => {
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        });
      } catch {
        return await navigator.mediaDevices.getUserMedia({ video: true });
      }
    };

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      let stream: MediaStream;
      try {
        stream = await acquireStream();
      } catch {
        // Retry once after 300ms in case previous Instructions screen webcam lock just released
        await new Promise<void>((r) => window.setTimeout(r, 300));
        stream = await acquireStream();
      }

      streamRef.current = stream;
      camWasEverActiveRef.current = true;
      darkStreakRef.current = 0;
      setCamStream(stream);
      setCamActive(true);
      setCameraRequiredGate(false);
      setCameraCoverageStatus('checking');
      setCameraCoverageDetail('Verifying camera framing & visibility...');

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {});
      }

      const vTrack = stream.getVideoTracks()[0];
      if (vTrack) {
        vTrack.onended = () => {
          if (hasAutoSubmittedRef.current) return;
          streamRef.current = null;
          setCamStream(null);
          setCamActive(false);
          setCameraCoverageStatus('disconnected');
          setCameraCoverageDetail('Camera stream stopped during exam. Re-enable camera immediately.');
          setCameraRequiredGate(true);
          triggerIntegrityWarning(
            'Camera disconnected or revoked during examination',
            'CAMERA_DISCONNECTED',
            false
          );
        };
      }

      if (attemptId) updateAttemptRef.current(attemptId, { cameraPermission: 'granted' });
    } catch (err) {
      setCamStream(null);
      setCamActive(false);
      setCameraCoverageStatus('disconnected');
      const errName = (err as { name?: string })?.name;
      setCameraCoverageDetail(
        errName === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera in browser site settings.'
          : 'Camera busy or unavailable.'
      );
      if (camWasEverActiveRef.current || errName === 'NotAllowedError') {
        setCameraRequiredGate(true);
      }
      if (attemptId) updateAttemptRef.current(attemptId, { cameraPermission: 'denied' });
    }
  }, [attemptId, triggerIntegrityWarning]);

  // Bind MediaStream to <video> whenever video node mounts or changes
  useEffect(() => {
    const el = videoRef.current;
    if (el && camStream) {
      if (el.srcObject !== camStream) {
        el.srcObject = camStream;
      }
      void el.play().catch(() => {});
    }
  }, [camStream, camActive, attempt?.id, fullscreenPromptActive, warningModal, submittedResult]);

  // Auto-start camera preview on exam entry when required
  useEffect(() => {
    if (
      !assessment?.requireCamera ||
      !attempt ||
      attempt.status !== 'In Progress' ||
      submittedResult ||
      camActive
    ) {
      return;
    }
    let cancelled = false;
    const maybeResume = async () => {
      if (attempt.cameraPermission === 'granted') {
        if (!cancelled) await startLocalPreview();
        return;
      }
      try {
        const perm = await navigator.permissions?.query({ name: 'camera' as PermissionName });
        if (!cancelled && (perm?.state === 'granted' || camWasEverActiveRef.current)) {
          await startLocalPreview();
        }
      } catch {
        // Ignore Permissions API unsupported browsers
      }
    };
    const timer = window.setTimeout(() => {
      void maybeResume();
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [assessment?.requireCamera, attempt, camActive, startLocalPreview, submittedResult]);

  // Continuous Local Camera Coverage & Lens-Obstruction Monitor (zero upload, zero AI face scan)
  useEffect(() => {
    if (
      !assessment?.requireCamera ||
      !attempt ||
      attempt.status !== 'In Progress' ||
      submittedResult ||
      !camActive ||
      !camStream
    ) {
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 48;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const checkFrameCoverage = () => {
      const video = videoRef.current;
      const track = camStream.getVideoTracks()[0];
      if (!track || track.readyState !== 'live') {
        setCameraCoverageStatus('disconnected');
        setCameraCoverageDetail('Camera signal lost — click Re-enable Camera.');
        setCameraRequiredGate(true);
        return;
      }
      if (!video || !ctx || video.readyState < 2 || video.videoWidth === 0) return;

      ctx.drawImage(video, 0, 0, 64, 48);
      const pixels = ctx.getImageData(0, 0, 64, 48).data;
      let sum = 0;
      let sumSq = 0;
      const count = 64 * 48;
      for (let i = 0; i < pixels.length; i += 4) {
        const luma = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
        sum += luma;
        sumSq += luma * luma;
      }
      const mean = sum / count;
      const variance = Math.max(0, sumSq / count - mean * mean);
      const stdDev = Math.sqrt(variance);

      // Detect covered camera lens / pitch-dark frame / flat obstructed feed
      if (mean < 14 || stdDev < 5) {
        darkStreakRef.current += 1;
        setCameraCoverageStatus('covered');
        setCameraCoverageDetail(
          'Camera lens looks covered or too dark — uncover lens and stay visible inside frame!'
        );
        const nowMs = Date.now();
        if (darkStreakRef.current >= 2 && nowMs - lastCamWarningMsRef.current > 15000) {
          lastCamWarningMsRef.current = nowMs;
          triggerIntegrityWarning(
            'Camera lens covered or too dark — uncover camera and stay inside frame',
            'CAMERA_COVERAGE_LOST',
            false
          );
        }
      } else {
        darkStreakRef.current = 0;
        setCameraCoverageStatus('visible');
        setCameraCoverageDetail('Student clearly inside camera frame · Live check OK');
      }
    };

    const initialCheck = window.setTimeout(checkFrameCoverage, 900);
    const interval = window.setInterval(checkFrameCoverage, 2500);
    return () => {
      window.clearTimeout(initialCheck);
      window.clearInterval(interval);
    };
  }, [assessment?.requireCamera, attempt, camActive, camStream, submittedResult, triggerIntegrityWarning]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Warn before accidental browser tab close while assessment is active
  useEffect(() => {
    if (!attempt || attempt.status !== 'In Progress' || submittedResult) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [attempt, submittedResult]);

  // Timestamp-anchored countdown timer with persistence and auto-submit at 00:00
  useEffect(() => {
    if (!attempt || !assessment || attempt.status !== 'In Progress' || submittedResult) {
      endMsRef.current = null;
      return;
    }

    const startedMs = attempt.startedAt ? Date.parse(attempt.startedAt) : NaN;
    const fullWindowMs = assessment.durationMinutes * 60_000;
    const withinActiveWindow =
      Number.isFinite(startedMs) &&
      Date.now() - startedMs >= 0 &&
      Date.now() - startedMs < fullWindowMs;

    endMsRef.current = withinActiveWindow
      ? Math.min(startedMs + fullWindowMs, Date.now() + attempt.remainingSeconds * 1000 + 2000)
      : Date.now() + attempt.remainingSeconds * 1000;
    setDisplayRemainingSeconds(Math.max(0, Math.ceil((endMsRef.current - Date.now()) / 1000)));

    const tick = () => {
      if (endMsRef.current === null) return;
      const next = Math.max(0, Math.ceil((endMsRef.current - Date.now()) / 1000));
      setDisplayRemainingSeconds(next);
      if (next === 300) {
        setTimerNotice('5 minutes remaining in this assessment.');
      } else if (next === 60) {
        setTimerNotice('1 minute remaining in this assessment.');
      }

      if (next <= 0) {
        window.clearInterval(timer);
        if (!hasAutoSubmittedRef.current) {
          hasAutoSubmittedRef.current = true;
          void submitAttemptRef.current(attempt.id, true, 'timer_expired').then((res) => {
            if (res) setSubmittedResult(res);
          });
        }
      }
    };

    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [attempt?.id, attempt?.status, assessment?.durationMinutes, submittedResult]);

  // Strict Full-Screen & Tab Visibility Warning System (> 3 exits => auto-submit with 0 behaviour mark)
  useEffect(() => {
    if (
      !assessment ||
      !candidate ||
      !student ||
      !attempt ||
      attempt.status !== 'In Progress' ||
      submittedResult
    ) {
      return;
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && enteredFullscreenOnceRef.current) {
        triggerIntegrityWarning('Browser tab switched or minimized', 'TAB_VISIBILITY_CHANGED');
      }
    };

    const onFullscreen = () => {
      const active = Boolean(document.fullscreenElement);
      const wasNativeFullscreen = nativeFullscreenActiveRef.current;
      nativeFullscreenActiveRef.current = active;
      setIsFullscreen(active);
      if (active) {
        enteredFullscreenOnceRef.current = true;
        setFullscreenPromptActive(false);
        setWarningModal(null);
        updateAttemptRef.current(attempt.id, { fullscreenActive: true });
        recordBrowserActivityEvent({
          candidateId: candidate.id,
          studentId: student.id,
          assessmentId: assessment.id,
          type: 'FULLSCREEN_ENTERED',
          title: 'Full-screen mode entered',
          description: 'Examination viewport locked in full-screen mode.',
          category: 'Informational',
        });
      } else if (wasNativeFullscreen && enteredFullscreenOnceRef.current) {
        triggerIntegrityWarning('Exited Full-Screen mode', 'FULLSCREEN_EXITED');
      }
    };

    // Global keyboard shortcut blocker for Ctrl+C / Ctrl+V / Ctrl+X / F12
    const onGlobalKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if ((mod && ['c', 'v', 'x', 'u', 'p'].includes(key)) || e.key === 'F12') {
        e.preventDefault();
        setClipboardBlockedMsg('Copy, Paste, Cut & Developer shortcuts are blocked during this test.');
        window.setTimeout(() => setClipboardBlockedMsg(''), 3000);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFullscreen);
    window.addEventListener('keydown', onGlobalKey);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('keydown', onGlobalKey);
    };
  }, [assessment, attempt, candidate, recordBrowserActivityEvent, student, submittedResult, triggerIntegrityWarning]);

  const enterLockedFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenEnabled && !document.fullscreenElement) {
        await Promise.race([
          document.documentElement.requestFullscreen().then(() => {
            nativeFullscreenActiveRef.current = Boolean(document.fullscreenElement);
          }),
          new Promise<void>((resolve) => window.setTimeout(resolve, 350)),
        ]);
      }
    } catch {
      // Mobile / embedded webviews may restrict native fullscreen; continue with immersive focus lock
    }
    nativeFullscreenActiveRef.current = Boolean(document.fullscreenElement);
    enteredFullscreenOnceRef.current = true;
    setIsFullscreen(true);
    setFullscreenPromptActive(false);
    setWarningModal(null);
    if (attemptRef.current) {
      updateAttemptRef.current(attemptRef.current.id, { fullscreenActive: true });
    }
  }, []);

  const currentIdxSafe = attempt
    ? Math.min(attempt.currentQuestionIndex, Math.max(0, questions.length - 1))
    : 0;
  const currentQuestionSafe = questions[currentIdxSafe];
  const isMarkedSafe =
    attempt && currentQuestionSafe
      ? attempt.markedForReview.includes(currentQuestionSafe.id)
      : false;

  // Keyboard shortcuts for fast assessment navigation (ArrowLeft / ArrowRight / M)
  useEffect(() => {
    if (!attempt || !assessment || !currentQuestionSafe || attempt.status !== 'In Progress') {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'textarea' || tag === 'input') return;
      if (e.key === 'ArrowLeft' && currentIdxSafe > 0 && assessment.allowQuestionNavigation) {
        updateAttemptState(attempt.id, { currentQuestionIndex: currentIdxSafe - 1 });
      } else if (e.key === 'ArrowRight' && currentIdxSafe < questions.length - 1) {
        updateAttemptState(attempt.id, { currentQuestionIndex: currentIdxSafe + 1 });
      } else if (e.key.toLowerCase() === 'm') {
        const next = isMarkedSafe
          ? attempt.markedForReview.filter((idItem) => idItem !== currentQuestionSafe.id)
          : [...attempt.markedForReview, currentQuestionSafe.id];
        updateAttemptState(attempt.id, { markedForReview: next });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    assessment,
    attempt,
    currentIdxSafe,
    currentQuestionSafe,
    isMarkedSafe,
    questions.length,
    updateAttemptState,
  ]);

  if (!assessment || !candidate || !student) {
    return (
      <EmptyState
        title="Assessment session unavailable"
        description="Please return to the Student Portal Assessments page."
        action={
          <button
            type="button"
            onClick={() => navigate('/student/assessments')}
            className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white"
          >
            Go to Assessments
          </button>
        }
      />
    );
  }

  // Post-Submission Confirmation View (Marks kept strictly confidential; allows Accidental Exit Retest Request)
  if (submittedResult) {
    const existingRetest = state.retestRequests.find(
      (r) => r.attemptId === submittedResult.attemptId
    );
    const submitRetestForm = async (e: React.FormEvent) => {
      e.preventDefault();
      await requestRetest({
        attemptId: submittedResult.attemptId,
        reasonCategory: retestReason,
        studentNote: retestNote,
      });
      setRetestSent(true);
      setRetestOpen(false);
    };

    return (
      <div className="min-h-screen bg-[#faf9fc] flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-2xl rounded-2xl border border-[#eae6f0] bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <BrandMark showTagline />
            <StatusBadge
              label={
                submittedResult.terminationReason === 'fullscreen_violations'
                  ? 'Auto-Submitted (>3 Violations) · Under HR Review'
                  : 'Submitted · Safe to Leave Page'
              }
              tone={
                submittedResult.terminationReason === 'fullscreen_violations' ? 'warning' : 'success'
              }
            />
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 mt-0.5" />
            <div>
              <h1 className="text-lg font-extrabold text-emerald-950">
                Thank you! Assessment Recorded
              </h1>
              <p className="mt-1 text-xs text-emerald-800 leading-relaxed">
                Your responses for <strong>{assessment.title}</strong> have been saved and sent
                to the KORLANCE HR team for review (In-Time:{' '}
                {submittedResult.joinedAt ? formatDateTime(submittedResult.joinedAt) : 'Recorded'}).
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-5 space-y-2.5 text-xs text-[#514a59]">
            <p className="font-bold text-[#17131f]">What happens next?</p>
            <ul className="list-disc pl-4 space-y-1.5">
              <li>
                Assessment marks (QnA, Coding &amp; Behaviour) are reviewed strictly internally by
                HR and are never shown on the Student Portal.
              </li>
              <li>
                If you are shortlisted for Round 2, HR will unlock your Round 2 stage and email your
                direct video interview link.
              </li>
              <li>
                You can now safely close this browser tab or return to your Student Portal.
              </li>
            </ul>
          </div>

          {/* Accidental Exit / Network Drop Retest Request */}
          {retestSent || existingRetest ? (
            <div className="rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-4 text-xs text-[#671eb8] space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <RotateCcw className="h-4 w-4" />
                Retest Request Sent to HR ({existingRetest?.status ?? 'Pending HR Review'})
              </p>
              <p className="text-[#514a59]">
                Your test in-time, questions attended count, and request note are visible to HR.
                Once HR approves your retest, you will receive a Retest Approval Email &amp; fresh test link.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-amber-950">
                    Accidental Exit, Power Loss, or Network Issue?
                  </p>
                  <p className="text-amber-900">
                    Submit a retest request so HR can inspect your attendance and send a Retest Mail.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRetestOpen((v) => !v)}
                  className="rounded-lg border border-amber-400 bg-white px-3.5 py-1.5 font-bold text-amber-900 hover:bg-amber-100"
                >
                  {retestOpen ? 'Close Form' : 'Request Retest'}
                </button>
              </div>
              {retestOpen && (
                <form onSubmit={submitRetestForm} className="space-y-2.5 pt-2 border-t border-amber-200">
                  <select
                    aria-label="Retest reason category"
                    value={retestReason}
                    onChange={(e) =>
                      setRetestReason(e.target.value as RetestRequest['reasonCategory'])
                    }
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 font-semibold text-[#17131f]"
                  >
                    <option value="Network Issue">Network Issue / Disconnected</option>
                    <option value="Accidental Exit">Accidental Exit / Full-Screen Escape</option>
                    <option value="Camera / Hardware Drop">Camera / Device Drop</option>
                    <option value="Other">Other Technical Interruption</option>
                  </select>
                  <textarea
                    rows={2}
                    required
                    value={retestNote}
                    onChange={(e) => setRetestNote(e.target.value)}
                    placeholder="Briefly explain what happened so HR can approve your retest..."
                    className="w-full rounded-lg border border-amber-300 bg-white p-2.5 text-[#17131f]"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-900 px-4 py-2 font-bold text-white hover:bg-amber-950"
                  >
                    Send Retest Request to HR
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs font-semibold text-[#6f6878]">
              Application ID: <strong className="font-mono text-[#671eb8]">{candidate.applicationId}</strong>
            </span>
            <button
              type="button"
              onClick={() => navigate('/student/dashboard')}
              className="rounded-lg bg-[#7c3aed] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              Return to Student Portal
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (startBlockedReason) {
    return (
      <EmptyState
        title="Assessment Session Locked or Already Submitted"
        description={startBlockedReason}
        action={
          <button
            type="button"
            onClick={() => navigate('/student/assessments')}
            className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white"
          >
            Return to Student Portal
          </button>
        }
      />
    );
  }

  if (!attempt || questions.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[#6f6878]">
        Loading assessment workspace...
      </div>
    );
  }

  const currentIdx = Math.min(attempt.currentQuestionIndex, questions.length - 1);
  const currentQuestion = questions[currentIdx];
  const currentAnswer = attempt.answers[currentQuestion.id];
  const isMarked = attempt.markedForReview.includes(currentQuestion.id);

  const answeredCount = questions.filter((q) => {
    const a = attempt.answers[q.id];
    if (Array.isArray(a)) return a.length > 0;
    return typeof a === 'string' && a.trim().length > 0;
  }).length;
  const unansweredCount = questions.length - answeredCount;

  const setQuestionAnswer = (val: string | string[]) => {
    updateAttemptState(attempt.id, {
      answers: {
        ...attempt.answers,
        [currentQuestion.id]: val,
      },
    });
  };

  const toggleMsqOption = (option: string) => {
    const existing = Array.isArray(currentAnswer) ? currentAnswer : [];
    const next = existing.includes(option)
      ? existing.filter((item) => item !== option)
      : [...existing, option];
    setQuestionAnswer(next);
  };

  const toggleMarkForReview = () => {
    const next = isMarked
      ? attempt.markedForReview.filter((idItem) => idItem !== currentQuestion.id)
      : [...attempt.markedForReview, currentQuestion.id];
    updateAttemptState(attempt.id, { markedForReview: next });
  };

  const handleFinalSubmit = async () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    const res = await submitTestAttempt(attempt.id, false, 'submitted');
    setConfirmSubmitOpen(false);
    if (res) setSubmittedResult(res);
  };

  const handleBlockedClipboard = (actionLabel: string) => {
    setClipboardBlockedMsg(`${actionLabel} is disabled throughout this KORLANCE examination.`);
    if (attempt) {
      updateAttemptState(attempt.id, {
        copyPasteAttempts: (attempt.copyPasteAttempts ?? 0) + 1,
      });
    }
    recordBrowserActivityEvent({
      candidateId: candidate.id,
      studentId: student.id,
      assessmentId: assessment.id,
      type: 'CLIPBOARD_BLOCKED',
      title: `${actionLabel} blocked by exam policy`,
      description: `Student attempted ${actionLabel} inside examination viewport; action blocked cleanly.`,
      category: 'Warning',
    });
    window.setTimeout(() => setClipboardBlockedMsg(''), 3000);
  };

  const currentWarnings = attempt.warningCount ?? 0;

  return (
    <div
      onCopy={(e) => {
        e.preventDefault();
        handleBlockedClipboard('Copy');
      }}
      onPaste={(e) => {
        e.preventDefault();
        handleBlockedClipboard('Paste');
      }}
      onCut={(e) => {
        e.preventDefault();
        handleBlockedClipboard('Cut');
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        handleBlockedClipboard('Right-Click');
      }}
      onDragStart={(e) => e.preventDefault()}
      className="min-h-screen bg-[#faf9fc] flex flex-col select-none"
    >
      {/* Blocking Camera Lost/Denied Gate During Exam */}
      {assessment.requireCamera && cameraRequiredGate && !fullscreenPromptActive && !warningModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0718]/95 p-6 text-center backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-400/40 bg-[#130a24] p-7 text-white shadow-2xl space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-rose-400/50 bg-rose-500/20 text-rose-300">
              <CameraOff className="h-7 w-7" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-extrabold">Camera Coverage Required to Continue</h2>
              <p className="text-xs text-white/80 leading-relaxed">
                Your camera stream stopped or permission was revoked. Keep your camera active and
                uncovered throughout this KORLANCE examination.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startLocalPreview()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7c3aed] px-5 py-3 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              <Camera className="h-4 w-4" />
              Re-enable Camera &amp; Resume Exam
            </button>
          </div>
        </div>
      )}

      {/* Blocking Full-Screen Entrance or Violation Warning Gate */}
      {(fullscreenPromptActive || warningModal) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0718]/95 p-6 text-center backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#130a24] p-7 text-white shadow-2xl space-y-5">
            <div
              className={cn(
                'mx-auto flex h-14 w-14 items-center justify-center rounded-full border',
                warningModal
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                  : 'border-[#c4b5fd]/40 bg-[#7c3aed]/25 text-[#c4b5fd]'
              )}
            >
              {warningModal ? <AlertTriangle className="h-7 w-7" /> : <Lock className="h-7 w-7" />}
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-extrabold">
                {warningModal
                  ? `Warning ${warningModal.count} of 3 · Full-Screen Lock Triggered`
                  : 'Locked Full-Screen Exam Mode Required'}
              </h2>
              <p className="text-xs text-white/80 leading-relaxed">
                {warningModal
                  ? `${warningModal.reason}. You are not allowed to exit full-screen or switch tabs during the test. Exceeding 3 warnings will auto-submit your test immediately with 0/10 Behaviour marks.`
                  : 'This KORLANCE examination must stay locked in full-screen mode until final submission. Exiting full-screen more than 3 times auto-submits the assessment.'}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs flex items-center justify-between">
              <span className="text-white/70">Warnings Used:</span>
              <strong className={warningModal ? 'text-amber-300' : 'text-white'}>
                {warningModal ? warningModal.count : currentWarnings} / 3 Allowed
              </strong>
            </div>
            <button
              type="button"
              onClick={enterLockedFullscreen}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7c3aed] px-5 py-3 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              <Maximize2 className="h-4 w-4" />
              {warningModal ? 'Re-enter Full-Screen & Resume Exam' : 'Enter Full-Screen & View Questions'}
            </button>
          </div>
        </div>
      )}

      {/* Top Distraction-Free Exam Header */}
      <header className="sticky top-0 z-30 border-b border-[#eae6f0] bg-[#130a24] text-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark compact dark />
            <div className="min-w-0">
              <h1 className="text-sm font-bold truncate">{assessment.title}</h1>
              <p className="text-[11px] text-[#c4b5fd] truncate">
                {student.fullName} · {candidate.applicationId} · Full-Screen &amp; Clipboard Lock Active
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {assessment.requireCamera && (
              <span
                className={cn(
                  'hidden md:inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold',
                  !camActive || cameraCoverageStatus === 'disconnected'
                    ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                    : cameraCoverageStatus === 'covered'
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                )}
              >
                <Camera className="h-3.5 w-3.5" />
                {!camActive || cameraCoverageStatus === 'disconnected'
                  ? 'Camera Off'
                  : cameraCoverageStatus === 'covered'
                  ? 'Camera Covered!'
                  : 'In Camera Frame'}
              </span>
            )}

            <span
              className={cn(
                'hidden sm:inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold',
                currentWarnings === 0
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-amber-400/50 bg-amber-500/20 text-amber-200'
              )}
            >
              Warnings: {currentWarnings}/3
            </span>

            <span
              className={cn(
                'hidden md:inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold',
                isOnline
                  ? 'border-white/15 bg-white/10 text-white/85'
                  : 'border-rose-400/50 bg-rose-500/25 text-rose-200'
              )}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5 text-emerald-300" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline ? 'Online' : 'Offline'}
            </span>

            <button
              type="button"
              onClick={() => setShortcutsOpen((v) => !v)}
              title="Keyboard Shortcuts"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/20"
            >
              <Keyboard className="h-3.5 w-3.5 text-[#c4b5fd]" />
              Shortcuts
            </button>

            <div
              className={cn(
                'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-sm font-bold',
                (displayRemainingSeconds ?? attempt.remainingSeconds) <= 300
                  ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                  : 'border-white/15 bg-white/10 text-white'
              )}
              aria-live="polite"
            >
              <Clock className="h-4 w-4 text-[#c4b5fd]" />
              {formatCountdown(displayRemainingSeconds ?? attempt.remainingSeconds)}
            </div>

            {!isFullscreen ? (
              <button
                type="button"
                onClick={enterLockedFullscreen}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-500/30"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Lock Full-Screen
              </button>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200">
                <Lock className="h-3.5 w-3.5" />
                Full-Screen Locked
              </span>
            )}

            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              <Send className="h-3.5 w-3.5" />
              Submit Test
            </button>
          </div>
        </div>
      </header>

      {/* Screen-reader timer milestone announcement */}
      <p className="sr-only" role="status" aria-live="polite">
        {timerNotice}
      </p>

      {/* Live Network / Copy-Paste Alert Strip */}
      {(clipboardBlockedMsg || !isOnline) && (
        <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 sm:px-6 text-xs text-rose-900">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span className="font-bold flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
              {!isOnline
                ? 'Network disconnected — answers remain saved in your browser. Use Request Retest on exit if connection does not recover.'
                : clipboardBlockedMsg}
            </span>
          </div>
        </div>
      )}

      {/* Main 3-Panel Examination Layout */}
      <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-12">
        {/* Left Panel: Question Navigator */}
        <aside className="lg:col-span-3 space-y-4 order-2 lg:order-1">
          <div className="rounded-xl border border-[#eae6f0] bg-white p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#6f6878]">
                Question Navigator
              </h2>
              <span className="text-xs font-bold text-[#17131f]">
                {answeredCount}/{questions.length}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const ans = attempt.answers[q.id];
                const isAns = Array.isArray(ans)
                  ? ans.length > 0
                  : typeof ans === 'string' && ans.trim().length > 0;
                const marked = attempt.markedForReview.includes(q.id);
                const active = idx === currentIdx;

                return (
                  <button
                    key={q.id}
                    type="button"
                    disabled={!assessment.allowQuestionNavigation && idx !== currentIdx}
                    onClick={() => updateAttemptState(attempt.id, { currentQuestionIndex: idx })}
                    aria-label={`Question ${idx + 1}`}
                    className={cn(
                      'relative h-9 rounded-lg border text-xs font-bold transition-colors',
                      active && 'ring-2 ring-[#7c3aed] ring-offset-1',
                      marked
                        ? 'border-amber-400 bg-amber-50 text-amber-900'
                        : isAns
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-[#ded5e9] bg-white text-[#514a59] hover:bg-[#faf7ff]'
                    )}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 border-t border-[#eae6f0] pt-3 text-[11px] text-[#514a59]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-100 border border-emerald-400" />
                  Answered
                </span>
                <strong>{answeredCount}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-white border border-[#ded5e9]" />
                  Unanswered
                </span>
                <strong>{unansweredCount}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-100 border border-amber-400" />
                  Marked for Review
                </span>
                <strong>{attempt.markedForReview.length}</strong>
              </div>
            </div>
          </div>
        </aside>

        {/* Center Panel: Active Question */}
        <main className="lg:col-span-6 order-1 lg:order-2">
          <div className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eae6f0] pb-4">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[#faf7ff] border border-[#c4b5fd] px-2.5 py-1 text-xs font-extrabold text-[#671eb8]">
                  Question {currentIdx + 1} of {questions.length}
                </span>
                <StatusBadge label={currentQuestion.type} tone="neutral" />
                <StatusBadge label={`${currentQuestion.marks} Marks`} tone="violet" />
              </div>

              <button
                type="button"
                onClick={toggleMarkForReview}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors',
                  isMarked
                    ? 'border-amber-400 bg-amber-50 text-amber-900'
                    : 'border-[#ded5e9] bg-white text-[#514a59] hover:bg-[#f1edf7]'
                )}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {isMarked ? 'Marked for Review' : 'Mark for Review'}
              </button>
            </div>

            <div>
              <p className="text-base font-bold leading-relaxed text-[#17131f]">
                {currentQuestion.prompt}
              </p>
              <p className="mt-1 text-xs text-[#6f6878]">
                Topic: {currentQuestion.topic} · Difficulty: {currentQuestion.difficulty}
              </p>
            </div>

            {/* Answer Input by Question Type */}
            <div className="space-y-2.5">
              {(currentQuestion.type === 'MCQ' ||
                currentQuestion.type === 'TRUE_FALSE' ||
                currentQuestion.type === 'LOGICAL') &&
                (assessment.randomizeOptions && currentQuestion.options
                  ? seededShuffle(currentQuestion.options, `${attempt.id}:${currentQuestion.id}`)
                  : currentQuestion.options
                )?.map((option) => {
                  const selected = currentAnswer === option;
                  return (
                    <label
                      key={option}
                      className={cn(
                        'flex items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors',
                        selected
                          ? 'border-[#7c3aed] bg-[#faf7ff] font-semibold text-[#17131f]'
                          : 'border-[#eae6f0] bg-white text-[#514a59] hover:bg-[#faf9fc]'
                      )}
                    >
                      <input
                        type="radio"
                        name={`q-${currentQuestion.id}`}
                        checked={selected}
                        onChange={() => setQuestionAnswer(option)}
                        className="mt-1 accent-[#7c3aed]"
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}

              {currentQuestion.type === 'MSQ' &&
                (assessment.randomizeOptions && currentQuestion.options
                  ? seededShuffle(currentQuestion.options, `${attempt.id}:${currentQuestion.id}`)
                  : currentQuestion.options
                )?.map((option) => {
                  const selectedList = Array.isArray(currentAnswer) ? currentAnswer : [];
                  const selected = selectedList.includes(option);
                  return (
                    <label
                      key={option}
                      className={cn(
                        'flex items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors',
                        selected
                          ? 'border-[#7c3aed] bg-[#faf7ff] font-semibold text-[#17131f]'
                          : 'border-[#eae6f0] bg-white text-[#514a59] hover:bg-[#faf9fc]'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleMsqOption(option)}
                        className="mt-1 accent-[#7c3aed]"
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}

              {currentQuestion.type === 'SHORT_ANSWER' && (
                <div>
                  <label className="block text-xs font-bold text-[#514a59] mb-1.5">
                    Your Short Answer
                  </label>
                  <textarea
                    rows={4}
                    value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                    onChange={(e) => setQuestionAnswer(e.target.value)}
                    placeholder="Write a concise, clear technical explanation..."
                    className="w-full rounded-xl border border-[#ded5e9] p-3 text-sm focus:border-[#7c3aed] focus:outline-none"
                  />
                </div>
              )}

              {currentQuestion.type === 'PARAGRAPH' && (
                <div>
                  <label className="block text-xs font-bold text-[#514a59] mb-1.5">
                    Detailed Response
                  </label>
                  <textarea
                    rows={7}
                    value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                    onChange={(e) => setQuestionAnswer(e.target.value)}
                    placeholder="Outline your reasoning, structure, and trade-offs..."
                    className="w-full rounded-xl border border-[#ded5e9] p-3 text-sm focus:border-[#7c3aed] focus:outline-none"
                  />
                </div>
              )}

              {currentQuestion.type === 'CODING' && (
                <MultiLanguageCompiler
                  attemptId={attempt.id}
                  question={currentQuestion}
                  activeLanguage={attempt.codingLanguage ?? 'python'}
                  codeByLanguage={attempt.codingCodeByLanguage ?? {}}
                  onCodeChange={(lang: CodingLanguage, nextCode, codeMap) => {
                    updateAttemptState(attempt.id, {
                      codingLanguage: lang,
                      codingCodeByLanguage: codeMap,
                      answers: {
                        ...attempt.answers,
                        [currentQuestion.id]: `[${lang.toUpperCase()}]\n${nextCode}`,
                      },
                    });
                  }}
                  onTestRunResult={(passedCount, totalCount, lang) => {
                    updateAttemptState(attempt.id, {
                      codingLanguage: lang,
                      codingPassedCases: passedCount,
                      codingTotalCases: totalCount,
                    });
                  }}
                  onBlockedClipboard={handleBlockedClipboard}
                />
              )}
            </div>

            {/* Navigation Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eae6f0] pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0 || !assessment.allowQuestionNavigation}
                  onClick={() =>
                    updateAttemptState(attempt.id, { currentQuestionIndex: currentIdx - 1 })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-4 py-2 text-xs font-bold text-[#514a59] hover:bg-[#f1edf7] disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setQuestionAnswer(currentQuestion.type === 'MSQ' ? [] : '')}
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-[#6f6878] hover:text-[#17131f]"
                >
                  Clear Response
                </button>
              </div>

              {currentIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    updateAttemptState(attempt.id, { currentQuestionIndex: currentIdx + 1 })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-5 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
                >
                  Next Question
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  Review &amp; Submit
                  <Send className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </main>

        {/* Right Panel: Progress & Transparency */}
        <aside className="lg:col-span-3 space-y-4 order-3">
          <div className="rounded-xl border border-[#eae6f0] bg-white p-4 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#6f6878]">
              Session Status
            </h2>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#6f6878]">Progress</span>
                <span className="font-bold text-[#17131f]">
                  {Math.round((answeredCount / questions.length) * 100)}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#f1edf7] overflow-hidden">
                <div
                  className="h-full bg-[#7c3aed] transition-all"
                  style={{ width: `${(answeredCount / questions.length) * 100}%` }}
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[#6f6878]">Full-Screen Lock</span>
                <StatusBadge
                  label={isFullscreen ? 'Locked' : 'Prompting'}
                  tone={isFullscreen ? 'success' : 'warning'}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6f6878]">Warnings Logged</span>
                <StatusBadge
                  label={`${currentWarnings} / 3 (Behaviour Tracked)`}
                  tone={currentWarnings === 0 ? 'success' : 'warning'}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6f6878]">Clipboard Rule</span>
                <StatusBadge label="Copy/Paste Blocked" tone="violet" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6f6878]">Auto-Save</span>
                <StatusBadge label="Synced to Server" tone="info" />
              </div>
            </div>

            {assessment.requireCamera && (
              <div className="border-t border-[#eae6f0] pt-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#17131f] flex items-center gap-1.5">
                    <Camera className="h-3.5 w-3.5 text-[#7c3aed]" />
                    Live Camera Coverage
                  </span>
                  <StatusBadge
                    label={
                      !camActive
                        ? 'Camera Off'
                        : cameraCoverageStatus === 'covered'
                        ? 'Lens Covered!'
                        : cameraCoverageStatus === 'visible'
                        ? 'Frame Clear ✓'
                        : 'Checking...'
                    }
                    tone={
                      !camActive
                        ? 'danger'
                        : cameraCoverageStatus === 'covered'
                        ? 'warning'
                        : 'success'
                    }
                  />
                </div>
                <div
                  className={cn(
                    'relative aspect-video w-full overflow-hidden rounded-lg bg-[#130a24] border-2',
                    !camActive || cameraCoverageStatus === 'disconnected'
                      ? 'border-rose-500'
                      : cameraCoverageStatus === 'covered'
                      ? 'border-amber-400'
                      : 'border-emerald-400/60'
                  )}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onLoadedMetadata={() => void videoRef.current?.play().catch(() => {})}
                    className={
                      camActive && camStream
                        ? 'h-full w-full object-cover -scale-x-100'
                        : 'hidden'
                    }
                  />
                  {camActive && camStream ? (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <div
                        className={cn(
                          'h-20 w-16 rounded-full border-2 border-dashed',
                          cameraCoverageStatus === 'covered'
                            ? 'border-amber-300'
                            : 'border-emerald-400/75'
                        )}
                      />
                      <span className="mt-1 rounded bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">
                        {cameraCoverageStatus === 'covered'
                          ? 'Uncover Camera Lens!'
                          : 'Stay inside frame'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center">
                      <CameraOff className="h-6 w-6 text-rose-300" />
                      <button
                        type="button"
                        onClick={() => void startLocalPreview()}
                        className="rounded-lg bg-[#7c3aed] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#671eb8]"
                      >
                        Enable Camera Preview
                      </button>
                    </div>
                  )}
                </div>
                <p
                  className={cn(
                    'text-[11px] font-semibold',
                    cameraCoverageStatus === 'covered' || !camActive
                      ? 'text-rose-700'
                      : 'text-[#514a59]'
                  )}
                >
                  {cameraCoverageDetail}
                </p>
              </div>
            )}

            <div className="rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3 text-[11px] text-[#514a59] space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[#17131f]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#7c3aed]" />
                Camera &amp; Monitoring Notice
              </div>
              <p>
                Answers and timer sync to KORLANCE Backend. Camera live stream &amp; lens coverage
                (brightness check) run locally in your browser without recording or uploading video.
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Keyboard Shortcuts Modal */}
      <Modal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="Assessment Keyboard Shortcuts"
        size="md"
      >
        <div className="space-y-2.5 text-xs text-[#514a59]">
          <div className="flex items-center justify-between rounded-lg border border-[#eae6f0] p-2.5">
            <span>Previous Question</span>
            <kbd className="rounded border border-[#ded5e9] bg-[#faf9fc] px-2 py-0.5 font-mono font-bold text-[#17131f]">
              ← Left Arrow
            </kbd>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#eae6f0] p-2.5">
            <span>Next Question</span>
            <kbd className="rounded border border-[#ded5e9] bg-[#faf9fc] px-2 py-0.5 font-mono font-bold text-[#17131f]">
              → Right Arrow
            </kbd>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-[#eae6f0] p-2.5">
            <span>Toggle Mark for Review</span>
            <kbd className="rounded border border-[#ded5e9] bg-[#faf9fc] px-2 py-0.5 font-mono font-bold text-[#17131f]">
              M
            </kbd>
          </div>
          <p className="text-[11px] text-[#6f6878] pt-1">
            Shortcuts pause automatically while typing inside short-answer, paragraph, or coding
            inputs.
          </p>
        </div>
      </Modal>

      {/* Submission Confirmation Modal */}
      <Modal
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        title="Confirm Assessment Submission"
        description="Review your attempt summary before finalizing submission."
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(false)}
              className="rounded-lg border border-[#ded5e9] px-4 py-2 text-xs font-bold text-[#514a59]"
            >
              Continue Editing
            </button>
            <button
              type="button"
              onClick={handleFinalSubmit}
              className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              Confirm Final Submit
            </button>
          </>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <p className="font-bold text-emerald-900 text-lg">{answeredCount}</p>
              <p className="text-emerald-700">Answered</p>
            </div>
            <div className="rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3">
              <p className="font-bold text-[#17131f] text-lg">{unansweredCount}</p>
              <p className="text-[#6f6878]">Unanswered</p>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="font-bold text-amber-900 text-lg">
                {attempt.markedForReview.length}
              </p>
              <p className="text-amber-700">Marked</p>
            </div>
          </div>

          {(unansweredCount > 0 || attempt.markedForReview.length > 0) && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                You still have {unansweredCount} unanswered and {attempt.markedForReview.length}{' '}
                marked-for-review question(s). Once submitted, responses cannot be edited.
              </span>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
