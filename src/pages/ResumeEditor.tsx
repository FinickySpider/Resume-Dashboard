import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Save,
  Trash2,
  Plus,
  Edit2,
  Check,
  X,
  ChevronUp,
  ChevronDown,
  GripVertical,
  AlertTriangle,
  ArrowLeft,
  Eye,
} from 'lucide-react';
import { getResume, saveResume, deleteResume } from '../db';
import { useApp } from '../context/AppContext';
import type { Resume, ResumeBullet, ResumeExperience } from '../types';

export function ResumeEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { setError } = useApp();
  
  const [resume, setResume] = useState<Resume | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [editingBulletId, setEditingBulletId] = useState<string | null>(null);
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    if (id) {
      loadResume(id);
    }
  }, [id]);

  const loadResume = async (resumeId: string) => {
    setIsLoading(true);
    try {
      const loaded = await getResume(resumeId);
      if (loaded) {
        setResume(loaded);
      } else {
        setError('Resume not found');
        navigate('/resumes');
      }
    } catch (error) {
      setError('Failed to load resume');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!resume) return;
    
    setIsSaving(true);
    try {
      const updated = {
        ...resume,
        updatedAt: new Date(),
      };
      await saveResume(updated);
      setResume(updated);
      setHasChanges(false);
    } catch (error) {
      setError('Failed to save resume');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!resume) return;
    
    if (window.confirm(`Delete "${resume.name}"? This cannot be undone.`)) {
      try {
        await deleteResume(resume.id);
        navigate('/resumes');
      } catch (error) {
        setError('Failed to delete resume');
      }
    }
  };

  const updateResume = useCallback((updates: Partial<Resume>) => {
    if (!resume) return;
    setResume({ ...resume, ...updates });
    setHasChanges(true);
  }, [resume]);

  const updateExperience = useCallback((expIndex: number, updates: Partial<ResumeExperience>) => {
    if (!resume) return;
    const newExperience = [...resume.content.experience];
    newExperience[expIndex] = { ...newExperience[expIndex], ...updates };
    updateResume({
      content: { ...resume.content, experience: newExperience },
    });
  }, [resume, updateResume]);

  const updateBullet = useCallback((expIndex: number, bulletIndex: number, updates: Partial<ResumeBullet>) => {
    if (!resume) return;
    const newExperience = [...resume.content.experience];
    const newBullets = [...newExperience[expIndex].bullets];
    newBullets[bulletIndex] = { ...newBullets[bulletIndex], ...updates };
    newExperience[expIndex] = { ...newExperience[expIndex], bullets: newBullets };
    updateResume({
      content: { ...resume.content, experience: newExperience },
    });
  }, [resume, updateResume]);

  const addBullet = useCallback((expIndex: number) => {
    if (!resume) return;
    const newBullet: ResumeBullet = {
      id: `bullet-${Date.now()}`,
      originalText: 'New bullet point - click to edit',
      displayedText: 'New bullet point - click to edit',
      isRewritten: false,
    };
    const newExperience = [...resume.content.experience];
    newExperience[expIndex] = {
      ...newExperience[expIndex],
      bullets: [...newExperience[expIndex].bullets, newBullet],
    };
    updateResume({
      content: { ...resume.content, experience: newExperience },
    });
    setEditingBulletId(newBullet.id);
  }, [resume, updateResume]);

  const deleteBullet = useCallback((expIndex: number, bulletIndex: number) => {
    if (!resume) return;
    const newExperience = [...resume.content.experience];
    const newBullets = newExperience[expIndex].bullets.filter((_, i) => i !== bulletIndex);
    newExperience[expIndex] = { ...newExperience[expIndex], bullets: newBullets };
    updateResume({
      content: { ...resume.content, experience: newExperience },
    });
  }, [resume, updateResume]);

  const moveBullet = useCallback((expIndex: number, bulletIndex: number, direction: 'up' | 'down') => {
    if (!resume) return;
    const newExperience = [...resume.content.experience];
    const bullets = [...newExperience[expIndex].bullets];
    const newIndex = direction === 'up' ? bulletIndex - 1 : bulletIndex + 1;
    
    if (newIndex < 0 || newIndex >= bullets.length) return;
    
    [bullets[bulletIndex], bullets[newIndex]] = [bullets[newIndex], bullets[bulletIndex]];
    newExperience[expIndex] = { ...newExperience[expIndex], bullets };
    updateResume({
      content: { ...resume.content, experience: newExperience },
    });
  }, [resume, updateResume]);

  const reorderBullet = useCallback((expIndex: number, fromIndex: number, toIndex: number) => {
    if (!resume) return;
    if (fromIndex === toIndex) return;
    
    const newExperience = [...resume.content.experience];
    const bullets = [...newExperience[expIndex].bullets];
    const [removed] = bullets.splice(fromIndex, 1);
    bullets.splice(toIndex, 0, removed);
    newExperience[expIndex] = { ...newExperience[expIndex], bullets };
    updateResume({
      content: { ...resume.content, experience: newExperience },
    });
  }, [resume, updateResume]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!resume) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Resume not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/resumes')}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </button>
          <div>
            <input
              type="text"
              value={resume.name}
              onChange={(e) => updateResume({ name: e.target.value })}
              className="text-2xl font-bold text-gray-900 dark:text-white bg-transparent border-none focus:outline-none focus:ring-2 focus:ring-primary-500 rounded px-2 -ml-2"
            />
            <p className="text-sm text-gray-500 dark:text-gray-400 ml-2">
              Last updated: {formatDate(resume.updatedAt)}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={() => setPreviewMode(!previewMode)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
              previewMode
                ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
            }`}
          >
            <Eye className="h-4 w-4" />
            Preview
          </button>
          <button
            onClick={handleDelete}
            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
            title="Delete resume"
          >
            <Trash2 className="h-5 w-5" />
          </button>
          <button
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {isSaving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Unsaved changes warning */}
      {hasChanges && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 flex items-center gap-2 text-yellow-700 dark:text-yellow-400">
          <AlertTriangle className="h-5 w-5" />
          <span>You have unsaved changes</span>
        </div>
      )}

      {/* Preview Mode */}
      {previewMode ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-8 max-w-3xl mx-auto">
          {/* Preview Contact */}
          <div className="text-center mb-6 border-b border-gray-200 dark:border-gray-700 pb-4">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{resume.content.contact.name}</h1>
            <p className="text-gray-600 dark:text-gray-400">
              {[resume.content.contact.email, resume.content.contact.phone, resume.content.contact.location].filter(Boolean).join(' | ')}
            </p>
            {(resume.content.contact.linkedin || resume.content.contact.portfolio) && (
              <p className="text-gray-600 dark:text-gray-400">
                {[resume.content.contact.linkedin, resume.content.contact.portfolio].filter(Boolean).join(' | ')}
              </p>
            )}
          </div>

          {/* Preview Summary */}
          {resume.content.summary && (
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-300 dark:border-gray-600 pb-1 mb-2">Summary</h2>
              <p className="text-gray-700 dark:text-gray-300">{resume.content.summary}</p>
            </div>
          )}

          {/* Preview Experience */}
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-300 dark:border-gray-600 pb-1 mb-3">Experience</h2>
            {resume.content.experience.map((exp) => (
              <div key={exp.id} className="mb-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-white">{exp.title}</h3>
                    <p className="text-gray-600 dark:text-gray-400">{exp.company}</p>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-500">
                    {formatDatePreview(exp.startDate)} - {exp.endDate ? formatDatePreview(exp.endDate) : 'Present'}
                  </p>
                </div>
                <ul className="list-disc list-inside mt-2 space-y-1">
                  {exp.bullets.map((bullet) => (
                    <li key={bullet.id} className="text-gray-700 dark:text-gray-300">
                      {bullet.displayedText || bullet.originalText}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Preview Education */}
          {resume.content.education.length > 0 && (
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-300 dark:border-gray-600 pb-1 mb-3">Education</h2>
              {resume.content.education.map((edu, idx) => (
                <div key={idx} className="flex justify-between items-start mb-2">
                  <div>
                    <p className="font-semibold text-gray-900 dark:text-white">{edu.degree}{edu.field ? ` in ${edu.field}` : ''}</p>
                    <p className="text-gray-600 dark:text-gray-400">{edu.institution}</p>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-500">{formatDatePreview(edu.graduationDate)}</p>
                </div>
              ))}
            </div>
          )}

          {/* Preview Skills */}
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-300 dark:border-gray-600 pb-1 mb-3">Skills</h2>
            <div className="space-y-2 text-gray-700 dark:text-gray-300">
              {resume.content.skills.proficient.length > 0 && (
                <p><span className="font-medium">Proficient:</span> {resume.content.skills.proficient.join(', ')}</p>
              )}
              {resume.content.skills.intermediate.length > 0 && (
                <p><span className="font-medium">Intermediate:</span> {resume.content.skills.intermediate.join(', ')}</p>
              )}
              {resume.content.skills.familiar.length > 0 && (
                <p><span className="font-medium">Familiar:</span> {resume.content.skills.familiar.join(', ')}</p>
              )}
            </div>
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Editor */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact Info */}
          <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Contact Information</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name</label>
                <input
                  type="text"
                  value={resume.content.contact.name || ''}
                  onChange={(e) => updateResume({
                    content: {
                      ...resume.content,
                      contact: { ...resume.content.contact, name: e.target.value },
                    },
                  })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                <input
                  type="email"
                  value={resume.content.contact.email}
                  onChange={(e) => updateResume({
                    content: {
                      ...resume.content,
                      contact: { ...resume.content.contact, email: e.target.value },
                    },
                  })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone</label>
                <input
                  type="tel"
                  value={resume.content.contact.phone || ''}
                  onChange={(e) => updateResume({
                    content: {
                      ...resume.content,
                      contact: { ...resume.content.contact, phone: e.target.value },
                    },
                  })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">LinkedIn</label>
                <input
                  type="url"
                  value={resume.content.contact.linkedin || ''}
                  onChange={(e) => updateResume({
                    content: {
                      ...resume.content,
                      contact: { ...resume.content.contact, linkedin: e.target.value },
                    },
                  })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
            </div>
          </section>

          {/* Summary */}
          <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Professional Summary</h2>
            <textarea
              value={resume.content.summary || ''}
              onChange={(e) => updateResume({
                content: { ...resume.content, summary: e.target.value },
              })}
              rows={4}
              placeholder="Write a compelling professional summary..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 rounded-lg focus:ring-primary-500 focus:border-primary-500"
            />
          </section>

          {/* Experience */}
          <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Experience</h2>
            
            <div className="space-y-6">
              {resume.content.experience.map((exp, expIndex) => (
                <ExperienceEditor
                  key={exp.id || expIndex}
                  experience={exp}
                  isEditing={editingExpId === (exp.id || String(expIndex))}
                  editingBulletId={editingBulletId}
                  onStartEdit={() => setEditingExpId(exp.id || String(expIndex))}
                  onEndEdit={() => setEditingExpId(null)}
                  onUpdate={(updates) => updateExperience(expIndex, updates)}
                  onStartBulletEdit={setEditingBulletId}
                  onEndBulletEdit={() => setEditingBulletId(null)}
                  onUpdateBullet={(bulletIndex, updates) => updateBullet(expIndex, bulletIndex, updates)}
                  onAddBullet={() => addBullet(expIndex)}
                  onDeleteBullet={(bulletIndex) => deleteBullet(expIndex, bulletIndex)}
                  onMoveBullet={(bulletIndex, dir) => moveBullet(expIndex, bulletIndex, dir)}
                  onReorderBullet={(fromIndex, toIndex) => reorderBullet(expIndex, fromIndex, toIndex)}
                />
              ))}
            </div>
          </section>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quality Scores */}
          {resume.qualityScores && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quality Scores</h3>
              <div className="space-y-3">
                <ScoreBar label="ATS Score" score={resume.qualityScores.atsCompatibilityScore} />
                <ScoreBar label="Specificity" score={resume.qualityScores.specificityScore} />
                <ScoreBar label="Impact" score={resume.qualityScores.impactScore} />
                <div className="pt-2 border-t">
                  <ScoreBar label="Overall" score={resume.qualityScores.overallQualityScore} />
                </div>
              </div>
            </div>
          )}

          {/* Stress Tests */}
          {resume.stressTestResults && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Stress Tests</h3>
              <div className="space-y-2">
                <TestResult label="Keyword Resilience" result={resume.stressTestResults.keywordRemovalResilience} />
                <TestResult label="Scanability" result={resume.stressTestResults.recruiterScanability} />
                <TestResult label="Overfitting" result={resume.stressTestResults.overfittingRisk} />
                <TestResult label="Specificity" result={resume.stressTestResults.genericContentRisk} />
                <TestResult label="Buzzwords" result={resume.stressTestResults.buzzwordInflationRisk} />
              </div>
            </div>
          )}

          {/* Skills */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Skills</h3>
            {resume.content.skills.proficient.length > 0 && (
              <div className="mb-3">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Proficient</p>
                <div className="flex flex-wrap gap-1">
                  {resume.content.skills.proficient.map((skill) => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {resume.content.skills.intermediate.length > 0 && (
              <div className="mb-3">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Intermediate</p>
                <div className="flex flex-wrap gap-1">
                  {resume.content.skills.intermediate.map((skill) => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {resume.content.skills.familiar.length > 0 && (
              <div className="mb-3">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Familiar</p>
                <div className="flex flex-wrap gap-1">
                  {resume.content.skills.familiar.map((skill) => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Statistics */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Statistics</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Positions</span>
                <span className="font-medium text-gray-900 dark:text-white">{resume.content.experience.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Bullet Points</span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {resume.content.experience.reduce((sum, exp) => sum + exp.bullets.length, 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Skills Listed</span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {resume.content.skills.proficient.length + 
                   resume.content.skills.intermediate.length + 
                   resume.content.skills.familiar.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}

// =============================================================================
// Sub-components
// =============================================================================

function ExperienceEditor({
  experience,
  isEditing,
  editingBulletId,
  onStartEdit,
  onEndEdit,
  onUpdate,
  onStartBulletEdit,
  onEndBulletEdit,
  onUpdateBullet,
  onAddBullet,
  onDeleteBullet,
  onMoveBullet,
  onReorderBullet,
}: {
  experience: ResumeExperience;
  isEditing: boolean;
  editingBulletId: string | null;
  onStartEdit: () => void;
  onEndEdit: () => void;
  onUpdate: (updates: Partial<ResumeExperience>) => void;
  onStartBulletEdit: (id: string) => void;
  onEndBulletEdit: () => void;
  onUpdateBullet: (bulletIndex: number, updates: Partial<ResumeBullet>) => void;
  onAddBullet: () => void;
  onDeleteBullet: (bulletIndex: number) => void;
  onMoveBullet: (bulletIndex: number, direction: 'up' | 'down') => void;
  onReorderBullet: (fromIndex: number, toIndex: number) => void;
}) {
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  
  const formatExpDate = (date: Date | undefined | null) => {
    if (!date) return 'Present';
    const d = date instanceof Date ? date : new Date(date);
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    e.dataTransfer.setData('bulletIndex', String(index));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIndex(index);
  };

  const handleDragLeave = () => {
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, toIndex: number) => {
    e.preventDefault();
    const fromIndex = parseInt(e.dataTransfer.getData('bulletIndex'), 10);
    setDragOverIndex(null);
    if (!isNaN(fromIndex) && fromIndex !== toIndex) {
      onReorderBullet(fromIndex, toIndex);
    }
  };

  return (
    <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        {isEditing ? (
          <div className="flex-1 space-y-2">
            <input
              type="text"
              value={experience.title}
              onChange={(e) => onUpdate({ title: e.target.value })}
              placeholder="Job Title"
              className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded focus:ring-primary-500 focus:border-primary-500 font-semibold"
            />
            <input
              type="text"
              value={experience.company}
              onChange={(e) => onUpdate({ company: e.target.value })}
              placeholder="Company"
              className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
        ) : (
          <div>
            <h4 className="font-semibold text-gray-900 dark:text-white">{experience.title}</h4>
            <p className="text-gray-600 dark:text-gray-400">{experience.company}</p>
            <p className="text-sm text-gray-500 dark:text-gray-500">
              {formatExpDate(experience.startDate)} – {formatExpDate(experience.endDate)}
            </p>
          </div>
        )}
        <button
          onClick={isEditing ? onEndEdit : onStartEdit}
          className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
        >
          {isEditing ? <Check className="h-4 w-4 text-green-600" /> : <Edit2 className="h-4 w-4 text-gray-400" />}
        </button>
      </div>

      {/* Bullets */}
      <div className="space-y-2 mt-4">
        {experience.bullets.map((bullet, bulletIndex) => (
          <div
            key={bullet.id || bulletIndex}
            draggable
            onDragStart={(e) => handleDragStart(e, bulletIndex)}
            onDragOver={(e) => handleDragOver(e, bulletIndex)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, bulletIndex)}
            className={dragOverIndex === bulletIndex ? 'border-t-2 border-primary-500' : ''}
          >
            <BulletEditor
              bullet={bullet}
              bulletIndex={bulletIndex}
              totalBullets={experience.bullets.length}
              isEditing={editingBulletId === bullet.id}
              onStartEdit={() => onStartBulletEdit(bullet.id)}
              onEndEdit={onEndBulletEdit}
              onUpdate={(updates) => onUpdateBullet(bulletIndex, updates)}
              onDelete={() => onDeleteBullet(bulletIndex)}
              onMove={(dir) => onMoveBullet(bulletIndex, dir)}
            />
          </div>
        ))}
      </div>

      <button
        onClick={onAddBullet}
        className="mt-3 inline-flex items-center gap-1 text-sm text-primary-600 hover:text-primary-700"
      >
        <Plus className="h-4 w-4" />
        Add bullet
      </button>
    </div>
  );
}

function BulletEditor({
  bullet,
  bulletIndex,
  totalBullets,
  isEditing,
  onStartEdit,
  onEndEdit,
  onUpdate,
  onDelete,
  onMove,
}: {
  bullet: ResumeBullet;
  bulletIndex: number;
  totalBullets: number;
  isEditing: boolean;
  onStartEdit: () => void;
  onEndEdit: () => void;
  onUpdate: (updates: Partial<ResumeBullet>) => void;
  onDelete: () => void;
  onMove: (direction: 'up' | 'down') => void;
}) {
  const bulletText = bullet.displayedText || bullet.originalText;
  const [editText, setEditText] = useState(bulletText);

  const handleSave = () => {
    onUpdate({ displayedText: editText, originalText: bullet.originalText || editText });
    onEndEdit();
  };

  const handleCancel = () => {
    setEditText(bulletText);
    onEndEdit();
  };

  return (
    <div className="group flex items-start gap-2 p-2 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-lg">
      <GripVertical className="h-4 w-4 text-gray-300 dark:text-gray-600 mt-1 opacity-0 group-hover:opacity-100 cursor-grab" />
      
      {isEditing ? (
        <div className="flex-1">
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            rows={2}
            className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded focus:ring-primary-500 focus:border-primary-500 text-sm"
          />
          <div className="flex justify-end gap-2 mt-1">
            <button onClick={handleCancel} className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded">
              <X className="h-4 w-4 text-gray-400" />
            </button>
            <button onClick={handleSave} className="p-1 hover:bg-green-100 dark:hover:bg-green-900/30 rounded">
              <Check className="h-4 w-4 text-green-600" />
            </button>
          </div>
        </div>
      ) : (
        <>
          <span className="flex-1 text-sm text-gray-700 dark:text-gray-300 cursor-pointer" onClick={onStartEdit}>
            • {bulletText}
          </span>
          
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
            <button
              onClick={() => onMove('up')}
              disabled={bulletIndex === 0}
              className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded disabled:opacity-30"
            >
              <ChevronUp className="h-3 w-3 text-gray-400" />
            </button>
            <button
              onClick={() => onMove('down')}
              disabled={bulletIndex === totalBullets - 1}
              className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded disabled:opacity-30"
            >
              <ChevronDown className="h-3 w-3 text-gray-400" />
            </button>
            <button onClick={onStartEdit} className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded">
              <Edit2 className="h-3 w-3 text-gray-400" />
            </button>
            <button onClick={onDelete} className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded">
              <Trash2 className="h-3 w-3 text-red-400" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  const getColor = (s: number) => {
    if (s >= 80) return 'bg-green-500';
    if (s >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="text-gray-600 dark:text-gray-400">{label}</span>
        <span className="font-medium text-gray-900 dark:text-white">{score}%</span>
      </div>
      <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
        <div
          className={`h-full ${getColor(score)} transition-all`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

function TestResult({ label, result }: { label: string; result: string }) {
  const isGood = ['STRONG', 'SCANNABLE', 'HEALTHY', 'SPECIFIC', 'CLEAN'].includes(result);
  
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-gray-600 dark:text-gray-400">{label}</span>
      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
        isGood ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' : 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
      }`}>
        {result}
      </span>
    </div>
  );
}

// =============================================================================
// Utilities
// =============================================================================

function formatDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatDatePreview(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
  });
}
