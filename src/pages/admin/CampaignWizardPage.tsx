import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from 'lucide-react';
import { BRAND } from '@/assets/brand/brandConfig';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { CampaignRoundConfig } from '@/types/portal';
import { generateId } from '@/utils/format';

const STEPS = [
  'General Info',
  'Student Eligibility',
  'Assessment Config',
  'Communication',
  'Review & Publish',
];

export const CampaignWizardPage: React.FC = () => {
  const { createCampaign, pushToast } = usePortal();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState('Technology Studio');
  const [domain, setDomain] = useState<string>(BRAND.domains[0]);
  const [referenceId, setReferenceId] = useState(
    `CMP-2026-${Math.floor(100 + Math.random() * 899)}`
  );
  const [registrationStart, setRegistrationStart] = useState('2026-12-12');
  const [registrationEnd, setRegistrationEnd] = useState('2027-01-15');

  const [qualifications, setQualifications] = useState('B.Tech, B.E., MCA');
  const [departments, setDepartments] = useState('Computer Science, Information Technology');
  const [academicYears, setAcademicYears] = useState('3rd Year, 4th Year');
  const [graduationYears, setGraduationYears] = useState('2027, 2028');
  const [requiredSkills, setRequiredSkills] = useState('Python, Problem Solving, Git');

  const [rounds, setRounds] = useState<CampaignRoundConfig[]>([
    {
      id: generateId('rnd'),
      name: 'Round 1 Screening Assessment',
      durationMinutes: 30,
      totalQuestions: 10,
      maxMarks: 40,
      passingPercentage: 60,
      scheduledDate: '2026-12-20',
    },
  ]);

  const [sendRegistrationConfirmation, setSendRegistrationConfirmation] = useState(true);
  const [sendTestInvitation, setSendTestInvitation] = useState(true);
  const [reminderHoursBefore, setReminderHoursBefore] = useState(24);
  const [notifyHrOnSubmission, setNotifyHrOnSubmission] = useState(true);

  const validateCurrentStep = (): boolean => {
    if (step === 0) {
      if (!name.trim() || !description.trim() || !referenceId.trim()) {
        pushToast({
          title: 'Missing required fields',
          description: 'Please enter a campaign name, reference ID, and description.',
          variant: 'warning',
        });
        return false;
      }
    }
    if (step === 2 && rounds.length === 0) {
      pushToast({
        title: 'Add at least one round',
        description: 'A campaign requires at least one assessment or review round.',
        variant: 'warning',
      });
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSave = (status: 'Draft' | 'Active') => {
    if (!name.trim()) {
      setStep(0);
      pushToast({ title: 'Campaign name is required', variant: 'error' });
      return;
    }

    createCampaign({
      name: name.trim(),
      description: description.trim() || 'Practical sprint campaign created in demo mode.',
      department,
      domain,
      referenceId: referenceId.trim(),
      registrationStart,
      registrationEnd,
      status,
      eligibility: {
        qualifications: qualifications.split(',').map((s) => s.trim()).filter(Boolean),
        departments: departments.split(',').map((s) => s.trim()).filter(Boolean),
        academicYears: academicYears.split(',').map((s) => s.trim()).filter(Boolean),
        graduationYears: graduationYears
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => !Number.isNaN(n)),
        requiredSkills: requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
      },
      rounds,
      communication: {
        sendRegistrationConfirmation,
        sendTestInvitation,
        reminderHoursBefore,
        notifyHrOnSubmission,
      },
    });
    navigate('/admin/campaigns');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Campaign Creation Wizard"
        subtitle="Configure eligibility, multi-round schedules, and automated communication previews."
        breadcrumbs={[
          { label: 'Admin', to: '/admin/dashboard' },
          { label: 'Campaigns', to: '/admin/campaigns' },
          { label: 'New Campaign' },
        ]}
        actions={
          <button
            type="button"
            onClick={() => navigate('/admin/campaigns')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-bold text-[#514a59]"
          >
            <ArrowLeft className="h-4 w-4" />
            Cancel
          </button>
        }
      />

      {/* Step Indicator */}
      <div className="rounded-xl border border-[#eae6f0] bg-white p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STEPS.map((label, idx) => {
            const active = idx === step;
            const done = idx < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => idx <= step && setStep(idx)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#7c3aed] text-white'
                    : done
                    ? 'bg-[#faf7ff] text-[#671eb8] border border-[#c4b5fd]'
                    : 'bg-[#faf9fc] text-[#81798a]'
                }`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-[11px]">
                  {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Body */}
      <div className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-5">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#17131f]">Step 1: General Information</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Campaign Name *
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Spring 2027 Practical Full Stack Sprint"
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Campaign Reference ID *
                </label>
                <input
                  value={referenceId}
                  onChange={(e) => setReferenceId(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Department
                </label>
                <input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Internship / Program Domain
                </label>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-sm"
                >
                  {BRAND.domains.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-[#514a59] mb-1">
                    Reg. Start
                  </label>
                  <input
                    type="date"
                    value={registrationStart}
                    onChange={(e) => setRegistrationStart(e.target.value)}
                    className="w-full rounded-lg border border-[#ded5e9] px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#514a59] mb-1">Reg. End</label>
                  <input
                    type="date"
                    value={registrationEnd}
                    onChange={(e) => setRegistrationEnd(e.target.value)}
                    className="w-full rounded-lg border border-[#ded5e9] px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Description *
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe cohort goals, portfolio deliverables, and evaluation expectations..."
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#17131f]">Step 2: Student Eligibility</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Qualifications (comma-separated)
                </label>
                <input
                  value={qualifications}
                  onChange={(e) => setQualifications(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Departments (comma-separated)
                </label>
                <input
                  value={departments}
                  onChange={(e) => setDepartments(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Academic Years
                </label>
                <input
                  value={academicYears}
                  onChange={(e) => setAcademicYears(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Graduation Years
                </label>
                <input
                  value={graduationYears}
                  onChange={(e) => setGraduationYears(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Required Starting Skills
                </label>
                <input
                  value={requiredSkills}
                  onChange={(e) => setRequiredSkills(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#17131f]">
                Step 3: Assessment Rounds Configuration
              </h2>
              <button
                type="button"
                onClick={() =>
                  setRounds((prev) => [
                    ...prev,
                    {
                      id: generateId('rnd'),
                      name: `Round ${prev.length + 1} Evaluation`,
                      durationMinutes: 30,
                      totalQuestions: 10,
                      maxMarks: 40,
                      passingPercentage: 65,
                      scheduledDate: '2026-12-26',
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#faf7ff] border border-[#c4b5fd] px-3 py-1.5 text-xs font-bold text-[#671eb8]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Round
              </button>
            </div>

            <div className="space-y-3">
              {rounds.map((r, idx) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#671eb8]">Round {idx + 1}</span>
                    {rounds.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setRounds((prev) => prev.filter((item) => item.id !== r.id))}
                        className="text-rose-600 hover:text-rose-700"
                        aria-label="Remove round"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
                        Round Name
                      </label>
                      <input
                        value={r.name}
                        onChange={(e) =>
                          setRounds((prev) =>
                            prev.map((item) =>
                              item.id === r.id ? { ...item, name: e.target.value } : item
                            )
                          )
                        }
                        className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
                        Scheduled Date
                      </label>
                      <input
                        type="date"
                        value={r.scheduledDate}
                        onChange={(e) =>
                          setRounds((prev) =>
                            prev.map((item) =>
                              item.id === r.id ? { ...item, scheduledDate: e.target.value } : item
                            )
                          )
                        }
                        className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
                        Duration (min)
                      </label>
                      <input
                        type="number"
                        value={r.durationMinutes}
                        onChange={(e) =>
                          setRounds((prev) =>
                            prev.map((item) =>
                              item.id === r.id
                                ? { ...item, durationMinutes: Number(e.target.value) }
                                : item
                            )
                          )
                        }
                        className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
                        Total Questions / Max Marks
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="number"
                          value={r.totalQuestions}
                          onChange={(e) =>
                            setRounds((prev) =>
                              prev.map((item) =>
                                item.id === r.id
                                  ? { ...item, totalQuestions: Number(e.target.value) }
                                  : item
                              )
                            )
                          }
                          className="w-full rounded-lg border border-[#ded5e9] bg-white px-2 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          value={r.maxMarks}
                          onChange={(e) =>
                            setRounds((prev) =>
                              prev.map((item) =>
                                item.id === r.id
                                  ? { ...item, maxMarks: Number(e.target.value) }
                                  : item
                              )
                            )
                          }
                          className="w-full rounded-lg border border-[#ded5e9] bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
                        Pass Criteria (%)
                      </label>
                      <input
                        type="number"
                        value={r.passingPercentage}
                        onChange={(e) =>
                          setRounds((prev) =>
                            prev.map((item) =>
                              item.id === r.id
                                ? { ...item, passingPercentage: Number(e.target.value) }
                                : item
                            )
                          )
                        }
                        className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#17131f]">
              Step 4: Communication &amp; Notification Previews
            </h2>
            <div className="space-y-3 text-xs">
              <label className="flex items-center gap-2.5 rounded-lg border border-[#eae6f0] p-3">
                <input
                  type="checkbox"
                  checked={sendRegistrationConfirmation}
                  onChange={(e) => setSendRegistrationConfirmation(e.target.checked)}
                />
                <span className="font-semibold text-[#17131f]">
                  Generate Registration Confirmation preview on student sign-up
                </span>
              </label>
              <label className="flex items-center gap-2.5 rounded-lg border border-[#eae6f0] p-3">
                <input
                  type="checkbox"
                  checked={sendTestInvitation}
                  onChange={(e) => setSendTestInvitation(e.target.checked)}
                />
                <span className="font-semibold text-[#17131f]">
                  Generate Test Invitation preview when Round 1 is scheduled
                </span>
              </label>
              <label className="flex items-center gap-2.5 rounded-lg border border-[#eae6f0] p-3">
                <input
                  type="checkbox"
                  checked={notifyHrOnSubmission}
                  onChange={(e) => setNotifyHrOnSubmission(e.target.checked)}
                />
                <span className="font-semibold text-[#17131f]">
                  Notify assigned HR coordinator upon assessment submission
                </span>
              </label>
              <div className="max-w-xs">
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Reminder Window (Hours before test)
                </label>
                <input
                  type="number"
                  value={reminderHoursBefore}
                  onChange={(e) => setReminderHoursBefore(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#ded5e9] bg-[#faf7ff] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#671eb8]">
                  Test Invitation Preview (DEMO MODE – EMAIL NOT SENT)
                </span>
                <StatusBadge label="Preview" tone="warning" />
              </div>
              <p className="text-xs text-[#514a59] whitespace-pre-line">
                {`Subject: Action Required: ${name || 'KORLANCE Sprint'} Round 1 Scheduled\nHello {{student_name}},\nYour Round 1 assessment for ${domain} is ready. Complete the local webcam & system check before starting.`}
              </p>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#17131f]">Step 5: Review &amp; Publish</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-4 text-xs">
              <div>
                <span className="text-[#6f6878]">Campaign Name:</span>{' '}
                <strong className="text-[#17131f]">{name || '—'}</strong>
              </div>
              <div>
                <span className="text-[#6f6878]">Reference ID:</span>{' '}
                <strong className="font-mono text-[#671eb8]">{referenceId}</strong>
              </div>
              <div>
                <span className="text-[#6f6878]">Domain / Dept:</span>{' '}
                <strong>
                  {domain} · {department}
                </strong>
              </div>
              <div>
                <span className="text-[#6f6878]">Registration Window:</span>{' '}
                <strong>
                  {registrationStart} to {registrationEnd}
                </strong>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[#6f6878]">Eligibility:</span>{' '}
                <strong>
                  {qualifications} | {academicYears} | Skills: {requiredSkills}
                </strong>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[#6f6878]">Configured Rounds ({rounds.length}):</span>{' '}
                <strong>{rounds.map((r) => `${r.name} (${r.durationMinutes}m)`).join(', ')}</strong>
              </div>
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eae6f0] pt-4">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-4 py-2 text-xs font-bold text-[#514a59] disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {step === STEPS.length - 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => handleSave('Draft')}
                  className="rounded-lg border border-[#ded5e9] bg-white px-4 py-2 text-xs font-bold text-[#17131f] hover:bg-[#f1edf7]"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSave('Active')}
                  className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
                >
                  Publish in Demo Mode
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
              >
                Next Step
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
