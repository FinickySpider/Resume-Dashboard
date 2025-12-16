import { useState, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { Link } from 'react-router-dom';
import {
  FileText,
  Plus,
  Trash2,
  Eye,
  Download,
  Copy,
  Wand2,
  Calendar,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import { db, saveResume, deleteResume } from '../db';
import { useCurrentProfile } from '../context/AppContext';
import type { Resume, ResumeContent } from '../types';

export function ResumeLibrary() {
  const { currentProfile } = useCurrentProfile();
  const [selectedResume, setSelectedResume] = useState<Resume | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Live query for resumes
  const resumes = useLiveQuery(
    () => db.resumes.orderBy('updatedAt').reverse().toArray(),
    []
  );

  const handleCreateResume = useCallback(async (name: string) => {
    if (!currentProfile) {
      alert('Please create a master profile first');
      return;
    }

    const newResume: Resume = {
      id: uuidv4(),
      masterProfileId: currentProfile.id,
      createdAt: new Date(),
      updatedAt: new Date(),
      name,
      version: 1,
      isTailored: false,
      content: {
        contact: currentProfile.contact,
        experience: currentProfile.experience.map((exp) => ({
          id: exp.id,
          company: exp.company,
          title: exp.title,
          startDate: exp.startDate,
          endDate: exp.endDate,
          description: exp.description,
          bullets: exp.bullets.map((b) => ({
            id: b.id,
            originalText: b.originalText,
            displayedText: b.originalText,
            skillsDemonstrated: b.skillsMentioned,
            metricsUsed: b.metrics,
            isRewritten: false,
          })),
        })),
        education: currentProfile.education.map((edu) => ({
          institution: edu.institution,
          degree: edu.degree,
          field: edu.fieldOfStudy,
          graduationDate: edu.graduationDate,
          gpa: edu.gpa,
        })),
        skills: {
          proficient: currentProfile.skills.filter((s) => s.proficiencyLevel >= 4).map((s) => s.name),
          intermediate: currentProfile.skills.filter((s) => s.proficiencyLevel === 3).map((s) => s.name),
          familiar: currentProfile.skills.filter((s) => s.proficiencyLevel <= 2).map((s) => s.name),
        },
        certifications: currentProfile.certifications.map((c) => c.name),
      },
    };

    await saveResume(newResume);
    setShowCreateModal(false);
  }, [currentProfile]);

  const handleDeleteResume = useCallback(async (id: string) => {
    if (confirm('Are you sure you want to delete this resume?')) {
      await deleteResume(id);
      if (selectedResume?.id === id) {
        setSelectedResume(null);
      }
    }
  }, [selectedResume]);

  const handleDuplicateResume = useCallback(async (resume: Resume) => {
    const duplicated: Resume = {
      ...resume,
      id: uuidv4(),
      name: `${resume.name} (Copy)`,
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 1,
    };
    await saveResume(duplicated);
  }, []);

  if (!currentProfile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <FileText className="h-16 w-16 text-gray-300 dark:text-gray-600 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No Profile Found</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-4">Create a master profile to start building resumes.</p>
        <Link
          to="/profile"
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
        >
          Create Profile
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-500 dark:text-gray-400">
            {resumes?.length || 0} resume{(resumes?.length || 0) !== 1 ? 's' : ''} in library
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
        >
          <Plus className="h-5 w-5" />
          New Resume
        </button>
      </div>

      {/* Resume Grid */}
      {resumes && resumes.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {resumes.map((resume) => (
            <ResumeCard
              key={resume.id}
              resume={resume}
              onView={() => setSelectedResume(resume)}
              onDelete={() => handleDeleteResume(resume.id)}
              onDuplicate={() => handleDuplicateResume(resume)}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-12 text-center">
          <FileText className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No Resumes Yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Create your first resume from your master profile.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            <Plus className="h-5 w-5" />
            Create Resume
          </button>
        </div>
      )}

      {/* Resume Preview Modal */}
      {selectedResume && (
        <ResumePreviewModal
          resume={selectedResume}
          onClose={() => setSelectedResume(null)}
        />
      )}

      {/* Create Resume Modal */}
      {showCreateModal && (
        <CreateResumeModal
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreateResume}
        />
      )}
    </div>
  );
}

// =============================================================================
// Resume Card Component
// =============================================================================

interface ResumeCardProps {
  resume: Resume;
  onView: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

function ResumeCard({ resume, onView, onDelete, onDuplicate }: ResumeCardProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-lg transition-shadow">
      {/* Card Header */}
      <div className="p-4 border-b border-gray-100 dark:border-gray-700">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-gray-900 dark:text-white truncate">{resume.name}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-1">
              <Calendar className="h-3 w-3" />
              {formatDate(resume.updatedAt)}
            </p>
          </div>
          {resume.isTailored && (
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full">
              <Wand2 className="h-3 w-3" />
              Tailored
            </span>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4">
        {/* Quality Scores */}
        {resume.qualityScores && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-sm mb-1">
              <span className="text-gray-500 dark:text-gray-400">ATS Score</span>
              <span className={getScoreColor(resume.qualityScores.atsCompatibilityScore)}>
                {resume.qualityScores.atsCompatibilityScore}%
              </span>
            </div>
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5">
              <div
                className={`h-1.5 rounded-full ${getScoreBarColor(resume.qualityScores.atsCompatibilityScore)}`}
                style={{ width: `${resume.qualityScores.atsCompatibilityScore}%` }}
              />
            </div>
          </div>
        )}

        {/* Stress Test Summary */}
        {resume.stressTestResults && (
          <div className="flex flex-wrap gap-1 mb-4">
            <TestBadge
              passed={resume.stressTestResults.keywordRemovalResilience === 'STRONG'}
              label="Keywords"
            />
            <TestBadge
              passed={resume.stressTestResults.recruiterScanability === 'SCANNABLE'}
              label="Scannable"
            />
            <TestBadge
              passed={resume.stressTestResults.overfittingRisk === 'HEALTHY'}
              label="Not Overfit"
            />
          </div>
        )}

        {/* Experience Summary */}
        <div className="text-sm text-gray-600">
          <p>{resume.content.experience.length} positions</p>
          <p>{countBullets(resume.content)} bullet points</p>
        </div>
      </div>

      {/* Card Actions */}
      <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
        <div className="flex gap-2">
          <button
            onClick={onView}
            className="p-2 text-gray-600 hover:bg-gray-200 rounded-lg"
            title="Preview"
          >
            <Eye className="h-4 w-4" />
          </button>
          <Link
            to={`/resumes/${resume.id}`}
            className="p-2 text-gray-600 hover:bg-gray-200 rounded-lg"
            title="Edit"
          >
            <FileText className="h-4 w-4" />
          </Link>
          <button
            onClick={onDuplicate}
            className="p-2 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg"
            title="Duplicate"
          >
            <Copy className="h-4 w-4" />
          </button>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/tailor?resume=${resume.id}`}
            className="p-2 text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-lg"
            title="Tailor"
          >
            <Wand2 className="h-4 w-4" />
          </Link>
          <button
            onClick={onDelete}
            className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
            title="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Resume Preview Modal
// =============================================================================

interface ResumePreviewModalProps {
  resume: Resume;
  onClose: () => void;
}

function ResumePreviewModal({ resume, onClose }: ResumePreviewModalProps) {
  const handleDownload = () => {
    // For now, download as text. PDF export will be implemented later.
    const text = generatePlainTextResume(resume.content);
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${resume.name}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="fixed inset-0 bg-black bg-opacity-50" onClick={onClose} />
        <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{resume.name}</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDownload}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                <Download className="h-4 w-4" />
                Download
              </button>
              <button
                onClick={onClose}
                className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
              >
                ×
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
            <div className="resume-content max-w-3xl mx-auto">
              {/* Contact */}
              <div className="text-center mb-6">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{resume.content.contact.name}</h1>
                <p className="text-gray-600 dark:text-gray-400">
                  {[
                    resume.content.contact.email,
                    resume.content.contact.phone,
                    resume.content.contact.location,
                  ]
                    .filter(Boolean)
                    .join(' | ')}
                </p>
                {(resume.content.contact.linkedin || resume.content.contact.portfolio) && (
                  <p className="text-gray-600 dark:text-gray-400">
                    {[resume.content.contact.linkedin, resume.content.contact.portfolio]
                      .filter(Boolean)
                      .join(' | ')}
                  </p>
                )}
              </div>

              {/* Summary */}
              {resume.content.summary && (
                <section className="mb-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-300 dark:border-gray-600 pb-1 mb-2">
                    Summary
                  </h2>
                  <p className="text-gray-700 dark:text-gray-300">{resume.content.summary}</p>
                </section>
              )}

              {/* Experience */}
              <section className="mb-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-300 dark:border-gray-600 pb-1 mb-2">
                  Experience
                </h2>
                {resume.content.experience.map((exp) => (
                  <div key={exp.id} className="mb-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">{exp.title}</h3>
                        <p className="text-gray-600 dark:text-gray-400">{exp.company}</p>
                      </div>
                      <p className="text-gray-500 dark:text-gray-500 text-sm">
                        {formatDateShort(exp.startDate)} - {exp.endDate ? formatDateShort(exp.endDate) : 'Present'}
                      </p>
                    </div>
                    <ul className="list-disc list-inside mt-2 space-y-1">
                      {exp.bullets.map((bullet) => (
                        <li key={bullet.id} className="text-gray-700 dark:text-gray-300">
                          {bullet.displayedText}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </section>

              {/* Education */}
              <section className="mb-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-300 dark:border-gray-600 pb-1 mb-2">
                  Education
                </h2>
                {resume.content.education.map((edu, idx) => (
                  <div key={idx} className="mb-2 flex justify-between">
                    <div>
                      <p className="font-semibold text-gray-900 dark:text-white">{edu.degree} in {edu.field}</p>
                      <p className="text-gray-600 dark:text-gray-400">{edu.institution}</p>
                    </div>
                    <p className="text-gray-500 dark:text-gray-500 text-sm">{formatDateShort(edu.graduationDate)}</p>
                  </div>
                ))}
              </section>

              {/* Skills */}
              <section>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-300 dark:border-gray-600 pb-1 mb-2">
                  Skills
                </h2>
                <div className="space-y-1 text-gray-700 dark:text-gray-300">
                  {resume.content.skills.proficient.length > 0 && (
                    <p>
                      <span className="font-medium">Proficient: </span>
                      {resume.content.skills.proficient.join(', ')}
                    </p>
                  )}
                  {resume.content.skills.intermediate.length > 0 && (
                    <p>
                      <span className="font-medium">Intermediate: </span>
                      {resume.content.skills.intermediate.join(', ')}
                    </p>
                  )}
                  {resume.content.skills.familiar.length > 0 && (
                    <p>
                      <span className="font-medium">Familiar: </span>
                      {resume.content.skills.familiar.join(', ')}
                    </p>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Create Resume Modal
// =============================================================================

interface CreateResumeModalProps {
  onClose: () => void;
  onCreate: (name: string) => void;
}

function CreateResumeModal({ onClose, onCreate }: CreateResumeModalProps) {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onCreate(name.trim());
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="fixed inset-0 bg-black bg-opacity-50" onClick={onClose} />
        <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Create New Resume</h2>
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Resume Name
              </label>
              <input
                type="text"
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Software Engineer - Google"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!name.trim()}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Helper Components
// =============================================================================

function TestBadge({ passed, label }: { passed: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded ${
        passed ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
      }`}
    >
      {passed ? (
        <CheckCircle className="h-3 w-3" />
      ) : (
        <AlertCircle className="h-3 w-3" />
      )}
      {label}
    </span>
  );
}

// =============================================================================
// Utility Functions
// =============================================================================

function formatDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateShort(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function countBullets(content: ResumeContent): number {
  return content.experience.reduce((sum, exp) => sum + exp.bullets.length, 0);
}

function getScoreColor(score: number): string {
  if (score >= 80) return 'text-green-600 font-semibold';
  if (score >= 60) return 'text-yellow-600 font-semibold';
  return 'text-red-600 font-semibold';
}

function getScoreBarColor(score: number): string {
  if (score >= 80) return 'bg-green-500';
  if (score >= 60) return 'bg-yellow-500';
  return 'bg-red-500';
}

function generatePlainTextResume(content: ResumeContent): string {
  let text = '';

  // Contact
  text += `${content.contact.name || 'Name'}\n`;
  text += [content.contact.email, content.contact.phone, content.contact.location]
    .filter(Boolean)
    .join(' | ') + '\n\n';

  // Summary
  if (content.summary) {
    text += 'SUMMARY\n';
    text += content.summary + '\n\n';
  }

  // Experience
  text += 'EXPERIENCE\n';
  for (const exp of content.experience) {
    text += `${exp.title} at ${exp.company}\n`;
    text += `${formatDateShort(exp.startDate)} - ${exp.endDate ? formatDateShort(exp.endDate) : 'Present'}\n`;
    for (const bullet of exp.bullets) {
      text += `• ${bullet.displayedText}\n`;
    }
    text += '\n';
  }

  // Education
  text += 'EDUCATION\n';
  for (const edu of content.education) {
    text += `${edu.degree} in ${edu.field} - ${edu.institution} (${formatDateShort(edu.graduationDate)})\n`;
  }
  text += '\n';

  // Skills
  text += 'SKILLS\n';
  const allSkills = [
    ...content.skills.proficient,
    ...content.skills.intermediate,
    ...content.skills.familiar,
  ];
  text += allSkills.join(', ') + '\n';

  return text;
}
