import Dexie, { type EntityTable } from 'dexie';
import type {
  MasterProfile,
  Resume,
  JobDescription,
  AppSettings,
} from '../types';

// =============================================================================
// ID GENERATOR
// =============================================================================

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Define the database schema
class ResumeDashboardDB extends Dexie {
  masterProfiles!: EntityTable<MasterProfile, 'id'>;
  resumes!: EntityTable<Resume, 'id'>;
  jobDescriptions!: EntityTable<JobDescription, 'id'>;
  settings!: EntityTable<AppSettings, 'id'>;

  constructor() {
    super('ResumeDashboardDB');

    this.version(1).stores({
      masterProfiles: 'id, createdAt, updatedAt',
      resumes: 'id, masterProfileId, createdAt, updatedAt, name, isTailored',
      jobDescriptions: 'id, addedAt, updatedAt, jobTitle, jobLevel',
      settings: 'id',
    });
  }
}

export const db = new ResumeDashboardDB();

// =============================================================================
// MASTER PROFILE OPERATIONS
// =============================================================================

export async function getMasterProfile(id: string): Promise<MasterProfile | undefined> {
  return db.masterProfiles.get(id);
}

export async function getDefaultMasterProfile(): Promise<MasterProfile | undefined> {
  return db.masterProfiles.orderBy('createdAt').first();
}

export async function getAllMasterProfiles(): Promise<MasterProfile[]> {
  return db.masterProfiles.orderBy('updatedAt').reverse().toArray();
}

export async function saveMasterProfile(profile: MasterProfile): Promise<string> {
  profile.updatedAt = new Date();
  await db.masterProfiles.put(profile);
  return profile.id;
}

export async function deleteMasterProfile(id: string): Promise<void> {
  await db.masterProfiles.delete(id);
}

// =============================================================================
// RESUME OPERATIONS
// =============================================================================

export async function getResume(id: string): Promise<Resume | undefined> {
  return db.resumes.get(id);
}

export async function getAllResumes(): Promise<Resume[]> {
  return db.resumes.orderBy('updatedAt').reverse().toArray();
}

export async function getResumesByProfile(profileId: string): Promise<Resume[]> {
  return db.resumes
    .where('masterProfileId')
    .equals(profileId)
    .reverse()
    .sortBy('updatedAt');
}

export async function saveResume(resume: Resume): Promise<string> {
  resume.updatedAt = new Date();
  await db.resumes.put(resume);
  return resume.id;
}

export async function deleteResume(id: string): Promise<void> {
  await db.resumes.delete(id);
}

export async function getResumeCount(): Promise<number> {
  return db.resumes.count();
}

// =============================================================================
// JOB DESCRIPTION OPERATIONS
// =============================================================================

export async function getJobDescription(id: string): Promise<JobDescription | undefined> {
  return db.jobDescriptions.get(id);
}

export async function getAllJobDescriptions(): Promise<JobDescription[]> {
  return db.jobDescriptions.orderBy('addedAt').reverse().toArray();
}

export async function saveJobDescription(jd: JobDescription): Promise<string> {
  jd.updatedAt = new Date();
  await db.jobDescriptions.put(jd);
  return jd.id;
}

export async function deleteJobDescription(id: string): Promise<void> {
  await db.jobDescriptions.delete(id);
}

export async function getJobDescriptionCount(): Promise<number> {
  return db.jobDescriptions.count();
}

// =============================================================================
// SETTINGS OPERATIONS
// =============================================================================

const DEFAULT_SETTINGS_ID = 'default-settings';

export async function getSettings(): Promise<AppSettings | undefined> {
  return db.settings.get(DEFAULT_SETTINGS_ID);
}

export async function saveSettings(settings: Partial<AppSettings>): Promise<void> {
  const existing = await getSettings();
  const updatedSettings: AppSettings = {
    id: DEFAULT_SETTINGS_ID,
    theme: settings.theme ?? existing?.theme ?? 'system',
    defaultTailoringConfig: settings.defaultTailoringConfig ?? existing?.defaultTailoringConfig ?? {
      tone: 'balanced',
      mode: 'balanced',
    },
    autoSave: settings.autoSave ?? existing?.autoSave ?? true,
    openAiApiKey: settings.openAiApiKey ?? existing?.openAiApiKey,
    aiModel: settings.aiModel ?? existing?.aiModel,
    llmConfig: settings.llmConfig ?? existing?.llmConfig,
    createdAt: existing?.createdAt ?? new Date(),
    updatedAt: new Date(),
  };
  await db.settings.put(updatedSettings);
}

export async function initializeSettings(): Promise<AppSettings> {
  let settings = await getSettings();
  if (!settings) {
    settings = {
      id: DEFAULT_SETTINGS_ID,
      theme: 'system',
      defaultTailoringConfig: {
        tone: 'balanced',
        mode: 'balanced',
      },
      autoSave: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await db.settings.put(settings);
  }
  return settings;
}

// =============================================================================
// DATABASE UTILITIES
// =============================================================================

export async function clearAllData(): Promise<void> {
  await db.transaction('rw', [db.masterProfiles, db.resumes, db.jobDescriptions], async () => {
    await db.masterProfiles.clear();
    await db.resumes.clear();
    await db.jobDescriptions.clear();
  });
}

export async function exportAllData(): Promise<{
  masterProfiles: MasterProfile[];
  resumes: Resume[];
  jobDescriptions: JobDescription[];
  settings: AppSettings | undefined;
}> {
  const [masterProfiles, resumes, jobDescriptions, settings] = await Promise.all([
    getAllMasterProfiles(),
    getAllResumes(),
    getAllJobDescriptions(),
    getSettings(),
  ]);

  return {
    masterProfiles,
    resumes,
    jobDescriptions,
    settings,
  };
}

export async function importData(data: {
  masterProfiles?: MasterProfile[];
  resumes?: Resume[];
  jobDescriptions?: JobDescription[];
  settings?: AppSettings;
}): Promise<void> {
  await db.transaction('rw', [db.masterProfiles, db.resumes, db.jobDescriptions, db.settings], async () => {
    if (data.masterProfiles) {
      await db.masterProfiles.bulkPut(data.masterProfiles);
    }
    if (data.resumes) {
      await db.resumes.bulkPut(data.resumes);
    }
    if (data.jobDescriptions) {
      await db.jobDescriptions.bulkPut(data.jobDescriptions);
    }
    if (data.settings) {
      await db.settings.put(data.settings);
    }
  });
}
