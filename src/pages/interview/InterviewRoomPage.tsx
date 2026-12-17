import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Columns2,
  Copy,
  Lock,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  PhoneOff,
  Send,
  ShieldAlert,
  Sparkles,
  User,
  Video,
  Volume2,
} from 'lucide-react';
import { BrandMark } from '@/components/shared/BrandMark';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { useWebRtcInterview } from '@/hooks/useWebRtcInterview';
import { EvaluationRecommendation } from '@/types/portal';
import { cn } from '@/utils/cn';
import { formatTime12 } from '@/utils/format';

const PRESET_PROMPTS = [
  'Walk us through one practical project you built and explain the key architectural trade-offs.',
  'Live Coding Task: Write a function to validate & normalize an array of student submission records without duplicates.',
  'How would you diagnose and fix a slow API endpoint or failing test in production?',
];

export const InterviewRoomPage: React.FC<{ forceStudentView?: boolean }> = ({
  forceStudentView = false,
}) => {
  const { interviewId, candidateId } = useParams<{
    interviewId: string;
    candidateId?: string;
  }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('token') ?? undefined;
  const {
    state,
    session,
    activateStudentInvite,
    submitEvaluation,
    updateCandidateStatus,
    updateInterviewStatus,
    recordBrowserActivityEvent,
    pushToast,
  } = usePortal();

  const [inviteVerifying, setInviteVerifying] = useState(Boolean(forceStudentView && candidateId));
  const [inviteAuthError, setInviteAuthError] = useState('');

  // Automatically authenticate student session via backend invite token when arriving from HR's interview link
  useEffect(() => {
    if (!forceStudentView || !candidateId) {
      setInviteVerifying(false);
      return;
    }
    let active = true;
    const auth = async () => {
      const res = await activateStudentInvite(candidateId, inviteToken);
      if (active) {
        if (!res.ok) {
          setInviteAuthError(res.error || 'Unable to verify interview invite link.');
        }
        setInviteVerifying(false);
      }
    };
    void auth();
    return () => {
      active = false;
    };
  }, [activateStudentInvite, candidateId, forceStudentView, inviteToken]);

  const interview = state.interviews.find((i) => i.id === interviewId);
  const candidate = state.candidates.find(
    (c) => c.id === (candidateId ?? interview?.candidateId)
  );
  const student = candidate
    ? state.students.find((s) => s.id === candidate.studentId)
    : undefined;

  const isStudentMode = forceStudentView || session.role === 'student';
  const participantRole: 'hr' | 'student' = isStudentMode ? 'student' : 'hr';
  const participantName = isStudentMode
    ? student?.fullName ?? session.userName
    : session.userName;

  // Media stream & WebRTC peer refs
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const preJoinVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);

  const [callSeconds, setCallSeconds] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = useState(false);
  const [studentCallStarted, setStudentCallStarted] = useState(() => !isStudentMode);
  const [rightTab, setRightTab] = useState<'workspace' | 'chat' | 'scorecard'>(
    isStudentMode ? 'workspace' : 'scorecard'
  );
  const [meetLayout, setMeetLayout] = useState<'speaker' | 'split'>('speaker');
  const [stageExpanded, setStageExpanded] = useState(false);

  // Student Exam-Style Proctoring Locks inside Interview Room
  const [studentWarnings, setStudentWarnings] = useState(0);
  const [studentFsLocked, setStudentFsLocked] = useState(false);
  const [studentWarningModal, setStudentWarningModal] = useState<{
    count: number;
    reason: string;
  } | null>(null);
  const [studentClipboardAlert, setStudentClipboardAlert] = useState('');
  const [hrAlerts, setHrAlerts] = useState<
    { id: string; reason: string; warningsCount: number; at: string }[]
  >([]);

  const enteredFullscreenOnceRef = useRef(Boolean(document.fullscreenElement));
  const nativeFullscreenActiveRef = useRef(Boolean(document.fullscreenElement));
  const lastViolationMsRef = useRef(0);
  const warningsRef = useRef(0);
  warningsRef.current = studentWarnings;

  // HR Live Scorecard State
  const [scores, setScores] = useState({
    technicalKnowledge: 8,
    problemSolving: 8,
    communication: 8,
    projectUnderstanding: 8,
    domainKnowledge: 8,
    confidenceClarity: 8,
  });
  const [remarks, setRemarks] = useState('');
  const [recommendation, setRecommendation] =
    useState<EvaluationRecommendation>('Recommended');

  const existingEvaluation = useMemo(
    () =>
      interview
        ? state.evaluations.find((e) => e.interviewId === interview.id)
        : undefined,
    [interview, state.evaluations]
  );

  const roomReady = Boolean(
    interview && candidate && student && (!isStudentMode || candidate.round2Unlocked)
  );

  const {
    localStream,
    remoteStream,
    screenStream,
    camEnabled,
    micEnabled,
    micLevel,
    remoteHasAudio,
    remoteHasVideo,
    screenSharing,
    mediaError,
    peerOnline,
    peerName,
    connectionState,
    messages,
    sharedPrompt,
    sharedResponsePad,
    toggleCameraAndMic,
    toggleScreenShare,
    sendChatMessage: sendWebRtcChat,
    broadcastPadUpdate,
    reportStudentViolation,
    leaveRoom,
  } = useWebRtcInterview({
    roomId: interviewId ?? '',
    role: participantRole,
    displayName: participantName,
    initialPrompt: PRESET_PROMPTS[0],
    initialCodePad: '// Candidate live response / coding pad\n',
    welcomeSenderName: interview?.interviewerName ?? 'KORLANCE HR',
    enabled: roomReady && (!isStudentMode || studentCallStarted),
    onPeerEndedCall: (endedBy) => {
      pushToast({
        title: `Call ended by ${endedBy}`,
        variant: 'info',
      });
    },
    onStudentViolation: (v) => {
      if (!isStudentMode) {
        setHrAlerts((prev) => [
          { id: `al-${Date.now()}`, reason: v.reason, warningsCount: v.warningsCount, at: v.at },
          ...prev.slice(0, 9),
        ]);
        pushToast({
          title: `Student Integrity Alert (Warnings: ${v.warningsCount}/3)`,
          description: `${v.reason} at ${v.at}`,
          variant: 'warning',
        });
      }
    },
  });

  // Bind local, pre-join, remote audio/video WebRTC, and screen share MediaStreams
  useEffect(() => {
    const el = localVideoRef.current;
    if (el) {
      el.srcObject = localStream;
      if (localStream) {
        void el.play().catch(() => {});
      }
    }
    const preEl = preJoinVideoRef.current;
    if (preEl) {
      preEl.srcObject = localStream;
      if (localStream) {
        void preEl.play().catch(() => {});
      }
    }
  }, [localStream, camEnabled, meetLayout, stageExpanded, studentCallStarted]);

  useEffect(() => {
    const vidEl = remoteVideoRef.current;
    if (vidEl) {
      vidEl.srcObject = remoteStream;
      if (remoteStream) {
        void vidEl.play().catch(() => {});
      }
    }

    const audEl = remoteAudioRef.current;
    if (audEl) {
      const audioTracks = remoteStream?.getAudioTracks() ?? [];
      if (audioTracks.length > 0) {
        audEl.srcObject = new MediaStream(audioTracks);
        audEl.muted = false;
        audEl.volume = 1;
        void audEl
          .play()
          .then(() => setAudioAutoplayBlocked(false))
          .catch(() => setAudioAutoplayBlocked(true));
      } else {
        audEl.srcObject = null;
        setAudioAutoplayBlocked(false);
      }
    }
  }, [remoteStream, remoteHasAudio, meetLayout, stageExpanded, studentCallStarted]);

  const unlockRemoteAudio = () => {
    const audEl = remoteAudioRef.current;
    if (audEl) {
      audEl.muted = false;
      audEl.volume = 1;
      void audEl
        .play()
        .then(() => setAudioAutoplayBlocked(false))
        .catch(() => setAudioAutoplayBlocked(true));
    }
  };

  useEffect(() => {
    const el = screenVideoRef.current;
    if (el) {
      el.srcObject = screenStream;
      if (screenStream) {
        void el.play().catch(() => {});
      }
    }
  }, [screenStream, screenSharing, meetLayout, stageExpanded]);

  // Keep student full-screen lock active & block clipboard shortcuts during live interview
  useEffect(() => {
    if (!isStudentMode || !roomReady || !studentCallStarted || !candidate || !student || !interview) {
      return;
    }

    const triggerStudentWarning = (reason: string, eventType: 'fullscreen' | 'tab') => {
      const nowMs = Date.now();
      if (nowMs - lastViolationMsRef.current < 1500) return;
      lastViolationMsRef.current = nowMs;

      const nextCount = warningsRef.current + 1;
      setStudentWarnings(nextCount);
      setStudentWarningModal({ count: nextCount, reason });
      reportStudentViolation({ warningsCount: nextCount, reason, eventType });
      recordBrowserActivityEvent({
        candidateId: candidate.id,
        studentId: student.id,
        assessmentId: interview.id,
        type: eventType === 'fullscreen' ? 'INTERVIEW_FULLSCREEN_EXIT' : 'INTERVIEW_TAB_SWITCH',
        title: `Interview Warning ${nextCount}: ${reason}`,
        description: `${student.fullName} triggered Interview Warning #${nextCount} (${reason}). Alert forwarded to HR room.`,
        category: nextCount >= 3 ? 'Requires Human Review' : 'Warning',
      });
    };

    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      const wasNative = nativeFullscreenActiveRef.current;
      nativeFullscreenActiveRef.current = active;
      if (active) {
        enteredFullscreenOnceRef.current = true;
        setStudentFsLocked(false);
        if (warningsRef.current <= 3) setStudentWarningModal(null);
      } else if (wasNative && enteredFullscreenOnceRef.current) {
        triggerStudentWarning('Exited Full-Screen mode during live interview', 'fullscreen');
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && enteredFullscreenOnceRef.current) {
        triggerStudentWarning('Switched tab or left interview window', 'tab');
      }
    };

    const onGlobalKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if ((mod && ['c', 'v', 'x', 'u', 'p'].includes(key)) || e.key === 'F12') {
        e.preventDefault();
        setStudentClipboardAlert('Copy, Paste & Cut are disabled for students during the interview.');
        reportStudentViolation({
          warningsCount: warningsRef.current,
          reason: `Attempted blocked keyboard shortcut (${key.toUpperCase()})`,
          eventType: 'clipboard',
        });
        window.setTimeout(() => setStudentClipboardAlert(''), 3000);
      }
    };

    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('keydown', onGlobalKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onGlobalKey);
    };
  }, [
    candidate,
    interview,
    isStudentMode,
    recordBrowserActivityEvent,
    reportStudentViolation,
    roomReady,
    student,
    studentCallStarted,
  ]);

  const enterStudentFullscreen = async () => {
    unlockRemoteAudio();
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
      // Fallback for mobile/embedded webview
    }
    nativeFullscreenActiveRef.current = Boolean(document.fullscreenElement);
    enteredFullscreenOnceRef.current = true;
    setStudentFsLocked(false);
    if (studentWarnings <= 3) setStudentWarningModal(null);
  };

  const handleStudentStartCall = async () => {
    if (!camEnabled || !micEnabled) return;
    await enterStudentFullscreen();
    setStudentCallStarted(true);
  };

  const handleStudentBlockedClipboard = (actionLabel: string) => {
    if (!isStudentMode) return;
    setStudentClipboardAlert(`${actionLabel} is disabled on Student view during the interview.`);
    reportStudentViolation({
      warningsCount: studentWarnings,
      reason: `Student attempted ${actionLabel} inside interview room`,
      eventType: 'clipboard',
    });
    window.setTimeout(() => setStudentClipboardAlert(''), 3000);
  };

  // Call timer
  useEffect(() => {
    const id = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const sendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendWebRtcChat(chatInput);
    setChatInput('');
  };

  const handleLeaveCall = () => {
    leaveRoom();
    navigate(
      isStudentMode
        ? '/student/interviews'
        : session.role === 'admin'
          ? '/admin/interviews'
          : '/hr/interviews'
    );
  };

  const handleCompleteAndLeave = () => {
    if (!isStudentMode && interview && interview.status !== 'Completed') {
      updateInterviewStatus(interview.id, 'Completed');
    }
    leaveRoom();
    navigate(session.role === 'admin' ? '/admin/interviews' : '/hr/interviews');
  };

  const handleSubmitScorecard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!interview) return;
    submitEvaluation({
      interviewId: interview.id,
      candidateId: interview.candidateId,
      evaluatorId: session.userId,
      evaluatorName: session.userName,
      round: interview.round,
      scores,
      remarks: remarks.trim() || 'Completed Round 2 live portal video interview.',
      recommendation,
    });
  };

  if (inviteVerifying) {
    return (
      <div className="min-h-screen bg-[#faf9fc] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#eae6f0] bg-white p-8 text-center space-y-3 shadow-sm">
          <div className="flex justify-center">
            <BrandMark showTagline />
          </div>
          <p className="text-xs font-bold text-[#671eb8]">
            Verifying KORLANCE Live Interview Invite...
          </p>
        </div>
      </div>
    );
  }

  if (inviteAuthError || !interview || !candidate || !student) {
    return (
      <div className="min-h-screen bg-[#faf9fc] flex items-center justify-center p-6">
        <EmptyState
          title="Video Interview Room Not Found"
          description={
            inviteAuthError || 'Check the shared interview link or return to your portal view.'
          }
          action={
            <button
              type="button"
              onClick={() => navigate(isStudentMode ? '/student/interviews' : '/hr/interviews')}
              className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white"
            >
              Return to Interviews
            </button>
          }
        />
      </div>
    );
  }

  if (isStudentMode && !candidate.round2Unlocked) {
    return (
      <div className="min-h-screen bg-[#faf9fc] flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-2xl border border-[#eae6f0] bg-white p-8 text-center space-y-4 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 border border-amber-200 text-amber-700">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-extrabold text-[#17131f]">Round 2 Interview Locked</h1>
          <p className="text-xs text-[#514a59] leading-relaxed">
            Round 2 unlocks after you complete Round 1 and HR reviews your submission. Once HR
            unlocks Round 2, your schedule and video interview room will become accessible.
          </p>
          <button
            type="button"
            onClick={() => navigate('/student/dashboard')}
            className="rounded-lg bg-[#7c3aed] px-5 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
          >
            Back to Student Dashboard
          </button>
        </div>
      </div>
    );
  }

  const studentInviteUrl = `${window.location.origin}${
    interview.meetingLink.startsWith('/')
      ? interview.meetingLink
      : `/interview-invite/${candidate.id}/${interview.id}`
  }`;
  const mins = String(Math.floor(callSeconds / 60)).padStart(2, '0');
  const secs = String(callSeconds % 60).padStart(2, '0');
  const remoteLabel = peerName || (isStudentMode ? interview.interviewerName : student.fullName);

  return (
    <div
      onCopy={(e) => {
        if (isStudentMode) {
          e.preventDefault();
          handleStudentBlockedClipboard('Copy');
        }
      }}
      onPaste={(e) => {
        if (isStudentMode) {
          e.preventDefault();
          handleStudentBlockedClipboard('Paste');
        }
      }}
      onCut={(e) => {
        if (isStudentMode) {
          e.preventDefault();
          handleStudentBlockedClipboard('Cut');
        }
      }}
      onContextMenu={(e) => {
        if (isStudentMode) {
          e.preventDefault();
          handleStudentBlockedClipboard('Right-Click');
        }
      }}
      onDragStart={(e) => {
        if (isStudentMode) e.preventDefault();
      }}
      className={cn(
        'min-h-screen bg-[#0d0718] text-white flex flex-col',
        isStudentMode && 'select-none'
      )}
    >
      {/* Dedicated always-mounted remote audio player so voice plays regardless of video layout */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="sr-only" />

      {/* Student Pre-Join Camera & Microphone Check BEFORE starting live HR call */}
      {isStudentMode && !studentCallStarted && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0d0718]/98 p-4 sm:p-6"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#130a24] p-6 sm:p-8 text-white shadow-2xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <BrandMark dark compact showTagline={false} />
                <div>
                  <span className="inline-block rounded-full bg-[#7c3aed]/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#c4b5fd]">
                    Round 2 Pre-Join Check
                  </span>
                  <h1 className="text-lg font-extrabold text-white mt-0.5">
                    {interview.round} · Camera &amp; Mic Setup
                  </h1>
                </div>
              </div>
              <div className="text-right text-xs text-white/75">
                <p className="font-bold text-white">{student.fullName}</p>
                <p>{candidate.domain}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 items-center">
              <div className="sm:col-span-7 relative aspect-video overflow-hidden rounded-xl border border-white/15 bg-[#1d1233] flex items-center justify-center">
                <video
                  ref={preJoinVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={camEnabled ? 'h-full w-full object-cover -scale-x-100' : 'hidden'}
                />
                {!camEnabled && (
                  <div className="p-6 text-center space-y-2">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-[#c4b5fd]">
                      <CameraOff className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-bold text-white">Camera Preview Required</p>
                    <p className="text-xs text-white/65">
                      Turn on your camera and microphone before starting your interview call with HR.
                    </p>
                  </div>
                )}
                <span className="absolute bottom-2.5 left-2.5 rounded-md bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white">
                  {camEnabled ? 'Camera Live ✓' : 'Camera Off'} ·{' '}
                  {micEnabled ? 'Mic Live ✓' : 'Mic Off'}
                </span>
              </div>

              <div className="sm:col-span-5 space-y-3">
                <div
                  className={cn(
                    'rounded-xl border p-3 text-xs space-y-2',
                    camEnabled
                      ? 'border-emerald-400/40 bg-emerald-500/10'
                      : 'border-white/15 bg-white/5'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5">
                      <Camera className="h-4 w-4 text-[#c4b5fd]" />
                      Camera Device
                    </span>
                    <span className={camEnabled ? 'text-emerald-300 font-bold' : 'text-amber-300 font-semibold'}>
                      {camEnabled ? 'Ready' : 'Required'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleCameraAndMic(!camEnabled, micEnabled)}
                    className={cn(
                      'w-full rounded-lg px-3 py-2 text-xs font-bold transition-colors',
                      camEnabled
                        ? 'bg-white/15 text-white hover:bg-white/25'
                        : 'bg-[#7c3aed] text-white hover:bg-[#671eb8]'
                    )}
                  >
                    {camEnabled ? 'Turn Off Camera' : 'Turn On Camera'}
                  </button>
                </div>

                <div
                  className={cn(
                    'rounded-xl border p-3 text-xs space-y-2',
                    micEnabled
                      ? 'border-emerald-400/40 bg-emerald-500/10'
                      : 'border-white/15 bg-white/5'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5">
                      <Mic className="h-4 w-4 text-[#c4b5fd]" />
                      Microphone Voice
                    </span>
                    <span className={micEnabled ? 'text-emerald-300 font-bold' : 'text-amber-300 font-semibold'}>
                      {micEnabled ? 'Ready' : 'Required'}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-100"
                      style={{ width: `${micEnabled ? Math.max(8, micLevel) : 0}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleCameraAndMic(camEnabled, !micEnabled)}
                    className={cn(
                      'w-full rounded-lg px-3 py-2 text-xs font-bold transition-colors',
                      micEnabled
                        ? 'bg-white/15 text-white hover:bg-white/25'
                        : 'bg-[#7c3aed] text-white hover:bg-[#671eb8]'
                    )}
                  >
                    {micEnabled ? 'Turn Off Microphone' : 'Turn On Microphone'}
                  </button>
                </div>

                {(!camEnabled || !micEnabled) && (
                  <button
                    type="button"
                    onClick={() => void toggleCameraAndMic(true, true)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#c4b5fd]/40 bg-[#7c3aed]/25 px-3 py-2.5 text-xs font-bold text-[#e9d5ff] hover:bg-[#7c3aed]/40"
                  >
                    <Video className="h-4 w-4" />
                    Enable Camera &amp; Mic Together
                  </button>
                )}
              </div>
            </div>

            {mediaError && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">
                <strong>Permission / Device Notice:</strong> {mediaError} Allow camera and
                microphone access in browser site settings, then click Turn On again.
              </div>
            )}

            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-white/75">
              Once your camera and microphone are turned on, click{' '}
              <strong className="text-white">Start Call with HR</strong> below. Your browser will
              enter locked full-screen mode (copy/paste disabled; &gt;3 exits trigger an HR alert).
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleLeaveCall}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white/80 hover:bg-white/10"
              >
                Exit Back to Portal
              </button>
              <button
                type="button"
                disabled={!camEnabled || !micEnabled}
                onClick={() => void handleStudentStartCall()}
                className={cn(
                  'inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-extrabold transition-colors',
                  camEnabled && micEnabled
                    ? 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-lg shadow-emerald-950/50'
                    : 'cursor-not-allowed bg-white/10 text-white/40'
                )}
              >
                <Video className="h-4 w-4" />
                Start Call with HR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Full-Screen Lock & >3 Warning Violation Gate (after call started) */}
      {isStudentMode && studentCallStarted && (studentFsLocked || studentWarningModal || studentWarnings > 3) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0718]/95 p-6 text-center backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#130a24] p-7 text-white shadow-2xl space-y-5">
            <div
              className={cn(
                'mx-auto flex h-14 w-14 items-center justify-center rounded-full border',
                studentWarnings > 3
                  ? 'border-rose-400/50 bg-rose-500/20 text-rose-300'
                  : studentWarningModal
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                  : 'border-[#c4b5fd]/40 bg-[#7c3aed]/25 text-[#c4b5fd]'
              )}
            >
              {studentWarningModal || studentWarnings > 3 ? (
                <AlertTriangle className="h-7 w-7" />
              ) : (
                <Lock className="h-7 w-7" />
              )}
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-extrabold">
                {studentWarnings > 3
                  ? 'Interview Locked — Full-Screen Limit Exceeded (>3)'
                  : studentWarningModal
                  ? `Warning ${studentWarningModal.count} of 3 · Full-Screen Lock`
                  : 'Full-Screen Lock Required for Round 2 Interview'}
              </h2>
              <p className="text-xs text-white/80 leading-relaxed">
                {studentWarnings > 3
                  ? 'You exited full-screen or switched windows more than 3 times. HR has been alerted live. Please leave the room or await HR instruction.'
                  : studentWarningModal
                  ? `${studentWarningModal.reason}. This alert has been sent live to the HR Interviewer. Return to full-screen immediately.`
                  : 'During your live HR interview, Copy/Paste is disabled and exiting full-screen more than 3 times triggers a violation alert to HR.'}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs flex items-center justify-between">
              <span className="text-white/70">Student Warnings:</span>
              <strong className={studentWarnings > 0 ? 'text-amber-300' : 'text-white'}>
                {studentWarnings} / 3 Allowed
              </strong>
            </div>
            {studentWarnings <= 3 ? (
              <button
                type="button"
                onClick={enterStudentFullscreen}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7c3aed] px-5 py-3 text-xs font-bold text-white hover:bg-[#671eb8]"
              >
                <Maximize2 className="h-4 w-4" />
                {studentWarningModal
                  ? 'Re-enter Full-Screen & Resume Interview'
                  : 'Enter Full-Screen & Join Interview'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLeaveCall}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-xs font-bold text-white hover:bg-rose-700"
              >
                <PhoneOff className="h-4 w-4" />
                Exit Interview Room
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Bar */}
      <header className="border-b border-white/10 bg-[#130a24] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleLeaveCall}
              aria-label="Back to portal"
              className="rounded-lg border border-white/15 bg-white/5 p-2 text-white/80 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <BrandMark compact dark />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold truncate">
                  {interview.round} · {student.fullName}
                </h1>
                <StatusBadge
                  label={isStudentMode ? 'Student Room (Locked)' : 'HR Google Meet View'}
                  tone="violet"
                />
              </div>
              <p className="text-[11px] text-[#c4b5fd] truncate">
                {candidate.applicationId} · {candidate.domain} · {interview.date} ·{' '}
                {formatTime12(interview.time)} IST
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isStudentMode && (
              <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200">
                Warnings: {studentWarnings}/3 · No Copy/Paste
              </span>
            )}
            <span className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-xs font-bold">
              {mins}:{secs}
            </span>
            <StatusBadge
              label={
                connectionState === 'connected'
                  ? 'WebRTC Live Connected'
                  : peerOnline
                    ? 'Peer Tab Joined'
                    : 'Waiting for Peer'
              }
              tone={connectionState === 'connected' || peerOnline ? 'success' : 'warning'}
              dot
            />
            <button
              type="button"
              onClick={() => setMeetLayout((m) => (m === 'speaker' ? 'split' : 'speaker'))}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white/90 hover:bg-white/15"
            >
              <Columns2 className="h-3.5 w-3.5 text-[#c4b5fd]" />
              {meetLayout === 'speaker' ? 'Split View' : 'Google Meet View'}
            </button>
            {!isStudentMode && (
              <>
                <button
                  type="button"
                  onClick={() => setStageExpanded((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white/90 hover:bg-white/15"
                >
                  {stageExpanded ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5 text-[#c4b5fd]" />
                      Show Scorecard Panel
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5 text-[#c4b5fd]" />
                      Maximize Student Screen
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(studentInviteUrl);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    } catch {
                      // ignore
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c4b5fd]/40 bg-[#7c3aed]/25 px-3 py-1.5 text-xs font-bold text-[#e9d5ff] hover:bg-[#7c3aed]/40"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      Student Link Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Student Link
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Real-time Alerts Banner (Clipboard Block on Student OR Proctoring Alert on HR) */}
      {isStudentMode && studentClipboardAlert && (
        <div className="border-b border-rose-500/40 bg-rose-600/20 px-4 py-2 text-center text-xs font-bold text-rose-200">
          {studentClipboardAlert}
        </div>
      )}
      {!isStudentMode && hrAlerts.length > 0 && (
        <div className="border-b border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs text-amber-100">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" />
              Live Student Activity Alert ({hrAlerts[0].at}): {hrAlerts[0].reason} · Warnings:{' '}
              {hrAlerts[0].warningsCount}/3
            </span>
            <span className="text-[11px] text-amber-200">
              {hrAlerts.length} alert(s) in this session
            </span>
          </div>
        </div>
      )}

      {/* Main Google Meet Stage + Workspace Grid */}
      <div className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-4 p-4 sm:p-5 md:grid-cols-12">
        {/* Video Call Stage (8 cols Google Meet large stage, or 12 cols when Maximized) */}
        <div
          className={cn(
            'flex flex-col gap-3',
            stageExpanded && !isStudentMode ? 'md:col-span-12' : 'md:col-span-8'
          )}
        >
          {audioAutoplayBlocked && remoteStream && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/60 bg-amber-500/20 px-4 py-2.5 text-xs text-amber-100">
              <span className="font-semibold flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-amber-300" />
                Your browser paused speaker playback for {remoteLabel}&apos;s audio. Click once to hear voice clearly.
              </span>
              <button
                type="button"
                onClick={unlockRemoteAudio}
                className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-600"
              >
                Enable Speaker Audio
              </button>
            </div>
          )}

          {meetLayout === 'speaker' ? (
            /* Google Meet Large Primary Stage + Floating Bottom-Right PiP Self Tile */
            <div className="relative flex flex-1 min-h-[420px] lg:min-h-[540px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#180e2e] text-center shadow-xl">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                muted
                className={remoteStream && remoteHasVideo ? 'h-full w-full object-cover' : 'hidden'}
              />
              {(!remoteStream || !remoteHasVideo) && (
                <div className="p-8 flex flex-col items-center">
                  <div className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-[#7c3aed] bg-[#7c3aed]/20 text-3xl font-extrabold text-[#c4b5fd]">
                    {remoteLabel
                      .split(' ')
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <p className="mt-5 text-xl font-extrabold text-white">{remoteLabel}</p>
                  <p className="mt-1 text-xs text-[#c4b5fd]">
                    {isStudentMode
                      ? 'HR / Interviewer Stage'
                      : `${candidate.domain} · Large Student Stage`}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-white/85">
                    <span
                      className={cn(
                        'h-2.5 w-2.5 rounded-full',
                        peerOnline ? 'bg-emerald-400' : 'bg-amber-400'
                      )}
                    />
                    {peerOnline
                      ? 'Connected — awaiting peer camera stream'
                      : 'Waiting for participant to open room'}
                  </span>
                </div>
              )}

              {/* Primary Stage Speaker Label */}
              <span className="absolute bottom-4 left-4 rounded-lg bg-black/65 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs">
                {remoteLabel} {!isStudentMode ? '· Student Stage' : '· HR Interviewer'}{' '}
                {remoteStream
                  ? `· ${remoteHasAudio ? 'Audio Live ✓' : 'No Remote Mic'}`
                  : ''}
              </span>

              {/* Floating Google Meet Style Self PiP Window (Bottom-Right) */}
              <div className="absolute bottom-4 right-4 z-10 w-40 sm:w-52 aspect-video overflow-hidden rounded-xl border-2 border-[#7c3aed]/70 bg-[#130a24] shadow-2xl flex items-center justify-center">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={camEnabled ? 'h-full w-full object-cover' : 'hidden'}
                />
                {!camEnabled && (
                  <div className="p-2 text-center space-y-1">
                    <CameraOff className="mx-auto h-5 w-5 text-[#c4b5fd]" />
                    <p className="text-[11px] font-bold text-white truncate px-2">
                      You ({isStudentMode ? 'Student' : 'HR'})
                    </p>
                  </div>
                )}
                <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  You {micEnabled ? '· Mic On' : '· Muted'}
                </span>
              </div>
            </div>
          ) : (
            /* Optional 50/50 Side-by-Side Split Layout */
            <div className="relative grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 min-h-[380px] lg:min-h-[500px]">
              <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#180e2e] text-center">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={remoteStream && remoteHasVideo ? 'h-full w-full object-cover' : 'hidden'}
                />
                {(!remoteStream || !remoteHasVideo) && (
                  <div className="p-6 flex flex-col items-center">
                    <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#7c3aed] bg-[#7c3aed]/20 text-2xl font-extrabold text-[#c4b5fd]">
                      {remoteLabel
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                    <p className="mt-4 text-base font-bold text-white">{remoteLabel}</p>
                    <p className="mt-0.5 text-xs text-[#c4b5fd]">
                      {isStudentMode ? 'HR / Interviewer' : `${candidate.domain} Candidate`}
                    </p>
                  </div>
                )}
                <span className="absolute bottom-3 left-3 rounded-md bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
                  {remoteLabel}{' '}
                  {remoteStream
                    ? `· ${remoteHasAudio ? 'Audio Live ✓' : 'No Remote Mic'}`
                    : ''}
                </span>
              </div>

              <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#130a24]">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={camEnabled ? 'h-full w-full object-cover' : 'hidden'}
                />
                {!camEnabled && (
                  <div className="p-6 text-center space-y-2">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-[#c4b5fd]">
                      <CameraOff className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-bold text-white">{participantName} (You)</p>
                    <p className="text-xs text-white/60">Click Turn On Camera below</p>
                  </div>
                )}
                <span className="absolute bottom-3 left-3 rounded-md bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
                  You ({isStudentMode ? 'Student' : 'HR'}) {micEnabled ? '· Mic On' : '· Muted'}
                </span>
              </div>
            </div>
          )}

          {screenSharing && (
            <div className="overflow-hidden rounded-2xl border border-[#7c3aed]/50 bg-[#130a24] p-2">
              <p className="px-2 pb-1.5 text-[11px] font-bold text-[#c4b5fd]">
                Screen Share Preview (Local)
              </p>
              <video
                ref={screenVideoRef}
                autoPlay
                playsInline
                muted
                className="max-h-56 w-full rounded-xl object-contain bg-black"
              />
            </div>
          )}

          {mediaError && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-200">
              Hardware notice: {mediaError} (You can still use live Chat, Prompt Pad, and
              Scorecard controls.)
            </div>
          )}

          {/* Call Action Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#130a24] px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              {!isStudentMode && (!camEnabled || !micEnabled) && (
                <button
                  type="button"
                  onClick={() => {
                    unlockRemoteAudio();
                    void toggleCameraAndMic(true, true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                >
                  <Video className="h-4 w-4" />
                  Turn On Cam &amp; Mic
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  unlockRemoteAudio();
                  void toggleCameraAndMic(!camEnabled, micEnabled);
                }}
                className={cn(
                  'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors',
                  camEnabled
                    ? 'bg-white/15 text-white hover:bg-white/25'
                    : 'bg-[#7c3aed] text-white hover:bg-[#671eb8]'
                )}
              >
                {camEnabled ? (
                  <>
                    <Video className="h-4 w-4" />
                    Camera On
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4" />
                    Turn On Camera
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  unlockRemoteAudio();
                  void toggleCameraAndMic(camEnabled, !micEnabled);
                }}
                className={cn(
                  'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors',
                  micEnabled
                    ? 'bg-white/15 text-white hover:bg-white/25'
                    : 'bg-white/5 border border-white/15 text-white/80 hover:bg-white/15'
                )}
              >
                {micEnabled ? (
                  <>
                    <Mic className="h-4 w-4 text-emerald-400" />
                    Mic On
                  </>
                ) : (
                  <>
                    <MicOff className="h-4 w-4 text-rose-300" />
                    Mic Off
                  </>
                )}
              </button>

              {remoteStream && (
                <button
                  type="button"
                  onClick={unlockRemoteAudio}
                  title="Ensure speaker playback is enabled for remote audio"
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors',
                    remoteHasAudio && !audioAutoplayBlocked
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                  )}
                >
                  <Volume2 className="h-4 w-4" />
                  {audioAutoplayBlocked
                    ? 'Click to Enable Speaker'
                    : remoteHasAudio
                    ? 'Peer Audio Live'
                    : 'Awaiting Peer Mic'}
                </button>
              )}

              <button
                type="button"
                onClick={toggleScreenShare}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white/90 hover:bg-white/15"
              >
                <MonitorUp className="h-4 w-4 text-[#c4b5fd]" />
                {screenSharing ? 'Stop Share' : 'Share Screen'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isStudentMode && interview.status !== 'Completed' && (
                <button
                  type="button"
                  onClick={handleCompleteAndLeave}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Complete &amp; Finish Interview
                </button>
              )}
              <button
                type="button"
                onClick={handleLeaveCall}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                <PhoneOff className="h-4 w-4" />
                Leave Interview
              </button>
            </div>
          </div>

          {/* Transparent Frontend Prototype Notice */}
          <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[11px] text-white/70">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#c4b5fd] mt-0.5" />
            <span>
              <strong>Live WebRTC + WebSocket Mode:</strong> Connected to KORLANCE WebSocket
              Signalling Gateway (<code>/ws/interview</code>) to stream real peer-to-peer webcam,
              audio, screen share, live 12h chat, coding pad updates, and integrity alerts across
              devices and browser tabs.
            </span>
          </div>
        </div>

        {/* Right 4 Columns: Interactive Interview Workspace / Chat / HR Scorecard (hidden when Maximize Stage is active) */}
        {(!stageExpanded || isStudentMode) && (
        <aside className="md:col-span-4 flex flex-col rounded-2xl border border-white/10 bg-white text-[#17131f] overflow-hidden">
          <div className="flex border-b border-[#eae6f0] bg-[#faf9fc] p-1.5 gap-1">
            {!isStudentMode && (
              <button
                type="button"
                onClick={() => setRightTab('scorecard')}
                className={cn(
                  'flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold',
                  rightTab === 'scorecard'
                    ? 'bg-[#7c3aed] text-white'
                    : 'text-[#514a59] hover:bg-[#f1edf7]'
                )}
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                HR Review &amp; Marks
              </button>
            )}
            <button
              type="button"
              onClick={() => setRightTab('workspace')}
              className={cn(
                'flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold',
                rightTab === 'workspace'
                  ? 'bg-[#7c3aed] text-white'
                  : 'text-[#514a59] hover:bg-[#f1edf7]'
              )}
            >
              <Code2 className="h-3.5 w-3.5" />
              Live Prompt Pad
            </button>
            <button
              type="button"
              onClick={() => setRightTab('chat')}
              className={cn(
                'flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold',
                rightTab === 'chat'
                  ? 'bg-[#7c3aed] text-white'
                  : 'text-[#514a59] hover:bg-[#f1edf7]'
              )}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Chat ({messages.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* HR-ONLY SCORECARD & ROUND 1 MARKS */}
            {!isStudentMode && rightTab === 'scorecard' && (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-[#eae6f0] bg-[#faf7ff] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#17131f] flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-[#7c3aed]" />
                      {student.fullName} ({candidate.applicationId})
                    </span>
                    <StatusBadge label={candidate.selectionStatus} />
                  </div>
                  <p className="text-[#514a59]">
                    {student.college} · {student.degree} · {candidate.domain}
                  </p>
                  <div className="rounded-lg bg-white border border-[#ded5e9] px-3 py-2 flex items-center justify-between">
                    <span className="font-semibold text-[#6f6878]">
                      Confidential Round 1 Score (HR/Admin Only):
                    </span>
                    <strong className="text-sm text-[#671eb8]">
                      {candidate.round1Score !== undefined
                        ? `${candidate.round1Score} / ${candidate.round1MaxScore}`
                        : 'Pending'}
                    </strong>
                  </div>
                </div>

                {/* Quick Selection Decision */}
                <div className="space-y-2">
                  <p className="font-bold text-[#514a59]">Quick Interview Decision</p>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        updateCandidateStatus(candidate.id, 'Final Selected');
                        if (interview.status !== 'Completed') {
                          updateInterviewStatus(interview.id, 'Completed');
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-2 font-bold text-white hover:bg-emerald-700"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Final Select
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCandidateStatus(candidate.id, 'On Hold')}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 font-bold text-amber-800"
                    >
                      Hold
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateCandidateStatus(candidate.id, 'Rejected');
                        if (interview.status !== 'Completed') {
                          updateInterviewStatus(interview.id, 'Completed');
                        }
                      }}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 font-bold text-rose-700"
                    >
                      Reject
                    </button>
                  </div>
                </div>

                {/* Evaluation Scorecard Form */}
                {existingEvaluation ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
                    <div className="flex items-center justify-between font-bold text-emerald-950">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        Scorecard Submitted
                      </span>
                      <span>{existingEvaluation.averageScore}/10</span>
                    </div>
                    <p className="text-emerald-800">{existingEvaluation.remarks}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <StatusBadge label={existingEvaluation.recommendation} />
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/${session.role === 'admin' ? 'admin' : 'hr'}/candidates/${candidate.id}`
                          )
                        }
                        className="rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100"
                      >
                        View Student Profile
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitScorecard} className="space-y-3 border-t border-[#eae6f0] pt-3">
                    <p className="font-bold text-[#17131f]">Live Interview Scorecard</p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(
                        [
                          ['technicalKnowledge', 'Technical'],
                          ['problemSolving', 'Problem Solving'],
                          ['communication', 'Communication'],
                          ['projectUnderstanding', 'Project Depth'],
                          ['domainKnowledge', 'Domain Fit'],
                          ['confidenceClarity', 'Confidence'],
                        ] as const
                      ).map(([key, label]) => (
                        <div key={key} className="rounded-lg border border-[#eae6f0] p-2.5">
                          <div className="flex justify-between font-semibold mb-1">
                            <span>{label}</span>
                            <span className="text-[#7c3aed]">{scores[key]}/10</span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={10}
                            value={scores[key]}
                            onChange={(e) =>
                              setScores((prev) => ({
                                ...prev,
                                [key]: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-[#7c3aed]"
                          />
                        </div>
                      ))}
                    </div>
                    <select
                      aria-label="Interview recommendation"
                      value={recommendation}
                      onChange={(e) =>
                        setRecommendation(e.target.value as EvaluationRecommendation)
                      }
                      className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-semibold"
                    >
                      <option value="Strongly Recommended">Strongly Recommended</option>
                      <option value="Recommended">Recommended</option>
                      <option value="On Hold">On Hold</option>
                      <option value="Not Recommended">Not Recommended</option>
                    </select>
                    <textarea
                      rows={2}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Interview feedback & observations..."
                      className="w-full rounded-lg border border-[#ded5e9] p-2.5"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white hover:bg-[#671eb8]"
                    >
                      Save Evaluation Scorecard
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* SHARED PROMPT & CODING PAD */}
            {rightTab === 'workspace' && (
              <div className="space-y-4 text-xs">
                {!isStudentMode && (
                  <div className="space-y-1.5">
                    <p className="font-bold text-[#514a59]">Send Prompt to Student Screen:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_PROMPTS.map((p, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => broadcastPadUpdate(p, sharedResponsePad)}
                          className="rounded-md border border-[#ded5e9] bg-[#faf7ff] px-2.5 py-1 text-[11px] font-bold text-[#671eb8] hover:bg-[#f1edf7]"
                        >
                          Prompt {idx + 1}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={sharedPrompt}
                      onChange={(e) => broadcastPadUpdate(e.target.value, sharedResponsePad)}
                      className="w-full rounded-lg border border-[#ded5e9] p-2.5 text-xs"
                    />
                  </div>
                )}

                <div className="rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#671eb8]">
                    Current Interview Question / Task
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#17131f] leading-relaxed">
                    {sharedPrompt}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-[#514a59]">
                    Collaborative Code / Answer Pad (Syncs Across HR &amp; Student Tabs)
                  </label>
                  <textarea
                    rows={12}
                    value={sharedResponsePad}
                    onChange={(e) => broadcastPadUpdate(sharedPrompt, e.target.value)}
                    spellCheck={false}
                    className="w-full rounded-xl bg-[#130a24] p-3.5 font-mono text-xs text-[#e9d5ff] select-text focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* LIVE INTERVIEW CHAT */}
            {rightTab === 'chat' && (
              <div className="flex h-full flex-col justify-between gap-3 text-xs min-h-[340px]">
                <div className="space-y-2.5 overflow-y-auto max-h-[380px] pr-1">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={cn(
                        'rounded-xl px-3 py-2.5 max-w-[90%]',
                        m.senderRole === participantRole
                          ? 'ml-auto bg-[#7c3aed] text-white'
                          : 'bg-[#f1edf7] text-[#17131f]'
                      )}
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] opacity-80 mb-0.5">
                        <span className="font-bold">{m.senderName}</span>
                        <span>{m.sentAt}</span>
                      </div>
                      <p className="leading-relaxed">{m.text}</p>
                    </div>
                  ))}
                </div>

                <form onSubmit={sendChatMessage} className="flex gap-2 border-t border-[#eae6f0] pt-3">
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type message to participant..."
                    className="flex-1 rounded-lg border border-[#ded5e9] px-3 py-2 text-xs select-text focus:border-[#7c3aed] focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send message"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#7c3aed] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </aside>
        )}
      </div>
    </div>
  );
};
