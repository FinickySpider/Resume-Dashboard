import { useState, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Plus,
  Trash2,
  Wand2,
  Calendar,
  MapPin,
  Building,
  ChevronDown,
  ChevronUp,
  Code,
  Loader2,
} from 'lucide-react';
import { db, saveJobDescription, deleteJobDescription, getSettings } from '../db';
import { parseJobDescription, parseJobDescriptionWithAI, extractATSKeywords, extractJobTitle, extractCompanyName } from '../engines/jdParser';
import type { JobDescription, SeniorityLevel } from '../types';

export function JobLibrary() {
  const [expandedJd, setExpandedJd] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Live query for job descriptions
  const jobDescriptions = useLiveQuery(
    () => db.jobDescriptions.orderBy('addedAt').reverse().toArray(),
    []
  );

  const handleDeleteJD = useCallback(async (id: string) => {
    if (confirm('Are you sure you want to delete this job description?')) {
      await deleteJobDescription(id);
    }
  }, []);

  const handleAddJD = useCallback(async (rawText: string, note?: string) => {
    // Get settings to check for API key for AI-enhanced parsing
    const settings = await getSettings();
    const aiConfig = settings?.openAiApiKey 
      ? { apiKey: settings.openAiApiKey, model: settings.aiModel || 'gpt-4o-mini' }
      : undefined;
    
    // Use AI-enhanced parsing if API key is available
    const parsed = aiConfig 
      ? await parseJobDescriptionWithAI(rawText, aiConfig)
      : parseJobDescription(rawText);
    const atsKeywords = extractATSKeywords(rawText);
    const title = extractJobTitle(rawText);
    const company = extractCompanyName(rawText);

    const jd: JobDescription = {
      id: uuidv4(),
      addedAt: new Date(),
      updatedAt: new Date(),
      source: {
        company: company,
      },
      jobTitle: title,
      jobLevel: detectSeniorityFromParsed(parsed),
      rawJdText: rawText,
      parsed,
      atsKeywords,
      matchingNote: note,
    };

    await saveJobDescription(jd);
    setShowAddModal(false);
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-500 dark:text-gray-400">
            {jobDescriptions?.length || 0} job description{(jobDescriptions?.length || 0) !== 1 ? 's' : ''} in library
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
        >
          <Plus className="h-5 w-5" />
          Add Job Description
        </button>
      </div>

      {/* Job Descriptions List */}
      {jobDescriptions && jobDescriptions.length > 0 ? (
        <div className="space-y-4">
          {jobDescriptions.map((jd) => (
            <JobDescriptionCard
              key={jd.id}
              jd={jd}
              isExpanded={expandedJd === jd.id}
              onToggleExpand={() => setExpandedJd(expandedJd === jd.id ? null : jd.id)}
              onDelete={() => handleDeleteJD(jd.id)}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-12 text-center">
          <Briefcase className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No Job Descriptions Yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add job descriptions to analyze requirements and tailor your resumes.
          </p>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            <Plus className="h-5 w-5" />
            Add Job Description
          </button>
        </div>
      )}

      {/* Add JD Modal */}
      {showAddModal && (
        <AddJDModal
          onClose={() => setShowAddModal(false)}
          onAdd={handleAddJD}
        />
      )}
    </div>
  );
}

// =============================================================================
// Job Description Card
// =============================================================================

interface JobDescriptionCardProps {
  jd: JobDescription;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onDelete: () => void;
}

function JobDescriptionCard({ jd, isExpanded, onToggleExpand, onDelete }: JobDescriptionCardProps) {
  const seniorityColors: Record<SeniorityLevel, string> = {
    junior: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
    mid: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
    senior: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400',
    lead: 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400',
    executive: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
      {/* Card Header */}
      <div className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-gray-900 dark:text-white truncate">{jd.jobTitle}</h3>
              <span className={`px-2 py-0.5 text-xs rounded-full ${seniorityColors[jd.jobLevel]}`}>
                {jd.jobLevel.charAt(0).toUpperCase() + jd.jobLevel.slice(1)}
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
              {jd.source?.company && (
                <span className="flex items-center gap-1">
                  <Building className="h-4 w-4" />
                  {jd.source.company}
                </span>
              )}
              {jd.parsed?.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {jd.parsed.location}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {formatDate(jd.addedAt)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to={`/tailor?jd=${jd.id}`}
              className="p-2 text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-lg"
              title="Tailor Resume"
            >
              <Wand2 className="h-5 w-5" />
            </Link>
            <button
              onClick={onDelete}
              className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
              title="Delete"
            >
              <Trash2 className="h-5 w-5" />
            </button>
            <button
              onClick={onToggleExpand}
              className="p-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
            >
              {isExpanded ? (
                <ChevronUp className="h-5 w-5" />
              ) : (
                <ChevronDown className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="flex flex-wrap gap-4 mt-4">
          <div className="flex items-center gap-2">
            <Code className="h-4 w-4 text-gray-400" />
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {jd.parsed?.skillsExtracted.technical.length || 0} technical skills
            </span>
          </div>
          {jd.complexityScore && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Complexity: {jd.complexityScore}/10
              </span>
            </div>
          )}
        </div>

        {/* Top Skills Preview */}
        {jd.parsed?.skillsExtracted.technical.slice(0, 8).length && (
          <div className="flex flex-wrap gap-1 mt-3">
            {jd.parsed.skillsExtracted.technical.slice(0, 8).map((skill) => (
              <span
                key={skill.skill}
                className={`px-2 py-0.5 text-xs rounded ${
                  skill.isRequired
                    ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                }`}
              >
                {skill.skill}
                {skill.isRequired && '*'}
              </span>
            ))}
            {(jd.parsed.skillsExtracted.technical.length || 0) > 8 && (
              <span className="px-2 py-0.5 text-xs text-gray-400">
                +{jd.parsed.skillsExtracted.technical.length - 8} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Expanded Details */}
      {isExpanded && (
        <div className="border-t border-gray-200 dark:border-gray-700 p-4 bg-gray-50 dark:bg-gray-900/50">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Requirements */}
            <div>
              <h4 className="font-medium text-gray-900 dark:text-white mb-2">Requirements</h4>
              {jd.parsed?.requirements.required.length ? (
                <ul className="space-y-1">
                  {jd.parsed.requirements.required.slice(0, 10).map((req, idx) => (
                    <li key={idx} className="text-sm text-gray-600 dark:text-gray-400 flex items-start gap-2">
                      <span className="text-primary-500 mt-1">•</span>
                      {req}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-400">No requirements extracted</p>
              )}
            </div>

            {/* Nice to Have */}
            <div>
              <h4 className="font-medium text-gray-900 dark:text-white mb-2">Nice to Have</h4>
              {jd.parsed?.requirements.preferred.length ? (
                <ul className="space-y-1">
                  {jd.parsed.requirements.preferred.slice(0, 10).map((pref, idx) => (
                    <li key={idx} className="text-sm text-gray-600 dark:text-gray-400 flex items-start gap-2">
                      <span className="text-gray-400 mt-1">•</span>
                      {pref}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-400">No preferred qualifications extracted</p>
              )}
            </div>

            {/* Responsibilities */}
            {jd.parsed?.responsibilities.length ? (
              <div className="lg:col-span-2">
                <h4 className="font-medium text-gray-900 dark:text-white mb-2">Responsibilities</h4>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-1">
                  {jd.parsed.responsibilities.slice(0, 8).map((resp, idx) => (
                    <li key={idx} className="text-sm text-gray-600 dark:text-gray-400 flex items-start gap-2">
                      <span className="text-gray-400 mt-1">•</span>
                      {resp}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* ATS Keywords */}
            <div className="lg:col-span-2">
              <h4 className="font-medium text-gray-900 mb-2">ATS Keywords</h4>
              <div className="flex flex-wrap gap-1">
                {jd.atsKeywords.slice(0, 20).map((keyword) => (
                  <span
                    key={keyword}
                    className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded"
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            </div>

            {/* User Note */}
            {jd.matchingNote && (
              <div className="lg:col-span-2">
                <h4 className="font-medium text-gray-900 dark:text-white mb-2">Your Notes</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-800 p-3 rounded border dark:border-gray-700">
                  {jd.matchingNote}
                </p>
              </div>
            )}
          </div>

          {/* View Raw JD */}
          <details className="mt-4">
            <summary className="text-sm text-gray-500 dark:text-gray-400 cursor-pointer hover:text-gray-700 dark:hover:text-gray-300">
              View Raw Job Description
            </summary>
            <pre className="mt-2 p-4 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg text-xs text-gray-600 dark:text-gray-400 whitespace-pre-wrap max-h-64 overflow-y-auto">
              {jd.rawJdText}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// Add JD Modal
// =============================================================================

interface AddJDModalProps {
  onClose: () => void;
  onAdd: (rawText: string, note?: string) => Promise<void>;
}

function AddJDModal({ onClose, onAdd }: AddJDModalProps) {
  const [rawText, setRawText] = useState('');
  const [note, setNote] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rawText.trim() && !isAnalyzing) {
      setIsAnalyzing(true);
      try {
        await onAdd(rawText.trim(), note.trim() || undefined);
      } finally {
        setIsAnalyzing(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="fixed inset-0 bg-black bg-opacity-50" onClick={onClose} />
        <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-2xl w-full p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Add Job Description</h2>
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label htmlFor="jdText" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Job Description Text
              </label>
              <textarea
                id="jdText"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste the full job description here..."
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500 h-64 resize-none"
                autoFocus
              />
            </div>
            <div className="mb-4">
              <label htmlFor="note" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Notes (optional)
              </label>
              <input
                type="text"
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Applied on 12/15, referred by John"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isAnalyzing}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!rawText.trim() || isAnalyzing}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  'Analyze & Add'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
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

function detectSeniorityFromParsed(parsed: ReturnType<typeof parseJobDescription>): SeniorityLevel {
  // Use the summary or other signals to detect seniority
  const summary = parsed.summary.toLowerCase();
  if (summary.includes('junior') || summary.includes('entry')) return 'junior';
  if (summary.includes('senior')) return 'senior';
  if (summary.includes('lead')) return 'lead';
  if (summary.includes('executive') || summary.includes('director')) return 'executive';
  return 'mid';
}
