import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Globe,
  Maximize2,
  Mic,
  RefreshCw,
  ShieldAlert,
  Wifi,
} from 'lucide-react';
import { BrandMark } from '@/components/shared/BrandMark';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';

export const StudentAssessmentInstructionsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { state, recordBrowserActivityEvent } = usePortal();

  const assessment = state.assessments.find((a) => a.id === id);
  const student =
    state.students.find((s) => s.id === state.activeDemoStudentId) ?? state.students[0];
  const candidate = state.candidates.find((c) => c.studentId === student?.id);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraStatus, setCameraStatus] = useState<
    'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported'
  >('idle');
  const [cameraError, setCameraError] = useState<string>('');
  const [micStatus, setMicStatus] = useState<'idle' | 'granted' | 'denied'>('idle');
  const [acknowledged, setAcknowledged] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  const fullscreenSupported =
    typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);
  const mediaSupported =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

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

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (cameraStatus === 'granted') {
      setCameraStatus('idle');
    }
  };

  // Ensure camera stream stops cleanly whenever student leaves screen
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const requestCameraCheck = async () => {
    if (!mediaSupported) {
      setCameraStatus('unsupported');
      setCameraError('Browser MediaDevices API is not available in this environment.');
      return;
    }
    setCameraStatus('requesting');
    setCameraError('');
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: assessment?.requireMicrophone ?? false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: assessment?.requireMicrophone ?? false,
        });
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {});
      }
      setCameraStatus('granted');
      if (assessment?.requireMicrophone) setMicStatus('granted');

      if (candidate && student && assessment) {
        recordBrowserActivityEvent({
          candidateId: candidate.id,
          studentId: student.id,
          assessmentId: assessment.id,
          type: 'CAMERA_PERMISSION_GRANTED',
          title: 'Local webcam preview permission granted',
          description:
            'Student tested local camera preview prior to assessment start. No video recorded or uploaded.',
          category: 'Informational',
        });
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Camera access was denied or no camera device was found.';
      setCameraStatus('denied');
      setCameraError(message);
      if (assessment?.requireMicrophone) setMicStatus('denied');

      if (candidate && student && assessment) {
        recordBrowserActivityEvent({
          candidateId: candidate.id,
          studentId: student.id,
          assessmentId: assessment.id,
          type: 'CAMERA_PERMISSION_DENIED',
          title: 'Camera permission denied or unavailable',
          description: `Local camera check did not succeed: ${message}`,
          category: 'Warning',
        });
      }
    }
  };

  if (!assessment) {
    return (
      <EmptyState
        title="Assessment not found"
        description="Return to your Student Assessments list to choose an available test."
        action={
          <button
            type="button"
            onClick={() => navigate('/student/assessments')}
            className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white"
          >
            Back to Assessments
          </button>
        }
      />
    );
  }

  if (assessment.status === 'Draft' || assessment.status === 'Completed') {
    return (
      <EmptyState
        title={
          assessment.status === 'Draft'
            ? 'Assessment Currently in Draft'
            : 'Assessment Window Closed'
        }
        description={
          assessment.status === 'Draft'
            ? `${assessment.title} is unpublished in Draft mode by Admin. Please check back once HR/Admin marks it Active.`
            : `${assessment.title} has been marked Completed/Closed by Admin.`
        }
        action={
          <button
            type="button"
            onClick={() => navigate('/student/assessments')}
            className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white"
          >
            Back to Assessments
          </button>
        }
      />
    );
  }

  const canStart =
    acknowledged &&
    isOnline &&
    (!assessment.requireCamera || cameraStatus === 'granted');

  return (
    <div className="min-h-screen bg-[#faf9fc] p-4 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eae6f0] bg-white px-5 py-4">
          <BrandMark showTagline />
          <div className="flex items-center gap-3">
            <StatusBadge label="Camera Proctored Examination" tone="violet" />
            <button
              type="button"
              onClick={() => {
                stopCameraStream();
                navigate('/student/assessments');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] px-3 py-1.5 text-xs font-bold text-[#514a59] hover:bg-[#f1edf7]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Portal
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Instructions & Rules */}
          <div className="lg:col-span-2 space-y-6">
            <section className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#671eb8]">
                  {assessment.domain} · {assessment.round}
                </span>
                <h1 className="mt-1 text-2xl font-extrabold text-[#17131f]">
                  {assessment.title}
                </h1>
                <p className="mt-1.5 text-sm text-[#514a59]">{assessment.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-4 text-xs">
                <div>
                  <span className="text-[#6f6878]">Questions</span>
                  <p className="mt-0.5 text-base font-extrabold text-[#17131f]">
                    {assessment.questionIds.length || assessment.totalQuestions}
                  </p>
                </div>
                <div>
                  <span className="text-[#6f6878]">Duration</span>
                  <p className="mt-0.5 text-base font-extrabold text-[#17131f] flex items-center gap-1">
                    <Clock className="h-4 w-4 text-[#7c3aed]" />
                    {assessment.durationMinutes} min
                  </p>
                </div>
                <div>
                  <span className="text-[#6f6878]">Total Marks</span>
                  <p className="mt-0.5 text-base font-extrabold text-[#17131f]">
                    {assessment.totalMarks}
                  </p>
                </div>
                <div>
                  <span className="text-[#6f6878]">Pass Threshold</span>
                  <p className="mt-0.5 text-base font-extrabold text-[#17131f]">
                    {assessment.passPercentage}%
                  </p>
                </div>
              </div>

              <div>
                <h2 className="text-sm font-bold text-[#17131f] mb-2">Examination Rules</h2>
                <ul className="space-y-2 text-xs text-[#514a59]">
                  {assessment.instructions.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7c3aed] mt-0.5" />
                      <span>{rule}</span>
                    </li>
                  ))}
                  {assessment.negativeMarking && (
                    <li className="flex items-start gap-2 text-amber-800 font-semibold">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                      <span>
                        Negative marking applies: -{assessment.negativeMarkValue} marks for
                        incorrect objective responses.
                      </span>
                    </li>
                  )}
                </ul>
              </div>

              {/* System Compatibility Checks */}
              <div className="border-t border-[#eae6f0] pt-4">
                <h2 className="text-sm font-bold text-[#17131f] mb-3">
                  System &amp; Browser Readiness
                </h2>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg border border-[#eae6f0] p-3">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <Globe className="h-4 w-4 text-[#7c3aed]" />
                      Browser Compatibility
                    </span>
                    <StatusBadge label="Supported" tone="success" />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#eae6f0] p-3">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <Wifi className="h-4 w-4 text-[#7c3aed]" />
                      Internet Connection
                    </span>
                    <StatusBadge
                      label={isOnline ? 'Connected' : 'Offline'}
                      tone={isOnline ? 'success' : 'danger'}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#eae6f0] p-3">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <Maximize2 className="h-4 w-4 text-[#7c3aed]" />
                      Full-Screen Support
                    </span>
                    <StatusBadge
                      label={fullscreenSupported ? 'Available' : 'Limited'}
                      tone={fullscreenSupported ? 'success' : 'warning'}
                    />
                  </div>
                  {assessment.requireMicrophone && (
                    <div className="flex items-center justify-between rounded-lg border border-[#eae6f0] p-3">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <Mic className="h-4 w-4 text-[#7c3aed]" />
                        Microphone Status
                      </span>
                      <StatusBadge
                        label={micStatus === 'granted' ? 'Granted' : 'Check with Camera'}
                        tone={micStatus === 'granted' ? 'success' : 'neutral'}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Explicit Acknowledgement */}
              <label className="flex items-start gap-2.5 rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-4 text-xs">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="font-semibold text-[#17131f] leading-relaxed">
                  <strong>Examination Integrity Agreement (Phone &amp; Laptop):</strong> I confirm
                  my camera check passed, I agree not to copy, paste, or use external assistance,
                  and I understand exiting full-screen more than 3 times will automatically submit
                  my test with 0/10 Behaviour marks.
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-[11px] font-semibold text-[#6f6878]">
                  {cameraStatus !== 'granted' && assessment.requireCamera
                    ? 'Step 1: Allow Camera Access on the right panel to unlock Start Assessment.'
                    : !acknowledged
                    ? 'Step 2: Tick the Integrity Agreement checkbox above.'
                    : 'Ready to begin — click Start Assessment to lock Full-Screen mode.'}
                </p>
                <button
                  type="button"
                  disabled={!canStart}
                  onClick={async () => {
                    stopCameraStream();
                    // Allow hardware webcam driver ~150ms to release before attempt screen mounts camera
                    await new Promise<void>((resolve) => window.setTimeout(resolve, 150));
                    try {
                      if (assessment.requireFullscreen && document.fullscreenEnabled && !document.fullscreenElement) {
                        await document.documentElement.requestFullscreen();
                      }
                    } catch {
                      // Fullscreen prompt inside attempt screen handles fallback cleanly
                    }
                    navigate(`/student/assessment/${assessment.id}/attempt`);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#7c3aed] px-6 py-3 text-sm font-bold text-white hover:bg-[#671eb8] disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Start Assessment
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          </div>

          {/* Privacy-Conscious Local Camera System Check */}
          <div className="space-y-4">
            <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
                  <Camera className="h-4 w-4 shrink-0 text-[#7c3aed]" />
                  <span>Camera System Check</span>
                </h2>
                <StatusBadge
                  label={
                    cameraStatus === 'granted'
                      ? 'Preview Active'
                      : cameraStatus === 'denied'
                      ? 'Permission Denied'
                      : cameraStatus === 'unsupported'
                      ? 'Unsupported'
                      : 'Not Checked'
                  }
                />
              </div>

              <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#eae6f0] bg-[#130a24] flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  onLoadedMetadata={() => void videoRef.current?.play().catch(() => {})}
                  className={
                    cameraStatus === 'granted' ? 'h-full w-full object-cover -scale-x-100' : 'hidden'
                  }
                />
                {cameraStatus === 'granted' && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <div className="h-24 w-20 rounded-full border-2 border-dashed border-emerald-400/75" />
                    <span className="mt-1 rounded bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white">
                      Keep yourself visible in frame
                    </span>
                  </div>
                )}
                {cameraStatus !== 'granted' && (
                  <div className="p-4 text-center text-white/75 space-y-2">
                    <CameraOff className="mx-auto h-8 w-8 text-[#c4b5fd]" />
                    <p className="text-xs font-semibold">
                      {cameraStatus === 'denied'
                        ? 'Camera access blocked or unavailable'
                        : 'Click "Test Local Camera" below to preview'}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {cameraStatus !== 'granted' ? (
                  <button
                    type="button"
                    onClick={requestCameraCheck}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7c3aed] px-3 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
                  >
                    {cameraStatus === 'denied' ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" />
                        Retry Camera Check
                      </>
                    ) : (
                      <>
                        <Camera className="h-3.5 w-3.5" />
                        Test Local Camera
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="flex-1 rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-bold text-[#514a59] hover:bg-[#f1edf7]"
                  >
                    Stop Camera Preview
                  </button>
                )}
              </div>

              {(cameraStatus === 'denied' || cameraStatus === 'unsupported') && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-[11px] text-rose-900 space-y-1.5">
                  <p className="font-bold">Mandatory Camera Access Required (Laptop &amp; Phone):</p>
                  <p>
                    You must grant camera access before you can enter this assessment.
                    ({cameraError || 'Permission required'})
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-rose-800">
                    <li>Laptop Chrome/Edge: Click the lock/camera icon in the address bar and allow Camera.</li>
                    <li>Phone (Android/iOS): Open browser site settings, enable Camera permission, then tap Retry Camera Check.</li>
                  </ul>
                </div>
              )}

              <div className="rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3 text-[11px] text-[#514a59] space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-[#17131f]">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#7c3aed]" />
                  Privacy &amp; Prototype Limitations
                </div>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Preview runs strictly locally in your browser.</li>
                  <li>No camera frames or video are recorded, saved, or uploaded.</li>
                  <li>No facial recognition or emotion inference is performed.</li>
                  <li>Camera stream automatically stops when leaving this screen.</li>
                </ul>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
