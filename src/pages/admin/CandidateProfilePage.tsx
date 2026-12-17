import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, FileText, Mail, ShieldCheck, Trash2, UserCheck, Video } from 'lucide-react';
import { ConfirmDialog } from '@/components/shared/Modal';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { SelectionStatus } from '@/types/portal';
import { formatDate, formatDateTime, formatTime12 } from '@/utils/format';

const STATUS_OPTIONS: SelectionStatus[] = [
  'Registered',
  'Assessment Scheduled',
  'Round 1 In Progress',
  'Round 1 Completed',
  'Shortlisted',
  'Selected for Round 2',
  'Technical Interview Scheduled',
  'HR Interview Scheduled',
  'Final Selected',
  'On Hold',
  'Rejected',
];

export const CandidateProfilePage: React.FC<{ roleScope?: 'admin' | 'hr' }> = ({
  roleScope = 'admin',
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const baseRoute = roleScope === 'hr' ? '/hr' : '/admin';
  const {
    state,
    updateCandidateStatus,
    deleteCandidate,
    generateManualEmailPreview,
    addCandidateNote,
  } = usePortal();

  const candidate = state.candidates.find((c) => c.id === id);
  const student = candidate
    ? state.students.find((s) => s.id === candidate.studentId)
    : undefined;
  const assignedHr = candidate
    ? state.staffUsers.find((u) => u.id === candidate.assignedHrId)
    : undefined;

  const [selectedTemplateId, setSelectedTemplateId] = useState(
    state.emailTemplates[4]?.id ?? state.emailTemplates[0]?.id ?? ''
  );
  const [noteInput, setNoteInput] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const timeline = useMemo(
    () =>
      candidate ? state.activities.filter((a) => a.candidateId === candidate.id) : [],
    [candidate, state.activities]
  );

  const evaluations = useMemo(
    () =>
      candidate ? state.evaluations.filter((e) => e.candidateId === candidate.id) : [],
    [candidate, state.evaluations]
  );

  const candidateInterviews = useMemo(
    () =>
      candidate ? state.interviews.filter((i) => i.candidateId === candidate.id) : [],
    [candidate, state.interviews]
  );

  if (!candidate || !student) {
    return (
      <EmptyState
        title="Candidate record not found"
        description="The requested candidate ID does not exist in the current demonstration dataset."
        action={
          <button
            type="button"
            onClick={() => navigate(`${baseRoute}/candidates`)}
            className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white"
          >
            Return to Candidates
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={student.fullName}
        subtitle={`${candidate.applicationId} · ${candidate.domain} · ${candidate.campaignName}`}
        breadcrumbs={[
          { label: roleScope === 'hr' ? 'HR' : 'Admin', to: `${baseRoute}/dashboard` },
          { label: 'Candidates', to: `${baseRoute}/candidates` },
          { label: candidate.applicationId },
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate(`${baseRoute}/candidates`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-bold text-[#514a59]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              onClick={() => updateCandidateStatus(candidate.id, 'Selected for Round 2')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              <UserCheck className="h-4 w-4" />
              Select for Round 2
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
              Delete Student
            </button>
          </>
        }
      />

      {/* Top Decision Strip */}
      <div className="flex flex-col gap-4 rounded-xl border border-[#eae6f0] bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge label={candidate.selectionStatus} dot />
          <StatusBadge label={`Round: ${candidate.currentRound}`} tone="neutral" />
          <StatusBadge label={`Final: ${candidate.finalDecision}`} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="profile-status-select" className="text-xs font-bold text-[#514a59]">
            Update Decision:
          </label>
          <select
            id="profile-status-select"
            value={candidate.selectionStatus}
            onChange={(e) =>
              updateCandidateStatus(candidate.id, e.target.value as SelectionStatus)
            }
            className="rounded-lg border border-[#ded5e9] bg-[#faf9fc] px-3 py-1.5 text-xs font-bold text-[#17131f]"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main 3-Column Information Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Personal Info */}
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#17131f] border-b border-[#eae6f0] pb-2">
            Personal Information
          </h2>
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[#6f6878]">Full Name</dt>
              <dd className="font-semibold text-[#17131f]">{student.fullName}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#6f6878]">Email</dt>
              <dd className="font-semibold text-[#17131f]">{student.email}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#6f6878]">Phone</dt>
              <dd className="font-semibold text-[#17131f]">{student.phone}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#6f6878]">College</dt>
              <dd className="font-semibold text-[#17131f] text-right">{student.college}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#6f6878]">Degree &amp; Dept</dt>
              <dd className="font-semibold text-[#17131f] text-right">
                {student.degree} · {student.department}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#6f6878]">Academic / Grad Year</dt>
              <dd className="font-semibold text-[#17131f]">
                {student.academicYear} ({student.graduationYear})
              </dd>
            </div>
            <div className="pt-1">
              <dt className="text-[#6f6878] mb-1.5">Skills</dt>
              <dd className="flex flex-wrap gap-1.5">
                {student.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md border border-[#e2dce9] bg-[#faf7ff] px-2 py-0.5 text-[11px] font-semibold text-[#671eb8]"
                  >
                    {skill}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
        </section>

        {/* Application & Assessment Info */}
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[#17131f] border-b border-[#eae6f0] pb-2">
              Application Information
            </h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#6f6878]">Application ID</dt>
                <dd className="font-mono font-bold text-[#671eb8]">{candidate.applicationId}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#6f6878]">Registration Date</dt>
                <dd className="font-semibold">{formatDate(candidate.registrationDate)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#6f6878]">Campaign</dt>
                <dd className="font-semibold text-right">{candidate.campaignName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#6f6878]">Assigned HR</dt>
                <dd className="font-semibold">{assignedHr?.name ?? 'Unassigned'}</dd>
              </div>
            </dl>
          </div>

          <div>
            <h2 className="text-sm font-bold text-[#17131f] border-b border-[#eae6f0] pb-2">
              Assessment &amp; Evaluation Summary
            </h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#6f6878]">Round 1 Score</dt>
                <dd className="font-bold text-[#17131f]">
                  {candidate.round1Score !== undefined
                    ? `${candidate.round1Score} / ${candidate.round1MaxScore}`
                    : 'Pending'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#6f6878]">Round 1 Completion</dt>
                <dd>
                  <StatusBadge label={candidate.assessmentStatus} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#6f6878]">Round 2 Status</dt>
                <dd>
                  <StatusBadge label={candidate.round2Status} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#6f6878]">Technical Evaluation</dt>
                <dd>
                  <StatusBadge label={candidate.technicalEvaluationStatus} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#6f6878]">HR Evaluation</dt>
                <dd>
                  <StatusBadge label={candidate.hrEvaluationStatus} />
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Documents & Quick Email Preview */}
        <section className="space-y-6">
          <div className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#17131f] border-b border-[#eae6f0] pb-2">
              Documents &amp; Evidence
            </h2>
            <div className="space-y-2.5">
              {candidate.documents.map((doc, idx) => (
                <div
                  key={doc.id || `${doc.name}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-[#7c3aed]" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#17131f] truncate">{doc.name}</p>
                      <p className="text-[11px] text-[#6f6878]">
                        {doc.type ?? 'Resume'} · {doc.sizeLabel ?? 'PDF'}
                      </p>
                    </div>
                  </div>
                  <StatusBadge label={doc.verificationStatus ?? 'Verified'} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#7c3aed]" />
              Generate Email Preview (Demo Mode)
            </h2>
            <select
              aria-label="Select email template"
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-semibold"
            >
              {state.emailTemplates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => generateManualEmailPreview(candidate.id, selectedTemplateId)}
              className="w-full rounded-lg bg-[#130a24] px-3 py-2 text-xs font-bold text-white hover:bg-[#241640]"
            >
              Preview &amp; Log Email (Not Sent)
            </button>
          </div>
        </section>
      </div>

      {/* Activity Timeline + Evaluations + Notes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5">
          <h2 className="text-sm font-bold text-[#17131f] mb-4">Activity Timeline</h2>
          {timeline.length === 0 ? (
            <p className="text-xs text-[#6f6878]">No recorded events yet.</p>
          ) : (
            <div className="space-y-4">
              {timeline.map((act) => (
                <div key={act.id} className="border-l-2 border-[#c4b5fd] pl-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#17131f]">{act.title}</p>
                    <StatusBadge label={act.category} />
                  </div>
                  <p className="mt-1 text-xs text-[#514a59]">{act.description}</p>
                  <p className="mt-1 text-[11px] text-[#81798a]">
                    {act.actor} · {formatDateTime(act.timestamp)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-5">
          <div>
            <h2 className="text-sm font-bold text-[#17131f] mb-3 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#7c3aed]" />
              Round 2 Interviews ({candidateInterviews.length})
            </h2>
            {candidateInterviews.length === 0 ? (
              <p className="text-xs text-[#6f6878]">No Round 2 video interviews scheduled yet.</p>
            ) : (
              <div className="space-y-2.5">
                {candidateInterviews.map((iv) => (
                  <div
                    key={iv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#17131f]">{iv.round}</span>
                        <StatusBadge label={iv.status} dot />
                      </div>
                      <p className="text-[#514a59] mt-0.5">
                        {iv.date} · {formatTime12(iv.time)} IST · Interviewer: {iv.interviewerName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`${baseRoute}/interview-room/${iv.id}`)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#7c3aed] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#671eb8]"
                    >
                      <Video className="h-3.5 w-3.5" />
                      {iv.status === 'Completed' ? 'View Room' : 'Join Room'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[#eae6f0] pt-4">
            <h2 className="text-sm font-bold text-[#17131f] mb-3 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#7c3aed]" />
              Interview Scorecards ({evaluations.length})
            </h2>
            {evaluations.length === 0 ? (
              <p className="text-xs text-[#6f6878]">
                No interview scorecards submitted for this candidate yet.
              </p>
            ) : (
              <div className="space-y-3">
                {evaluations.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3.5 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#17131f]">{ev.round}</span>
                      <StatusBadge label={ev.recommendation} />
                    </div>
                    <p className="text-[#514a59]">
                      Average Score: <strong className="text-[#671eb8]">{ev.averageScore}/10</strong>{' '}
                      · By {ev.evaluatorName}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] text-[#514a59]">
                      <span>Technical: <strong>{ev.scores.technicalKnowledge}/10</strong></span>
                      <span>Problem Solving: <strong>{ev.scores.problemSolving}/10</strong></span>
                      <span>Communication: <strong>{ev.scores.communication}/10</strong></span>
                      <span>Project Depth: <strong>{ev.scores.projectUnderstanding}/10</strong></span>
                      <span>Domain Fit: <strong>{ev.scores.domainKnowledge}/10</strong></span>
                      <span>Confidence: <strong>{ev.scores.confidenceClarity}/10</strong></span>
                    </div>
                    <p className="text-[#514a59] italic">&ldquo;{ev.remarks}&rdquo;</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[#eae6f0] pt-4 space-y-2">
            <h3 className="text-xs font-bold text-[#17131f]">Internal Reviewer Notes</h3>
            <div className="flex gap-2">
              <input
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add observation..."
                className="flex-1 rounded-lg border border-[#ded5e9] px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!noteInput.trim()) return;
                  addCandidateNote(candidate.id, noteInput);
                  setNoteInput('');
                }}
                className="rounded-lg bg-[#7c3aed] px-3 py-1.5 text-xs font-bold text-white"
              >
                Add Note
              </button>
            </div>
            <ul className="space-y-1.5">
              {candidate.notes.map((n, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-[#eae6f0] bg-[#faf9fc] px-3 py-2 text-xs text-[#514a59]"
                >
                  {n}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onCancel={() => {
          if (!deletingBusy) setConfirmDeleteOpen(false);
        }}
        onConfirm={async () => {
          if (deletingBusy) return;
          setDeletingBusy(true);
          try {
            await deleteCandidate(candidate.id, student.fullName);
            setConfirmDeleteOpen(false);
            navigate(`${baseRoute}/candidates`);
          } finally {
            setDeletingBusy(false);
          }
        }}
        title="Delete Student Record"
        message={`Permanently delete ${student.fullName} (${candidate.applicationId})? This deletes all test attempts, interview schedules, and logs from the database.`}
        confirmLabel={deletingBusy ? 'Deleting...' : 'Delete Permanently'}
        destructive
      />
    </div>
  );
};
