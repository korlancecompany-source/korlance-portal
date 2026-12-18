import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileText,
  HelpCircle,
  Lock,
  Mail,
  MapPin,
  Play,
  ShieldAlert,
  Unlock,
  User,
  Video,
} from 'lucide-react';
import { BRAND } from '@/assets/brand/brandConfig';
import { MetricCard } from '@/components/shared/MetricCard';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { resolveCourseConfig } from '@/data/mock/courseCatalog';
import { formatDate, formatDateTime, formatTime12 } from '@/utils/format';

function useCurrentStudentData() {
  const { state } = usePortal();
  const student =
    state.students.find((s) => s.id === state.activeDemoStudentId) ?? state.students[0];
  const candidate = state.candidates.find((c) => c.studentId === student.id);
  const results = state.results.filter((r) => r.studentId === student.id);
  const interviews = candidate
    ? state.interviews.filter((i) => i.candidateId === candidate.id)
    : [];
  const activities = candidate
    ? state.activities.filter((a) => a.candidateId === candidate.id)
    : [];
  const emails = candidate
    ? state.communicationLogs.filter((l) => l.candidateId === candidate.id)
    : [];
  return { student, candidate, results, interviews, activities, emails };
}

export const StudentDashboardPage: React.FC = () => {
  const { state } = usePortal();
  const navigate = useNavigate();
  const { student, candidate, results, interviews, activities, emails } =
    useCurrentStudentData();

  const studentCourse = resolveCourseConfig(student.interestedDomain, state.courses);
  const domainAssessments = state.assessments.filter(
    (a) => resolveCourseConfig(a.domain, state.courses).id === studentCourse.id
  );
  const matchingAssessments = domainAssessments.filter(
    (a) => a.status === 'Active' || a.status === 'Scheduled'
  );
  const round1Assessment = matchingAssessments[0] ?? domainAssessments[0];
  const retestApproved = Boolean(candidate?.retestApproved);
  const round1Submitted =
    !retestApproved &&
    (Boolean(
      round1Assessment &&
        results.some((r) => r.assessmentId === round1Assessment.id)
    ) ||
      candidate?.assessmentStatus === 'Submitted' ||
      candidate?.assessmentStatus === 'Evaluated');

  const round2Unlocked = Boolean(candidate?.round2Unlocked);
  const nextInterview = interviews.find((i) => i.status === 'Scheduled') ?? interviews[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${student.fullName}`}
        subtitle={`Application ${candidate?.applicationId ?? '—'} · ${student.interestedDomain} Track · Two-Round Assessment Journey`}
        breadcrumbs={[{ label: 'Student Portal' }, { label: 'Round 1 & Round 2' }]}
      />

      {/* Primary Two-Round Journey Cards: Round 1 & Round 2 (Locked until HR unlocks) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* ROUND 1 CARD */}
        <section className="flex flex-col justify-between rounded-2xl border-2 border-[#c4b5fd] bg-white p-6 space-y-5 shadow-xs">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#faf7ff] border border-[#c4b5fd] px-3 py-1 text-xs font-extrabold text-[#671eb8]">
                ROUND 1 · ONLINE ASSESSMENT &amp; CODING
              </span>
              <StatusBadge
                label={
                  retestApproved
                    ? 'Retest Approved by HR'
                    : round1Submitted
                    ? 'Submitted · Under HR Review'
                    : round1Assessment?.status === 'Draft'
                    ? 'Draft · Not Published'
                    : round1Assessment?.status === 'Completed'
                    ? 'Assessment Closed'
                    : round1Assessment
                    ? 'Ready to Start'
                    : 'Not Assigned'
                }
                tone={
                  round1Submitted
                    ? 'success'
                    : round1Assessment?.status === 'Draft' ||
                      round1Assessment?.status === 'Completed' ||
                      !round1Assessment
                    ? 'warning'
                    : 'violet'
                }
                dot
              />
            </div>

            {round1Assessment ? (
              <div className="space-y-2">
                <h2 className="text-lg font-extrabold text-[#17131f]">
                  {round1Assessment.title}
                </h2>
                <p className="text-xs text-[#514a59] leading-relaxed">
                  {round1Assessment.description}
                </p>
                <div className="flex flex-wrap gap-2 pt-1 text-xs font-semibold text-[#514a59]">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#faf9fc] border border-[#eae6f0] px-2.5 py-1">
                    <Clock className="h-3.5 w-3.5 text-[#7c3aed]" />
                    {round1Assessment.durationMinutes} min
                  </span>
                  <span className="rounded-md bg-[#faf9fc] border border-[#eae6f0] px-2.5 py-1">
                    {studentCourse.programmingEnabled
                      ? '20 QnA + 1 Multi-Language Coding'
                      : '30 QnA (MCQ Only)'}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#6f6878]">No Round 1 test assigned yet.</p>
            )}
          </div>

          {round1Submitted ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950 space-y-1.5">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Round 1 Completed &amp; Submitted
              </div>
              <p className="text-emerald-800 leading-relaxed">
                Your responses have been sent to HR for review. Marks are kept internal while HR
                decides Round 2 selection.
              </p>
            </div>
          ) : (
            round1Assessment &&
            (round1Assessment.status === 'Draft' || round1Assessment.status === 'Completed' ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 font-semibold">
                {round1Assessment.status === 'Draft'
                  ? 'Round 1 Assessment is currently in Draft mode (not yet published by Admin).'
                  : 'Round 1 Assessment window is currently marked Completed / Closed.'}
              </div>
            ) : (
              <button
                type="button"
                onClick={() =>
                  navigate(`/student/assessment/${round1Assessment.id}/instructions`)
                }
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7c3aed] px-5 py-3 text-sm font-bold text-white hover:bg-[#671eb8]"
              >
                <Play className="h-4 w-4" />
                {retestApproved ? 'Start Approved Round 1 Retest' : 'Start Round 1 Assessment'}
              </button>
            ))
          )}
        </section>

        {/* ROUND 2 CARD (LOCKED UNTIL HR UNLOCKS) */}
        <section
          className={`flex flex-col justify-between rounded-2xl border-2 p-6 space-y-5 ${
            round2Unlocked
              ? 'border-emerald-300 bg-white shadow-xs'
              : 'border-dashed border-[#ded5e9] bg-[#faf9fc]'
          }`}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${
                  round2Unlocked
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {round2Unlocked ? (
                  <Unlock className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                ROUND 2 · LIVE HR VIDEO INTERVIEW
              </span>
              <StatusBadge
                label={round2Unlocked ? 'Unlocked by HR' : 'Locked'}
                tone={round2Unlocked ? 'success' : 'warning'}
                dot
              />
            </div>

            {!round2Unlocked ? (
              <div className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-2.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#17131f] text-sm">
                  <Lock className="h-4 w-4 text-amber-600" />
                  Round 2 Is Currently Locked
                </div>
                <p className="text-[#514a59] leading-relaxed">
                  Complete Round 1 first. Once HR reviews your Round 1 performance and unlocks
                  Round 2, your interview schedule (date &amp; 12-hour AM/PM time) and Video Call button
                  will unlock here automatically.
                </p>
              </div>
            ) : nextInterview ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5 text-xs">
                <p className="text-sm font-extrabold text-[#17131f]">
                  {nextInterview.round} Scheduled
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-[#514a59]">
                  <div>
                    <span className="text-[#6f6878]">Date:</span>{' '}
                    <strong className="text-[#17131f]">{nextInterview.date}</strong>
                  </div>
                  <div>
                    <span className="text-[#6f6878]">Time (12h AM/PM):</span>{' '}
                    <strong className="font-mono text-[#671eb8]">
                      {formatTime12(nextInterview.time)} IST
                    </strong>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#6f6878]">Interviewer:</span>{' '}
                    <strong className="text-[#17131f]">{nextInterview.interviewerName}</strong>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-4 space-y-1.5 text-xs">
                <p className="font-bold text-[#671eb8]">Round 2 Unlocked by HR!</p>
                <p className="text-[#514a59]">
                  Your Round 2 stage is unlocked. HR is assigning your interview date and 12-hour
                  AM/PM time slot—check back shortly.
                </p>
              </div>
            )}
          </div>

          {!round2Unlocked ? (
            <button
              type="button"
              disabled
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#ded5e9] bg-white px-5 py-3 text-sm font-bold text-[#81798a] cursor-not-allowed"
            >
              <Lock className="h-4 w-4" />
              Locked Until HR Unlocks Round 2
            </button>
          ) : nextInterview ? (
            nextInterview.status === 'Completed' ? (
              <div className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                Round 2 Interview Completed · Under HR Review
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate(`/student/interview-room/${nextInterview.id}`)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <Video className="h-4 w-4" />
                Join Round 2 Video Interview
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => navigate('/student/interviews')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#c4b5fd] bg-[#faf7ff] px-5 py-3 text-sm font-bold text-[#671eb8]"
            >
              <Calendar className="h-4 w-4" />
              Check Interview Schedule
            </button>
          )}
        </section>
      </div>

      {/* Supporting Summary Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Application ID"
          value={candidate?.applicationId ?? '—'}
          helper={student.interestedDomain}
          icon={Award}
          accent="violet"
          onClick={() => navigate('/student/application')}
        />
        <MetricCard
          label="Profile Completion"
          value={`${student.profileCompletion}%`}
          helper="Keep skills & college updated"
          icon={User}
          accent="sky"
          onClick={() => navigate('/student/profile')}
        />
        <MetricCard
          label="Round 1 Status"
          value={round1Submitted ? 'Submitted' : candidate?.assessmentStatus ?? 'Scheduled'}
          helper="Marks reviewed internally by HR"
          icon={ClipboardList}
          accent="emerald"
          onClick={() => navigate('/student/results')}
        />
        <MetricCard
          label="Round 2 Status"
          value={round2Unlocked ? 'Unlocked' : 'Locked'}
          helper={
            round2Unlocked && nextInterview
              ? `${nextInterview.date} · ${formatTime12(nextInterview.time)} IST`
              : 'Waiting for HR unlock'
          }
          icon={round2Unlocked ? Unlock : Lock}
          accent={round2Unlocked ? 'emerald' : 'amber'}
          onClick={() => navigate('/student/interviews')}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Notifications / Email Invite Links */}
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#7c3aed]" />
            HR Messages &amp; Direct Links ({emails.length})
          </h3>
          {emails.length === 0 ? (
            <p className="text-xs text-[#6f6878]">No messages received yet.</p>
          ) : (
            <div className="space-y-2.5">
              {emails.slice(0, 4).map((em) => (
                <div
                  key={em.id}
                  className="rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#17131f]">{em.templateName}</span>
                    <StatusBadge label="DEMO PREVIEW" tone="warning" />
                  </div>
                  <p className="text-[#514a59]">{em.subject}</p>
                  {em.actionLink && (
                    <button
                      type="button"
                      onClick={() => navigate(em.actionLink!)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#7c3aed] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#671eb8]"
                    >
                      <Play className="h-3 w-3" />
                      {em.actionLabel ?? 'Open Portal Link'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Activities (internal HR marks & scorecards redacted) */}
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#17131f]">My Activity Timeline (12h AM/PM)</h2>
          {activities.filter((a) => a.type !== 'EVALUATION_SUBMITTED').length === 0 ? (
            <p className="text-xs text-[#6f6878]">No activities recorded yet.</p>
          ) : (
            <div className="space-y-3.5">
              {activities
                .filter((a) => a.type !== 'EVALUATION_SUBMITTED')
                .slice(0, 6)
                .map((act) => (
                  <div key={act.id} className="border-l-2 border-[#c4b5fd] pl-3.5 text-xs">
                    <p className="font-bold text-[#17131f]">{act.title}</p>
                    <p className="text-[#514a59] mt-0.5">
                      {act.description.replace(
                        /\s*Demo score:[^.]*\./gi,
                        ' Marks held confidentially for HR review.'
                      )}
                    </p>
                    <p className="text-[11px] text-[#81798a] mt-0.5 font-mono">
                      {formatDateTime(act.timestamp)}
                    </p>
                  </div>
                ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export const StudentProfilePage: React.FC = () => {
  const { updateStudentProfile } = usePortal();
  const { student } = useCurrentStudentData();

  const [fullName, setFullName] = useState(student.fullName);
  const [email, setEmail] = useState(student.email);
  const [phone, setPhone] = useState(student.phone);
  const [college, setCollege] = useState(student.college);
  const [degree, setDegree] = useState(student.degree);
  const [department, setDepartment] = useState(student.department);
  const [academicYear, setAcademicYear] = useState(student.academicYear);
  const [graduationYear, setGraduationYear] = useState(student.graduationYear);
  const [interestedDomain, setInterestedDomain] = useState(student.interestedDomain);
  const [skillsText, setSkillsText] = useState(student.skills.join(', '));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateStudentProfile(student.id, {
      fullName,
      email,
      phone,
      college,
      degree,
      department,
      academicYear,
      graduationYear,
      interestedDomain,
      skills: skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="My Student Profile"
        subtitle="Update your academic details, domain interest, and skills in demonstration mode."
        breadcrumbs={[{ label: 'Student', to: '/student/dashboard' }, { label: 'Profile' }]}
      />

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-4 text-xs"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Selected Domain</label>
            <select
              value={interestedDomain}
              onChange={(e) => setInterestedDomain(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-sm"
            >
              {BRAND.domains.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-[#514a59] mb-1">College / University</label>
            <input
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Degree</label>
            <input
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Department</label>
            <input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Year of Study</label>
            <input
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Graduation Year</label>
            <input
              type="number"
              value={graduationYear}
              onChange={(e) => setGraduationYear(Number(e.target.value))}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-[#514a59] mb-1">Skills (comma-separated)</label>
            <input
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-[#7c3aed] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#671eb8]"
        >
          Save Profile Changes
        </button>
      </form>
    </div>
  );
};

export const StudentApplicationPage: React.FC = () => {
  const { student, candidate } = useCurrentStudentData();

  if (!candidate) return null;

  const stages = [
    'Application Review',
    'Round 1 Assessment',
    'Round 2 Selection',
    'Technical Interview',
    'HR Interview',
    'Final Offer / Onboarding',
  ];
  const currentIdx = Math.max(0, stages.indexOf(candidate.currentRound));

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Application & Progress"
        subtitle={`${candidate.applicationId} · ${candidate.campaignName}`}
        breadcrumbs={[{ label: 'Student', to: '/student/dashboard' }, { label: 'Application' }]}
      />

      <section className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#17131f]">Review Progress</h2>
            <p className="text-xs text-[#6f6878]">
              Applied on {formatDate(candidate.registrationDate)} · Domain: {candidate.domain}
            </p>
          </div>
          <StatusBadge label={candidate.selectionStatus} dot />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
          {stages.map((st, idx) => {
            const done = idx < currentIdx;
            const current = idx === currentIdx;
            return (
              <div
                key={st}
                className={`rounded-xl border p-3 text-xs ${
                  current
                    ? 'border-[#7c3aed] bg-[#faf7ff] text-[#671eb8]'
                    : done
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-[#eae6f0] bg-[#faf9fc] text-[#81798a]'
                }`}
              >
                <p className="font-bold text-[10px] uppercase">Stage {idx + 1}</p>
                <p className="mt-1 font-bold leading-snug">{st}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-[#17131f]">Application Summary</h2>
          <p>
            <strong>Applicant:</strong> {student.fullName}
          </p>
          <p>
            <strong>Campaign:</strong> {candidate.campaignName}
          </p>
          <p>
            <strong>Current Round:</strong> {candidate.currentRound}
          </p>
          <p>
            <strong>Round 2 Status:</strong> {candidate.round2Status}
          </p>
          <p>
            <strong>Final Decision:</strong> {candidate.finalDecision}
          </p>
        </section>

        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#17131f]">Submitted Documents</h2>
          {candidate.documents.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3 text-xs"
            >
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#7c3aed]" />
                <div>
                  <p className="font-bold text-[#17131f]">{doc.name}</p>
                  <p className="text-[#6f6878]">
                    {doc.type} · {doc.sizeLabel}
                  </p>
                </div>
              </div>
              <StatusBadge label={doc.verificationStatus} />
            </div>
          ))}
        </section>
      </div>
    </div>
  );
};

export const StudentAssessmentsPage: React.FC = () => {
  const { state } = usePortal();
  const navigate = useNavigate();
  const { student, candidate } = useCurrentStudentData();

  const sortedAssessments = useMemo(() => {
    return [...state.assessments].sort((a, b) => {
      const aMatch = a.domain === student.interestedDomain ? 0 : 1;
      const bMatch = b.domain === student.interestedDomain ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [state.assessments, student.interestedDomain]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Assessments"
        subtitle="Review assessment windows, instructions, and launch active tests in demonstration mode."
        breadcrumbs={[{ label: 'Student', to: '/student/dashboard' }, { label: 'Assessments' }]}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {sortedAssessments.map((asm) => {
          const attempt = state.attempts.find(
            (a) => a.assessmentId === asm.id && a.studentId === student.id
          );
          const result = state.results.find(
            (r) => r.assessmentId === asm.id && r.studentId === student.id
          );
          const canStart =
            (asm.status === 'Active' || asm.status === 'Scheduled') &&
            (!result || Boolean(candidate?.retestApproved));

          return (
            <div
              key={asm.id}
              className="flex flex-col justify-between rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#671eb8]">
                      {asm.domain} · {asm.round}
                    </span>
                    <h3 className="mt-1 text-base font-bold text-[#17131f]">{asm.title}</h3>
                  </div>
                  <StatusBadge
                    label={
                      result
                        ? 'Completed'
                        : attempt?.status === 'In Progress'
                        ? 'In Progress'
                        : asm.status
                    }
                    dot
                  />
                </div>
                <p className="mt-2 text-xs text-[#514a59]">{asm.description}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-[#514a59]">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#faf9fc] border border-[#eae6f0] px-2.5 py-1">
                    <Clock className="h-3.5 w-3.5 text-[#7c3aed]" />
                    {asm.durationMinutes} min
                  </span>
                  <span className="rounded-md bg-[#faf9fc] border border-[#eae6f0] px-2.5 py-1">
                    {asm.questionIds.length || asm.totalQuestions} Questions · {asm.totalMarks} Marks
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#eae6f0] pt-4 text-xs">
                <span className="text-[#6f6878]">
                  Window: {asm.startDate} to {asm.endDate}
                </span>
                {result && !candidate?.retestApproved ? (
                  <button
                    type="button"
                    onClick={() => navigate('/student/results')}
                    className="rounded-lg border border-[#ded5e9] px-3.5 py-1.5 font-bold text-[#671eb8] hover:bg-[#faf7ff]"
                  >
                    Submitted · View Status
                  </button>
                ) : canStart ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/student/assessment/${asm.id}/instructions`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white hover:bg-[#671eb8]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {candidate?.retestApproved
                      ? 'Start Approved Retest'
                      : attempt?.status === 'In Progress'
                      ? 'Resume Assessment'
                      : 'Start Assessment'}
                  </button>
                ) : (
                  <StatusBadge
                    label={asm.status === 'Completed' ? 'Assessment Closed' : 'Draft / Not Open'}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const StudentResultsPage: React.FC = () => {
  const { candidate, results } = useCurrentStudentData();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Submission & Review Status"
        subtitle="Track assessment submission confirmation and HR review progress."
        breadcrumbs={[{ label: 'Student', to: '/student/dashboard' }, { label: 'Results' }]}
      />

      <div className="flex items-center gap-2.5 rounded-xl border border-[#c4b5fd] bg-[#faf7ff] px-4 py-3 text-xs text-[#671eb8]">
        <ShieldAlert className="h-4 w-4 shrink-0 text-[#7c3aed]" />
        <span>
          <strong>Evaluation Policy:</strong> Assessment marks are reviewed confidentially by
          KORLANCE HR and are not published to students. HR will update your selection stage and
          share a Round 2 interview link if shortlisted.
        </span>
      </div>

      {results.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#ded5e9] bg-white p-10 text-center text-xs text-[#6f6878]">
          No completed assessments yet. Launch your assigned assessment from the Assessments tab.
        </div>
      ) : (
        <div className="space-y-4">
          {results.map((res) => (
            <div
              key={res.id}
              className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase text-[#671eb8]">
                    {res.round}
                  </span>
                  <h3 className="text-base font-bold text-[#17131f]">{res.assessmentTitle}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge label="Submitted" tone="success" />
                  <StatusBadge
                    label={candidate?.selectionStatus ?? 'Under HR Review'}
                    tone="violet"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-lg bg-[#faf9fc] border border-[#eae6f0] p-3 text-xs">
                <div>
                  <span className="text-[#6f6878]">Submission Recorded</span>
                  <p className="font-semibold text-[#17131f]">{formatDateTime(res.evaluatedAt)}</p>
                </div>
                <div>
                  <span className="text-[#6f6878]">Review Status</span>
                  <p className="font-semibold text-[#671eb8]">
                    {(candidate?.selectionStatus === 'Selected for Round 2' ||
                      candidate?.selectionStatus === 'Shortlisted' ||
                      candidate?.selectionStatus === 'HR Interview Scheduled' ||
                      candidate?.selectionStatus === 'Technical Interview Scheduled' ||
                      (candidate?.selectionStatus as string) === 'Interview Scheduled' ||
                      candidate?.selectionStatus === 'Final Selected' ||
                      candidate?.round2Status === 'Completed') &&
                    candidate?.selectionStatus
                      ? `Progressed: ${candidate.selectionStatus}`
                      : 'Marks under internal HR review'}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const StudentInterviewsPage: React.FC = () => {
  const navigate = useNavigate();
  const { candidate, interviews } = useCurrentStudentData();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Round 2 · Video Interview"
        subtitle="Round 2 unlocks after you complete Round 1 and HR unlocks your interview schedule."
        breadcrumbs={[{ label: 'Student', to: '/student/dashboard' }, { label: 'Round 2 Interview' }]}
      />

      {!candidate?.round2Unlocked ? (
        <div className="rounded-2xl border-2 border-dashed border-[#ded5e9] bg-white p-10 text-center space-y-3 max-w-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 border border-amber-200 text-amber-700">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-base font-extrabold text-[#17131f]">Round 2 Is Locked</h2>
          <p className="text-xs text-[#514a59] leading-relaxed">
            Once you submit Round 1 and HR reviews your assessment, HR will unlock Round 2 and
            publish your interview date &amp; 12-hour AM/PM time slot here.
          </p>
        </div>
      ) : interviews.length === 0 ? (
        <div className="rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-8 text-center text-xs text-[#671eb8] space-y-2">
          <Unlock className="mx-auto h-6 w-6 text-emerald-600" />
          <p className="font-bold text-sm text-[#17131f]">Round 2 Unlocked by HR!</p>
          <p className="text-[#514a59]">
            HR is finalizing your 12-hour AM/PM interview schedule. Your date, time, and video call
            button will appear here shortly.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {interviews.map((iv) => (
            <div
              key={iv.id}
              className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#17131f]">
                  {iv.round} · {iv.domain}
                </h3>
                <StatusBadge label={iv.status} dot />
              </div>
              <p className="text-[#514a59]">
                <strong>Date &amp; Time (12h):</strong> {iv.date} ·{' '}
                <strong className="font-mono text-[#671eb8]">
                  {formatTime12(iv.time)} IST
                </strong>{' '}
                · <strong>Interviewer:</strong> {iv.interviewerName}
              </p>
              <p className="text-[#6f6878]">
                <strong>Instructions:</strong> Join the in-portal video room on time, enable your
                camera &amp; microphone, and be ready to discuss your practical project work.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eae6f0] pt-3">
                <span className="font-mono text-[11px] text-[#671eb8]">Room ID: {iv.id}</span>
                {iv.status === 'Completed' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Interview Completed · Under HR Final Review
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate(`/student/interview-room/${iv.id}`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white hover:bg-[#671eb8]"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Join Video Interview Room
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const StudentDocumentsPage: React.FC = () => {
  const { pushToast } = usePortal();
  const { student, candidate } = useCurrentStudentData();

  const downloadDemoSummary = () => {
    const content = `KORLANCE – FRONTEND DEMO APPLICATION SUMMARY\nNotice: This is a demonstration placeholder file, not an official offer letter or certificate.\n\nStudent: ${student.fullName}\nApplication ID: ${candidate?.applicationId ?? '—'}\nDomain: ${student.interestedDomain}\nSelection Status: ${candidate?.selectionStatus ?? '—'}\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${candidate?.applicationId ?? 'korlance'}-demo-summary.txt`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'Demo summary downloaded', variant: 'info' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents & Placeholders"
        subtitle="View submitted documents and placeholder containers for future offer or completion records."
        breadcrumbs={[{ label: 'Student', to: '/student/dashboard' }, { label: 'Documents' }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm text-[#17131f]">Submitted Resume</span>
            <StatusBadge label="Demo File" tone="info" />
          </div>
          <p className="text-[#514a59]">
            {candidate?.documents[0]?.name ?? `${student.fullName}_Resume_Demo.pdf`}
          </p>
          <button
            type="button"
            onClick={downloadDemoSummary}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] px-3 py-1.5 font-bold text-[#17131f] hover:bg-[#f1edf7]"
          >
            <Download className="h-3.5 w-3.5 text-[#7c3aed]" />
            Download Demo Summary
          </button>
        </div>

        <div className="rounded-xl border border-dashed border-[#ded5e9] bg-white p-5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm text-[#17131f]">Offer Letter Placeholder</span>
            <StatusBadge label="Placeholder" />
          </div>
          <p className="text-[#6f6878]">
            Official offer terms and batch dates are issued directly by KORLANCE HR after final
            selection. No fake offer documents are generated in demo mode.
          </p>
        </div>

        <div className="rounded-xl border border-dashed border-[#ded5e9] bg-white p-5 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm text-[#17131f]">Sprint Certificate Placeholder</span>
            <StatusBadge label="Placeholder" />
          </div>
          <p className="text-[#6f6878]">
            Available only after verified program completion and portfolio review.
          </p>
        </div>
      </div>
    </div>
  );
};

export const StudentSupportPage: React.FC = () => {
  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Support & Examination Guidelines"
        subtitle="Guidance for assessments, browser camera checks, and reaching the KORLANCE team."
        breadcrumbs={[{ label: 'Student', to: '/student/dashboard' }, { label: 'Support' }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[#7c3aed]" />
            Assessment &amp; Camera FAQ
          </h2>
          <p className="text-[#514a59] leading-relaxed">
            <strong>Does KORLANCE record my webcam in this portal?</strong> No. The local webcam
            check verifies device permission inside your browser only. No frames or video are
            recorded or uploaded.
          </p>
          <p className="text-[#514a59] leading-relaxed">
            <strong>What happens if I refresh during a demo test?</strong> Responses and remaining
            time are persisted in your browser&apos;s localStorage while the prototype runs.
          </p>
        </div>

        <div className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#7c3aed]" />
            Contact &amp; Offices
          </h2>
          <p className="text-[#514a59]">
            Email:{' '}
            <a href={`mailto:${BRAND.email}`} className="font-bold text-[#7c3aed] underline">
              {BRAND.email}
            </a>
          </p>
          {BRAND.offices.map((o) => (
            <div key={o.city} className="flex items-start gap-2 text-[#514a59]">
              <MapPin className="h-4 w-4 shrink-0 text-[#7c3aed] mt-0.5" />
              <div>
                <p className="font-bold text-[#17131f]">{o.label}</p>
                <p>{o.address}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
