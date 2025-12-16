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
              className="text-2xl font-bold text-gray-900 bg-transparent border-none focus:outline-none focus:ring-2 focus:ring-primary-500 rounded px-2 -ml-2"
            />
            <p className="text-sm text-gray-500 ml-2">
              Last updated: {formatDate(resume.updatedAt)}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={() => setPreviewMode(!previewMode)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
              previewMode
                ? 'bg-primary-100 text-primary-700'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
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
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 flex items-center gap-2 text-yellow-700">
          <AlertTriangle className="h-5 w-5" />
          <span>You have unsaved changes</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Editor */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact Info */}
          <section className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input
                  type="text"
                  value={resume.content.contact.name || ''}
                  onChange={(e) => updateResume({
                    content: {
                      ...resume.content,
                      contact: { ...resume.content.contact, name: e.target.value },
                    },
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  value={resume.content.contact.email}
                  onChange={(e) => updateResume({
                    content: {
                      ...resume.content,
                      contact: { ...resume.content.contact, email: e.target.value },
                    },
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                <input
                  type="tel"
                  value={resume.content.contact.phone || ''}
                  onChange={(e) => updateResume({
                    content: {
                      ...resume.content,
                      contact: { ...resume.content.contact, phone: e.target.value },
                    },
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">LinkedIn</label>
                <input
                  type="url"
                  value={resume.content.contact.linkedin || ''}
                  onChange={(e) => updateResume({
                    content: {
                      ...resume.content,
                      contact: { ...resume.content.contact, linkedin: e.target.value },
                    },
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
            </div>
          </section>

          {/* Summary */}
          <section className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Professional Summary</h2>
            <textarea
              value={resume.content.summary || ''}
              onChange={(e) => updateResume({
                content: { ...resume.content, summary: e.target.value },
              })}
              rows={4}
              placeholder="Write a compelling professional summary..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary-500 focus:border-primary-500"
            />
          </section>

          {/* Experience */}
          <section className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Experience</h2>
            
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
                />
              ))}
            </div>
          </section>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quality Scores */}
          {resume.qualityScores && (
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quality Scores</h3>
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
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Stress Tests</h3>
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
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Skills</h3>
            {resume.content.skills.proficient.length > 0 && (
              <div className="mb-3">
                <p className="text-sm font-medium text-gray-700 mb-1">Proficient</p>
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
                <p className="text-sm font-medium text-gray-700 mb-1">Intermediate</p>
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
                <p className="text-sm font-medium text-gray-700 mb-1">Familiar</p>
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
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Statistics</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Positions</span>
                <span className="font-medium">{resume.content.experience.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Bullet Points</span>
                <span className="font-medium">
                  {resume.content.experience.reduce((sum, exp) => sum + exp.bullets.length, 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Skills Listed</span>
                <span className="font-medium">
                  {resume.content.skills.proficient.length + 
                   resume.content.skills.intermediate.length + 
                   resume.content.skills.familiar.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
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
}) {
  const formatExpDate = (date: Date | undefined | null) => {
    if (!date) return 'Present';
    const d = date instanceof Date ? date : new Date(date);
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        {isEditing ? (
          <div className="flex-1 space-y-2">
            <input
              type="text"
              value={experience.title}
              onChange={(e) => onUpdate({ title: e.target.value })}
              placeholder="Job Title"
              className="w-full px-2 py-1 border border-gray-300 rounded focus:ring-primary-500 focus:border-primary-500 font-semibold"
            />
            <input
              type="text"
              value={experience.company}
              onChange={(e) => onUpdate({ company: e.target.value })}
              placeholder="Company"
              className="w-full px-2 py-1 border border-gray-300 rounded focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
        ) : (
          <div>
            <h4 className="font-semibold text-gray-900">{experience.title}</h4>
            <p className="text-gray-600">{experience.company}</p>
            <p className="text-sm text-gray-500">
              {formatExpDate(experience.startDate)} – {formatExpDate(experience.endDate)}
            </p>
          </div>
        )}
        <button
          onClick={isEditing ? onEndEdit : onStartEdit}
          className="p-1 hover:bg-gray-100 rounded"
        >
          {isEditing ? <Check className="h-4 w-4 text-green-600" /> : <Edit2 className="h-4 w-4 text-gray-400" />}
        </button>
      </div>

      {/* Bullets */}
      <div className="space-y-2 mt-4">
        {experience.bullets.map((bullet, bulletIndex) => (
          <BulletEditor
            key={bullet.id || bulletIndex}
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
    <div className="group flex items-start gap-2 p-2 hover:bg-gray-50 rounded-lg">
      <GripVertical className="h-4 w-4 text-gray-300 mt-1 opacity-0 group-hover:opacity-100 cursor-grab" />
      
      {isEditing ? (
        <div className="flex-1">
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            rows={2}
            className="w-full px-2 py-1 border border-gray-300 rounded focus:ring-primary-500 focus:border-primary-500 text-sm"
          />
          <div className="flex justify-end gap-2 mt-1">
            <button onClick={handleCancel} className="p-1 hover:bg-gray-200 rounded">
              <X className="h-4 w-4 text-gray-400" />
            </button>
            <button onClick={handleSave} className="p-1 hover:bg-green-100 rounded">
              <Check className="h-4 w-4 text-green-600" />
            </button>
          </div>
        </div>
      ) : (
        <>
          <span className="flex-1 text-sm text-gray-700 cursor-pointer" onClick={onStartEdit}>
            • {bulletText}
          </span>
          
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
            <button
              onClick={() => onMove('up')}
              disabled={bulletIndex === 0}
              className="p-1 hover:bg-gray-200 rounded disabled:opacity-30"
            >
              <ChevronUp className="h-3 w-3 text-gray-400" />
            </button>
            <button
              onClick={() => onMove('down')}
              disabled={bulletIndex === totalBullets - 1}
              className="p-1 hover:bg-gray-200 rounded disabled:opacity-30"
            >
              <ChevronDown className="h-3 w-3 text-gray-400" />
            </button>
            <button onClick={onStartEdit} className="p-1 hover:bg-gray-200 rounded">
              <Edit2 className="h-3 w-3 text-gray-400" />
            </button>
            <button onClick={onDelete} className="p-1 hover:bg-red-100 rounded">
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
        <span className="text-gray-600">{label}</span>
        <span className="font-medium">{score}%</span>
      </div>
      <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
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
      <span className="text-gray-600">{label}</span>
      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
        isGood ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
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
