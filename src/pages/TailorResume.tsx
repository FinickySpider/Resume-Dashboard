import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Wand2,
  FileText,
  Briefcase,
  Settings,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { db, getResume, getJobDescription, saveResume } from '../db';
import { useApp, useSettings } from '../context/AppContext';
import { tailorResume as runTailoringEngine } from '../engines/tailoringEngine';
import type { Resume, JobDescription, TailoringConfig, TailoringResult, ChangeLog } from '../types';

export function TailorResume() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { settings } = useSettings();
  const { setError } = useApp();

  // State
  const [selectedResumeId, setSelectedResumeId] = useState<string>(searchParams.get('resume') || '');
  const [selectedJdId, setSelectedJdId] = useState<string>(searchParams.get('jd') || '');
  const [config, setConfig] = useState<TailoringConfig>({
    tone: settings?.defaultTailoringConfig.tone || 'balanced',
    mode: settings?.defaultTailoringConfig.mode || 'balanced',
  });
  const [isTailoring, setIsTailoring] = useState(false);
  const [result, setResult] = useState<TailoringResult | null>(null);
  const [currentStep, setCurrentStep] = useState<'select' | 'configure' | 'processing' | 'review'>('select');

  // Live queries
  const resumes = useLiveQuery(() => db.resumes.orderBy('updatedAt').reverse().toArray(), []);
  const jobDescriptions = useLiveQuery(() => db.jobDescriptions.orderBy('addedAt').reverse().toArray(), []);

  const [selectedResume, setSelectedResume] = useState<Resume | null>(null);
  const [selectedJd, setSelectedJd] = useState<JobDescription | null>(null);

  // Load selected items
  useEffect(() => {
    if (selectedResumeId) {
      getResume(selectedResumeId).then(r => setSelectedResume(r || null));
    } else {
      setSelectedResume(null);
    }
  }, [selectedResumeId]);

  useEffect(() => {
    if (selectedJdId) {
      getJobDescription(selectedJdId).then(jd => setSelectedJd(jd || null));
    } else {
      setSelectedJd(null);
    }
  }, [selectedJdId]);

  // Determine current step based on selection
  useEffect(() => {
    if (result) {
      setCurrentStep('review');
    } else if (selectedResume && selectedJd) {
      setCurrentStep('configure');
    } else {
      setCurrentStep('select');
    }
  }, [selectedResume, selectedJd, result]);

  const handleTailor = useCallback(async () => {
    if (!selectedResume || !selectedJd || !settings?.openAiApiKey) {
      if (!settings?.openAiApiKey) {
        setError('Please configure your OpenAI API key in Settings first.');
        return;
      }
      return;
    }

    setIsTailoring(true);
    setCurrentStep('processing');

    try {
      const tailoringResult = await runTailoringEngine(
        selectedResume,
        selectedJd,
        config,
        settings.openAiApiKey
      );
      setResult(tailoringResult);
      setCurrentStep('review');
    } catch (error) {
      console.error('Tailoring failed:', error);
      setError(`Tailoring failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      setCurrentStep('configure');
    } finally {
      setIsTailoring(false);
    }
  }, [selectedResume, selectedJd, config, settings, setError]);

  const handleSaveResult = useCallback(async () => {
    if (!result) return;

    await saveResume(result.tailoredResume);
    navigate(`/resumes/${result.tailoredResume.id}`);
  }, [result, navigate]);

  const handleReset = useCallback(() => {
    setResult(null);
    setCurrentStep('select');
    setSelectedResumeId('');
    setSelectedJdId('');
  }, []);

  return (
    <div className="space-y-6">
      {/* Progress Steps */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex items-center justify-between">
          {[
            { id: 'select', label: 'Select', icon: FileText },
            { id: 'configure', label: 'Configure', icon: Settings },
            { id: 'processing', label: 'Processing', icon: Wand2 },
            { id: 'review', label: 'Review', icon: CheckCircle },
          ].map((step, idx) => (
            <div key={step.id} className="flex items-center">
              <div
                className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
                  currentStep === step.id
                    ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400'
                    : getStepIndex(currentStep) > idx
                    ? 'text-green-600 dark:text-green-400'
                    : 'text-gray-400'
                }`}
              >
                <step.icon className="h-5 w-5" />
                <span className="font-medium">{step.label}</span>
              </div>
              {idx < 3 && (
                <ChevronRight className="h-5 w-5 mx-2 text-gray-300 dark:text-gray-600" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Panel - Selection */}
        <div className="lg:col-span-2 space-y-6">
          {/* Resume Selection */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="h-5 w-5 text-primary-600" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Select Resume</h3>
            </div>
            <select
              value={selectedResumeId}
              onChange={(e) => setSelectedResumeId(e.target.value)}
              disabled={isTailoring}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50"
            >
              <option value="">-- Select a Resume --</option>
              {resumes?.map((resume) => (
                <option key={resume.id} value={resume.id}>
                  {resume.name} ({formatDate(resume.updatedAt)})
                </option>
              ))}
            </select>
            {selectedResume && (
              <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {selectedResume.content.experience.length} positions, {' '}
                  {countBullets(selectedResume)} bullet points
                </p>
              </div>
            )}
          </div>

          {/* JD Selection */}
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center gap-2 mb-4">
              <Briefcase className="h-5 w-5 text-primary-600" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Select Job Description</h3>
            </div>
            <select
              value={selectedJdId}
              onChange={(e) => setSelectedJdId(e.target.value)}
              disabled={isTailoring}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50"
            >
              <option value="">-- Select a Job Description --</option>
              {jobDescriptions?.map((jd) => (
                <option key={jd.id} value={jd.id}>
                  {jd.jobTitle} {jd.source?.company ? `at ${jd.source.company}` : ''}
                </option>
              ))}
            </select>
            {selectedJd && (
              <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {selectedJd.parsed?.skillsExtracted.technical.length || 0} technical skills identified
                </p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {selectedJd.parsed?.skillsExtracted.technical.slice(0, 6).map((skill) => (
                    <span
                      key={skill.skill}
                      className={`px-2 py-0.5 text-xs rounded ${
                        skill.isRequired
                          ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400'
                          : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                      }`}
                    >
                      {skill.skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Configuration */}
          {currentStep === 'configure' && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Settings className="h-5 w-5 text-primary-600" />
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Tailoring Options</h3>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Tailoring Mode
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {(['ats_first', 'balanced', 'human_first'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setConfig({ ...config, mode })}
                        className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                          config.mode === mode
                            ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400'
                            : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        {mode === 'ats_first' && 'ATS Optimized'}
                        {mode === 'balanced' && 'Balanced'}
                        {mode === 'human_first' && 'Human Friendly'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Rewriting Intensity
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {(['conservative', 'balanced', 'aggressive'] as const).map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => setConfig({ ...config, tone })}
                        className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                          config.tone === tone
                            ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400'
                            : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                      >
                        {tone.charAt(0).toUpperCase() + tone.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* API Key Warning */}
              {!settings?.openAiApiKey && (
                <div className="mt-4 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-lg">
                  <div className="flex items-center gap-2 text-yellow-700 dark:text-yellow-400">
                    <AlertTriangle className="h-5 w-5" />
                    <span className="font-medium">API Key Required</span>
                  </div>
                  <p className="text-sm text-yellow-600 dark:text-yellow-500 mt-1">
                    Please configure your OpenAI API key in Settings to use the tailoring feature.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Processing State */}
          {currentStep === 'processing' && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-12 text-center">
              <Loader2 className="h-12 w-12 text-primary-600 animate-spin mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Tailoring Your Resume</h3>
              <p className="text-gray-500 dark:text-gray-400">
                Analyzing job requirements and optimizing your resume...
              </p>
            </div>
          )}

          {/* Results */}
          {result && (
            <div className="space-y-6">
              {/* Quality Scores */}
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quality Scores</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <ScoreCard
                    label="ATS Score"
                    score={result.qualityScores.atsCompatibilityScore}
                  />
                  <ScoreCard
                    label="Specificity"
                    score={result.qualityScores.specificityScore}
                  />
                  <ScoreCard
                    label="Impact"
                    score={result.qualityScores.impactScore}
                  />
                  <ScoreCard
                    label="Overall"
                    score={result.qualityScores.overallQualityScore}
                  />
                </div>
              </div>

              {/* Stress Tests */}
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Stress Tests</h3>
                <div className="space-y-3">
                  <StressTestResult
                    label="Keyword Removal Resilience"
                    passed={result.stressTestResults.keywordRemovalResilience === 'STRONG'}
                    verdict={result.stressTestResults.keywordRemovalResilience}
                  />
                  <StressTestResult
                    label="Recruiter 6-Second Scan"
                    passed={result.stressTestResults.recruiterScanability === 'SCANNABLE'}
                    verdict={result.stressTestResults.recruiterScanability}
                  />
                  <StressTestResult
                    label="Overfitting Risk"
                    passed={result.stressTestResults.overfittingRisk === 'HEALTHY'}
                    verdict={result.stressTestResults.overfittingRisk}
                  />
                  <StressTestResult
                    label="Content Specificity"
                    passed={result.stressTestResults.genericContentRisk === 'SPECIFIC'}
                    verdict={result.stressTestResults.genericContentRisk}
                  />
                  <StressTestResult
                    label="Buzzword Usage"
                    passed={result.stressTestResults.buzzwordInflationRisk === 'CLEAN'}
                    verdict={result.stressTestResults.buzzwordInflationRisk}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-4">
                <button
                  onClick={handleSaveResult}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium"
                >
                  <CheckCircle className="h-5 w-5" />
                  Save Tailored Resume
                </button>
                <button
                  onClick={handleReset}
                  className="px-6 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 font-medium"
                >
                  Start Over
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Panel - Change Log */}
        <div className="space-y-6">
          {/* Tailor Button */}
          {currentStep === 'configure' && (
            <button
              onClick={handleTailor}
              disabled={!selectedResume || !selectedJd || !settings?.openAiApiKey}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 bg-primary-600 text-white rounded-xl hover:bg-primary-700 font-semibold text-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Wand2 className="h-6 w-6" />
              Tailor Resume
            </button>
          )}

          {/* Change Log */}
          {result && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">What Changed</h3>
              <ChangeLogDisplay changeLog={result.changeLog} />
            </div>
          )}

          {/* Tips */}
          {!result && (
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800 p-6">
              <h4 className="font-medium text-blue-900 dark:text-blue-300 mb-2">Tips</h4>
              <ul className="text-sm text-blue-700 dark:text-blue-400 space-y-2">
                <li>• ATS mode focuses on keyword matching</li>
                <li>• Human mode prioritizes readability</li>
                <li>• Conservative keeps close to original</li>
                <li>• Aggressive rewrites more extensively</li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Components
// =============================================================================

function ScoreCard({ label, score }: { label: string; score: number }) {
  const getColor = (s: number) => {
    if (s >= 80) return 'text-green-600 dark:text-green-400';
    if (s >= 60) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  return (
    <div className="text-center p-4 bg-gray-50 dark:bg-gray-900/50 rounded-lg">
      <p className={`text-3xl font-bold ${getColor(score)}`}>{score}%</p>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{label}</p>
    </div>
  );
}

function StressTestResult({
  label,
  passed,
  verdict,
}: {
  label: string;
  passed: boolean;
  verdict: string;
}) {
  return (
    <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg">
      <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
      <span
        className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded ${
          passed
            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
            : 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400'
        }`}
      >
        {passed ? (
          <CheckCircle className="h-3 w-3" />
        ) : (
          <AlertCircle className="h-3 w-3" />
        )}
        {verdict}
      </span>
    </div>
  );
}

function ChangeLogDisplay({ changeLog }: { changeLog: ChangeLog }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {changeLog.bulletsRewritten} bullets rewritten
        </p>
      </div>

      {changeLog.keywordsAdded.length > 0 && (
        <div>
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Keywords Added:</p>
          <div className="flex flex-wrap gap-1">
            {changeLog.keywordsAdded.map((kw) => (
              <span
                key={kw}
                className="px-2 py-0.5 text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded"
              >
                +{kw}
              </span>
            ))}
          </div>
        </div>
      )}

      {changeLog.missingSkills.length > 0 && (
        <div>
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Missing Skills:</p>
          <div className="flex flex-wrap gap-1">
            {changeLog.missingSkills.map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {changeLog.details.length > 0 && (
        <div>
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Changes:</p>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {changeLog.details.slice(0, 5).map((detail, idx) => (
              <div key={idx} className="p-2 bg-gray-50 dark:bg-gray-900/50 rounded text-xs">
                <p className="text-gray-500 dark:text-gray-400 line-through mb-1">{detail.original}</p>
                <p className="text-gray-700 dark:text-gray-300">{detail.rewritten}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// Utilities
// =============================================================================

function formatDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function countBullets(resume: Resume): number {
  return resume.content.experience.reduce((sum, exp) => sum + exp.bullets.length, 0);
}

function getStepIndex(step: string): number {
  const steps = ['select', 'configure', 'processing', 'review'];
  return steps.indexOf(step);
}
