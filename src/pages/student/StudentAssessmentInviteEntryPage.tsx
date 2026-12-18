import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { BrandMark } from '@/components/shared/BrandMark';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { resolveCourseConfig } from '@/data/mock/courseCatalog';

export const StudentAssessmentInviteEntryPage: React.FC = () => {
  const { candidateId, assessmentId } = useParams<{
    candidateId: string;
    assessmentId: string;
  }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, activateStudentInvite } = usePortal();

  const [verifying, setVerifying] = useState(true);
  const [inviteError, setInviteError] = useState('');

  const tokenParam = searchParams.get('token') ?? undefined;

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (!candidateId) {
        if (active) {
          setInviteError('Missing candidate reference in assessment invitation link.');
          setVerifying(false);
        }
        return;
      }
      const res = await activateStudentInvite(candidateId, tokenParam);
      if (active) {
        if (!res.ok) {
          setInviteError(res.error || 'Invalid or expired assessment invite link.');
        }
        setVerifying(false);
      }
    };
    void verify();
    return () => {
      active = false;
    };
  }, [activateStudentInvite, candidateId, tokenParam]);

  if (verifying) {
    return (
      <div className="min-h-screen bg-[#faf9fc] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#eae6f0] bg-white p-8 text-center space-y-4 shadow-sm">
          <div className="flex justify-center">
            <BrandMark showTagline />
          </div>
          <div className="flex items-center justify-center gap-2 text-sm font-bold text-[#671eb8]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Verifying Personalized KORLANCE Test Link...
          </div>
        </div>
      </div>
    );
  }

  const candidate = state.candidates.find((c) => c.id === candidateId);
  const student = candidate
    ? state.students.find((s) => s.id === candidate.studentId)
    : undefined;
  const candidateCourse = candidate
    ? resolveCourseConfig(candidate.domain, state.courses)
    : undefined;
  const assessment =
    state.assessments.find((a) => a.id === assessmentId) ??
    (candidate
      ? state.assessments.find(
          (a) =>
            a.status === 'Active' &&
            candidateCourse &&
            resolveCourseConfig(a.domain, state.courses).id === candidateCourse.id
        ) ?? state.assessments.find((a) => a.domain === candidate.domain && a.status === 'Active')
      : undefined);

  const existingResult =
    student && assessment
      ? state.results.find(
          (r) => r.studentId === student.id && r.assessmentId === assessment.id
        )
      : undefined;
  const blockedByPreviousSubmission = Boolean(existingResult) && !candidate?.retestApproved;

  if (inviteError || !candidate || !student || !assessment) {
    return (
      <div className="min-h-screen bg-[#faf9fc] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#eae6f0] bg-white p-8 text-center space-y-4 shadow-sm">
          <div className="flex justify-center">
            <BrandMark showTagline />
          </div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 border border-amber-200 text-amber-700">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-base font-extrabold text-[#17131f]">
            Assessment Invitation Unavailable
          </h1>
          <p className="text-xs text-[#514a59] leading-relaxed">
            {inviteError ||
              'This assessment invitation link could not be verified or has already been replaced. Please check the latest email from KORLANCE HR.'}
          </p>
        </div>
      </div>
    );
  }

  if (assessment.status === 'Draft' || assessment.status === 'Completed') {
    return (
      <div className="min-h-screen bg-[#faf9fc] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#eae6f0] bg-white p-8 text-center space-y-4 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 border border-amber-200 text-amber-700">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-base font-extrabold text-[#17131f]">
            {assessment.status === 'Draft'
              ? 'Assessment Not Published Yet'
              : 'Assessment Window Closed'}
          </h1>
          <p className="text-xs text-[#514a59] leading-relaxed">
            {assessment.status === 'Draft'
              ? `This assessment (${assessment.title}) is currently in Draft state. Please ask HR/Admin to publish it as Active.`
              : `This assessment (${assessment.title}) has been closed (Completed). Contact KORLANCE HR if you need assistance.`}
          </p>
          <button
            type="button"
            onClick={() => navigate('/student/dashboard')}
            className="rounded-lg bg-[#7c3aed] px-5 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
          >
            Open Student Portal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf9fc] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl rounded-2xl border border-[#eae6f0] bg-white p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BrandMark showTagline />
          <StatusBadge label="Verified Candidate Invite · Direct Test Access" tone="violet" />
        </div>

        <div className="rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#671eb8]">
            <ShieldCheck className="h-4 w-4" />
            Invitation Verified for {student.fullName} ({candidate.applicationId})
          </div>
          <h1 className="text-xl font-extrabold text-[#17131f]">{assessment.title}</h1>
          <p className="text-xs text-[#514a59] leading-relaxed">{assessment.description}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-4 text-xs">
          <div>
            <span className="text-[#6f6878]">Domain</span>
            <p className="mt-0.5 font-bold text-[#17131f]">{candidate.domain}</p>
          </div>
          <div>
            <span className="text-[#6f6878]">Duration</span>
            <p className="mt-0.5 font-bold text-[#17131f]">{assessment.durationMinutes} min</p>
          </div>
          <div>
            <span className="text-[#6f6878]">Questions</span>
            <p className="mt-0.5 font-bold text-[#17131f]">
              {assessment.questionIds.length || assessment.totalQuestions} items
            </p>
          </div>
          <div>
            <span className="text-[#6f6878]">Status</span>
            <p className="mt-0.5 font-bold text-[#671eb8]">
              {blockedByPreviousSubmission
                ? 'Submitted'
                : candidate.retestApproved
                ? 'Retest Approved'
                : 'Ready to Start'}
            </p>
          </div>
        </div>

        {candidate.retestApproved && (
          <div className="rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-4 text-xs text-[#671eb8] font-semibold">
            Retest Permission Approved by HR — Your fresh Round 1 attempt is unlocked (Mandatory
            camera access + locked full-screen required).
          </div>
        )}

        {blockedByPreviousSubmission ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2 text-xs text-emerald-950">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Assessment Already Submitted
            </div>
            <p>
              Your submission is recorded and currently under HR review. Marks are kept
              confidential while HR reviews applications for Round 2. You may safely close this
              page or open your Student Portal.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/student/dashboard')}
                className="rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white"
              >
                Open Student Portal
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/student/dashboard')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-4 py-2.5 text-xs font-bold text-[#514a59] hover:bg-[#f1edf7]"
            >
              <ClipboardList className="h-4 w-4" />
              Go to Student Portal
            </button>
            <button
              type="button"
              onClick={() => navigate(`/student/assessment/${assessment.id}/instructions`)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#7c3aed] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#671eb8]"
            >
              Continue to Test Starting Place
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
