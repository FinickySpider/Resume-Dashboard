import { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Key,
  Palette,
  Sliders,
  Save,
  AlertTriangle,
  CheckCircle,
  Eye,
  EyeOff,
  Download,
  Upload,
  Trash2,
} from 'lucide-react';
import { useSettings, useApp } from '../context/AppContext';
import { exportAllData, importData, clearAllData } from '../db';
import type { Settings } from '../types';

export function SettingsPage() {
  const { settings, updateSettings } = useSettings();
  const { setError } = useApp();
  
  const [formState, setFormState] = useState<Partial<Settings>>({});
  const [showApiKey, setShowApiKey] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);

  useEffect(() => {
    if (settings) {
      setFormState(settings);
    }
  }, [settings]);

  const handleSave = async () => {
    if (!formState) return;
    
    setIsSaving(true);
    try {
      await updateSettings(formState as Settings);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (error) {
      setError('Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await exportAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `resume-dashboard-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      setError('Failed to export data');
    }
  };

  const handleImport = async () => {
    if (!importFile) return;
    
    try {
      const text = await importFile.text();
      const data = JSON.parse(text);
      await importData(data);
      window.location.reload();
    } catch (error) {
      setError('Failed to import data. Please check the file format.');
    }
  };

  const handleClearData = async () => {
    if (window.confirm('Are you sure you want to delete all data? This cannot be undone.')) {
      try {
        await clearAllData();
        window.location.reload();
      } catch (error) {
        setError('Failed to clear data');
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <SettingsIcon className="h-8 w-8 text-primary-600 dark:text-primary-400" />
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
      </div>

      {/* API Configuration */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Key className="h-5 w-5 text-primary-600 dark:text-primary-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">API Configuration</h2>
        </div>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              OpenAI API Key
            </label>
            <div className="relative">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={formState.openAiApiKey || ''}
                onChange={(e) => setFormState({ ...formState, openAiApiKey: e.target.value })}
                placeholder="sk-..."
                className="w-full px-3 py-2 pr-10 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 rounded-lg focus:ring-primary-500 focus:border-primary-500"
              />
              <button
                type="button"
                onClick={() => setShowApiKey(!showApiKey)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                {showApiKey ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Required for AI-powered resume tailoring. Your key is stored locally.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              AI Model
            </label>
            <select
              value={formState.aiModel || 'gpt-4o-mini'}
              onChange={(e) => setFormState({ ...formState, aiModel: e.target.value as Settings['aiModel'] })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg focus:ring-primary-500 focus:border-primary-500"
            >
              <optgroup label="💰 Budget-Friendly">
                <option value="gpt-4o-mini">GPT-4o Mini — $0.15 / $0.60 per 1M tokens</option>
                <option value="gpt-4.1-nano">GPT-4.1 Nano — $0.10 / $0.40 per 1M tokens</option>
                <option value="gpt-5-nano">GPT-5 Nano — $0.05 / $0.40 per 1M tokens</option>
              </optgroup>
              <optgroup label="⚖️ Balanced">
                <option value="gpt-4o">GPT-4o — $2.50 / $10.00 per 1M tokens</option>
                <option value="gpt-4.1-mini">GPT-4.1 Mini — $0.40 / $1.60 per 1M tokens</option>
                <option value="gpt-5-mini">GPT-5 Mini (Reasoning) — $0.25 / $2.00 per 1M tokens</option>
                <option value="o4-mini">o4-mini (Reasoning) — $1.10 / $4.40 per 1M tokens</option>
              </optgroup>
              <optgroup label="⚠️ Premium">
                <option value="gpt-4.1">GPT-4.1 (1M context) — $2.00 / $8.00 per 1M tokens</option>
                <option value="gpt-5">GPT-5 (Reasoning) — $1.25 / $10.00 per 1M tokens</option>
                <option value="gpt-5.1">GPT-5.1 (Reasoning) — $1.25 / $10.00 per 1M tokens</option>
                <option value="o3-mini">o3-mini (Reasoning) — $1.10 / $4.40 per 1M tokens</option>
              </optgroup>
              <optgroup label="🔴 Expensive">
                <option value="o3">o3 (Full Reasoning) — $2.00 / $8.00 per 1M tokens</option>
                <option value="o4-mini-deep-research">o4-mini Deep Research — $2.00 / $8.00 per 1M tokens</option>
              </optgroup>
            </select>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Pricing shown as Input / Output cost per 1M tokens. Reasoning models use internal tokens for thinking.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Max Tokens Per Request
            </label>
            <input
              type="number"
              value={formState.llmConfig?.maxTokensPerRequest || 4000}
              onChange={(e) => setFormState({
                ...formState,
                llmConfig: { 
                  apiKey: formState.llmConfig?.apiKey || '',
                  maxTokensPerRequest: parseInt(e.target.value) || 4000,
                  temperature: formState.llmConfig?.temperature ?? 0.7,
                  determinismTemp: formState.llmConfig?.determinismTemp ?? 0.3,
                  rateLimitDelay: formState.llmConfig?.rateLimitDelay ?? 1000,
                  cacheExpiry: formState.llmConfig?.cacheExpiry ?? 86400000,
                },
              })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg focus:ring-primary-500 focus:border-primary-500"
              min="1000"
              max="8000"
            />
          </div>

          {!formState.openAiApiKey && (
            <div className="p-4 bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-800 rounded-lg">
              <div className="flex items-center gap-2 text-yellow-700 dark:text-yellow-400">
                <AlertTriangle className="h-5 w-5" />
                <span className="font-medium">API Key Required</span>
              </div>
              <p className="text-sm text-yellow-600 dark:text-yellow-500 mt-1">
                Add your OpenAI API key to enable resume tailoring features.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Appearance */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Palette className="h-5 w-5 text-primary-600 dark:text-primary-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Appearance</h2>
        </div>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Theme
            </label>
            <div className="grid grid-cols-3 gap-3">
              {(['light', 'dark', 'system'] as const).map((theme) => (
                <button
                  key={theme}
                  type="button"
                  onClick={async () => {
                    setFormState({ ...formState, theme });
                    // Immediately apply and save theme
                    await updateSettings({ theme });
                  }}
                  className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                    formState.theme === theme
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300'
                      : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  {theme.charAt(0).toUpperCase() + theme.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Default Tailoring */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Sliders className="h-5 w-5 text-primary-600 dark:text-primary-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Default Tailoring Options</h2>
        </div>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Default Mode
            </label>
            <div className="grid grid-cols-3 gap-3">
              {(['ats_first', 'balanced', 'human_first'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFormState({
                    ...formState,
                    defaultTailoringConfig: {
                      tone: formState.defaultTailoringConfig?.tone || 'balanced',
                      mode,
                    },
                  })}
                  className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                    formState.defaultTailoringConfig?.mode === mode
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300'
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
              Default Intensity
            </label>
            <div className="grid grid-cols-3 gap-3">
              {(['conservative', 'balanced', 'aggressive'] as const).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setFormState({
                    ...formState,
                    defaultTailoringConfig: {
                      mode: formState.defaultTailoringConfig?.mode || 'balanced',
                      tone,
                    },
                  })}
                  className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                    formState.defaultTailoringConfig?.tone === tone
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300'
                      : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  {tone.charAt(0).toUpperCase() + tone.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Data Management */}
      <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Download className="h-5 w-5 text-primary-600 dark:text-primary-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Data Management</h2>
        </div>
        
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 font-medium"
            >
              <Download className="h-4 w-4" />
              Export All Data
            </button>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Download a backup of all your data (profiles, resumes, JDs)
            </p>
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Import Data
            </label>
            <div className="flex items-center gap-4">
              <input
                type="file"
                accept=".json"
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                className="block w-full text-sm text-gray-500 dark:text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-primary-50 dark:file:bg-primary-900/50 file:text-primary-700 dark:file:text-primary-300 hover:file:bg-primary-100 dark:hover:file:bg-primary-900"
              />
              {importFile && (
                <button
                  onClick={handleImport}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium"
                >
                  <Upload className="h-4 w-4" />
                  Import
                </button>
              )}
            </div>
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <button
              onClick={handleClearData}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/50 font-medium"
            >
              <Trash2 className="h-4 w-4" />
              Delete All Data
            </button>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
              Permanently delete all stored data. This cannot be undone.
            </p>
          </div>
        </div>
      </section>

      {/* Save Button */}
      <div className="flex items-center justify-between bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div>
          {saveSuccess && (
            <span className="inline-flex items-center gap-2 text-green-600 dark:text-green-400">
              <CheckCircle className="h-5 w-5" />
              Settings saved successfully
            </span>
          )}
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {isSaving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </div>
  );
}
