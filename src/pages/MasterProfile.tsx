import { useState, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import {
  User,
  Plus,
  Trash2,
  Edit2,
  Save,
  X,
  Upload,
  Briefcase,
  GraduationCap,
  Award,
  Code,
} from 'lucide-react';
import { db, saveMasterProfile, deleteMasterProfile, getSettings } from '../db';
import { useCurrentProfile } from '../context/AppContext';
import type { MasterProfile, Skill, Experience, Education, Certification, ParsedBullet, SkillCategory } from '../types';
import { parseResumeFile } from '../engines/resumeParser';

const SKILL_CATEGORIES: { value: SkillCategory; label: string }[] = [
  { value: 'programming_language', label: 'Programming Language' },
  { value: 'framework', label: 'Framework' },
  { value: 'database', label: 'Database' },
  { value: 'cloud', label: 'Cloud' },
  { value: 'devops', label: 'DevOps' },
  { value: 'tool', label: 'Tool' },
  { value: 'soft_skill', label: 'Soft Skill' },
  { value: 'methodology', label: 'Methodology' },
  { value: 'other', label: 'Other' },
];

export function MasterProfile() {
  const { currentProfile, setCurrentProfile } = useCurrentProfile();
  const [activeTab, setActiveTab] = useState<'overview' | 'skills' | 'experience' | 'education' | 'certifications'>('overview');
  const [isEditing, setIsEditing] = useState(false);
  const [editedProfile, setEditedProfile] = useState<MasterProfile | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Live query for profile
  const profiles = useLiveQuery(() => db.masterProfiles.toArray(), []);

  const handleCreateProfile = useCallback(async () => {
    const newProfile: MasterProfile = {
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
      contact: {
        email: '',
        name: '',
      },
      skills: [],
      experience: [],
      education: [],
      certifications: [],
      references: [],
      metadata: {
        seniorityLevel: 'mid',
      },
    };
    await saveMasterProfile(newProfile);
    setCurrentProfile(newProfile);
    setEditedProfile(newProfile);
    setIsEditing(true);
  }, [setCurrentProfile]);

  const handleSaveProfile = useCallback(async () => {
    if (!editedProfile) return;
    await saveMasterProfile(editedProfile);
    setCurrentProfile(editedProfile);
    setIsEditing(false);
    setEditedProfile(null);
  }, [editedProfile, setCurrentProfile]);

  const handleCancelEdit = useCallback(() => {
    setIsEditing(false);
    setEditedProfile(null);
  }, []);

  const handleStartEdit = useCallback(() => {
    if (currentProfile) {
      setEditedProfile({ ...currentProfile });
      setIsEditing(true);
    }
  }, [currentProfile]);

  const handleDeleteProfile = useCallback(async () => {
    if (!currentProfile) return;
    if (confirm('Are you sure you want to delete this profile? This action cannot be undone.')) {
      await deleteMasterProfile(currentProfile.id);
      setCurrentProfile(undefined);
    }
  }, [currentProfile, setCurrentProfile]);

  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      // Get settings to check for API key for AI-enhanced parsing
      const settings = await getSettings();
      const aiConfig = settings?.openAiApiKey 
        ? { apiKey: settings.openAiApiKey, model: settings.aiModel || 'gpt-4o-mini' }
        : undefined;
      
      const parsedResume = await parseResumeFile(file, aiConfig);
      
      // Create or update profile from parsed resume
      const profile: MasterProfile = {
        id: currentProfile?.id || uuidv4(),
        createdAt: currentProfile?.createdAt || new Date(),
        updatedAt: new Date(),
        contact: {
          email: parsedResume.contact.email || currentProfile?.contact?.email || '',
          name: parsedResume.contact.name || currentProfile?.contact?.name,
          phone: parsedResume.contact.phone || currentProfile?.contact?.phone,
          location: parsedResume.contact.location || currentProfile?.contact?.location,
          linkedin: parsedResume.contact.linkedin || currentProfile?.contact?.linkedin,
          portfolio: parsedResume.contact.portfolio || currentProfile?.contact?.portfolio,
        },
        skills: parsedResume.skills.map((skill) => ({
          id: uuidv4(),
          name: skill,
          category: 'other' as SkillCategory,
          proficiencyLevel: 3 as const,
          addedAt: new Date(),
        })),
        experience: parsedResume.experience.map((exp) => ({
          id: uuidv4(),
          company: exp.company,
          title: exp.title,
          startDate: exp.dates.start ? new Date(exp.dates.start) : new Date(),
          endDate: exp.dates.end ? new Date(exp.dates.end) : null,
          bullets: exp.bullets.map((bullet) => ({
            id: uuidv4(),
            originalText: bullet.original,
            metrics: bullet.metrics,
            skillsMentioned: bullet.skillsMentioned,
            actionVerb: bullet.actionVerb,
          })),
          rawText: exp.rawText,
        })),
        education: parsedResume.education.map((edu) => ({
          id: uuidv4(),
          institution: edu.institution,
          degree: edu.degree,
          fieldOfStudy: edu.field || '',
          graduationDate: edu.graduationDate ? new Date(edu.graduationDate) : new Date(),
        })),
        certifications: currentProfile?.certifications || [],
        references: currentProfile?.references || [],
        metadata: {
          ...currentProfile?.metadata,
          seniorityLevel: 'mid',
        },
      };

      await saveMasterProfile(profile);
      setCurrentProfile(profile);
      alert('Resume parsed successfully!');
    } catch (error) {
      console.error('Error parsing resume:', error);
      alert('Error parsing resume. Please try again or enter data manually.');
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  }, [currentProfile, setCurrentProfile]);

  const updateEditedProfile = useCallback((updates: Partial<MasterProfile>) => {
    setEditedProfile((prev) => prev ? { ...prev, ...updates } : null);
  }, []);

  const profile = isEditing ? editedProfile : currentProfile;

  const tabs = [
    { id: 'overview', label: 'Overview', icon: User },
    { id: 'skills', label: 'Skills', icon: Code },
    { id: 'experience', label: 'Experience', icon: Briefcase },
    { id: 'education', label: 'Education', icon: GraduationCap },
    { id: 'certifications', label: 'Certifications', icon: Award },
  ] as const;

  // Loading state
  if (profiles === undefined) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
          <p className="text-gray-600 dark:text-gray-300">Loading profile...</p>
        </div>
      </div>
    );
  }

  // No profile created yet
  if (profiles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-20 h-20 bg-primary-100 dark:bg-primary-900/50 rounded-full flex items-center justify-center mb-6">
          <User className="h-10 w-10 text-primary-600 dark:text-primary-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">No Profile Yet</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-md">
          Create your master profile to get started. You can upload an existing resume or enter your information manually.
        </p>
        <div className="flex gap-4">
          <button
            onClick={handleCreateProfile}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            <Plus className="h-5 w-5" />
            Create Profile
          </button>
          <label className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer">
            <Upload className="h-5 w-5" />
            Upload Resume
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>
    );
  }

  // Profile exists but not selected - auto-select first one
  if (!profile && profiles.length > 0) {
    const firstProfile = profiles[0];
    setCurrentProfile(firstProfile);
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
          <p className="text-gray-600 dark:text-gray-300">Loading profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center">
              <User className="h-8 w-8 text-primary-600" />
            </div>
            <div>
              {isEditing ? (
                <input
                  type="text"
                  value={editedProfile?.contact.name || ''}
                  onChange={(e) =>
                    updateEditedProfile({
                      contact: { ...editedProfile!.contact, name: e.target.value },
                    })
                  }
                  className="text-2xl font-bold text-gray-900 dark:text-white bg-transparent border-b border-gray-300 dark:border-gray-600 focus:border-primary-500 focus:outline-none"
                  placeholder="Your Name"
                />
              ) : (
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  {profile?.contact.name || 'Unnamed Profile'}
                </h2>
              )}
              {isEditing ? (
                <input
                  type="email"
                  value={editedProfile?.contact.email || ''}
                  onChange={(e) =>
                    updateEditedProfile({
                      contact: { ...editedProfile!.contact, email: e.target.value },
                    })
                  }
                  className="text-gray-500 dark:text-gray-400 bg-transparent border-b border-gray-300 dark:border-gray-600 focus:border-primary-500 focus:outline-none mt-1"
                  placeholder="email@example.com"
                />
              ) : (
                <p className="text-gray-500 dark:text-gray-400">{profile?.contact.email || 'No email set'}</p>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            {isEditing ? (
              <>
                <button
                  onClick={handleSaveProfile}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                >
                  <Save className="h-4 w-4" />
                  Save
                </button>
                <button
                  onClick={handleCancelEdit}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
              </>
            ) : (
              <>
                <label className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer">
                  <Upload className="h-4 w-4" />
                  {isUploading ? 'Uploading...' : 'Upload Resume'}
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    onChange={handleFileUpload}
                    disabled={isUploading}
                    className="hidden"
                  />
                </label>
                <button
                  onClick={handleStartEdit}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                >
                  <Edit2 className="h-4 w-4" />
                  Edit
                </button>
                <button
                  onClick={handleDeleteProfile}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="flex -mb-px overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-6 py-4 border-b-2 font-medium text-sm whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300'
                }`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
                {tab.id === 'skills' && profile?.skills.length ? (
                  <span className="ml-1 px-2 py-0.5 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs">
                    {profile.skills.length}
                  </span>
                ) : null}
                {tab.id === 'experience' && profile?.experience.length ? (
                  <span className="ml-1 px-2 py-0.5 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs">
                    {profile.experience.length}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'overview' && (
            <OverviewTab
              profile={profile!}
              isEditing={isEditing}
              onUpdate={updateEditedProfile}
            />
          )}
          {activeTab === 'skills' && (
            <SkillsTab
              skills={profile?.skills || []}
              isEditing={isEditing}
              onUpdate={(skills) => updateEditedProfile({ skills })}
            />
          )}
          {activeTab === 'experience' && (
            <ExperienceTab
              experience={profile?.experience || []}
              isEditing={isEditing}
              onUpdate={(experience) => updateEditedProfile({ experience })}
            />
          )}
          {activeTab === 'education' && (
            <EducationTab
              education={profile?.education || []}
              isEditing={isEditing}
              onUpdate={(education) => updateEditedProfile({ education })}
            />
          )}
          {activeTab === 'certifications' && (
            <CertificationsTab
              certifications={profile?.certifications || []}
              isEditing={isEditing}
              onUpdate={(certifications) => updateEditedProfile({ certifications })}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// Tab Components

function OverviewTab({
  profile,
  isEditing,
  onUpdate,
}: {
  profile: MasterProfile;
  isEditing: boolean;
  onUpdate: (updates: Partial<MasterProfile>) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Contact Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone</label>
            {isEditing ? (
              <input
                type="tel"
                value={profile.contact.phone || ''}
                onChange={(e) =>
                  onUpdate({ contact: { ...profile.contact, phone: e.target.value } })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
              />
            ) : (
              <p className="text-gray-900 dark:text-white">{profile.contact.phone || '-'}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Location</label>
            {isEditing ? (
              <input
                type="text"
                value={profile.contact.location || ''}
                onChange={(e) =>
                  onUpdate({ contact: { ...profile.contact, location: e.target.value } })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
              />
            ) : (
              <p className="text-gray-900 dark:text-white">{profile.contact.location || '-'}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">LinkedIn</label>
            {isEditing ? (
              <input
                type="url"
                value={profile.contact.linkedin || ''}
                onChange={(e) =>
                  onUpdate({ contact: { ...profile.contact, linkedin: e.target.value } })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
              />
            ) : (
              <p className="text-gray-900 dark:text-white">{profile.contact.linkedin || '-'}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Portfolio</label>
            {isEditing ? (
              <input
                type="url"
                value={profile.contact.portfolio || ''}
                onChange={(e) =>
                  onUpdate({ contact: { ...profile.contact, portfolio: e.target.value } })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
              />
            ) : (
              <p className="text-gray-900 dark:text-white">{profile.contact.portfolio || '-'}</p>
            )}
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Profile Summary</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-primary-600">{profile.skills.length}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Skills</p>
          </div>
          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-primary-600">{profile.experience.length}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Positions</p>
          </div>
          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-primary-600">{profile.education.length}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Degrees</p>
          </div>
          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 text-center">
            <p className="text-2xl font-bold text-primary-600">{profile.certifications.length}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Certifications</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SkillsTab({
  skills,
  isEditing,
  onUpdate,
}: {
  skills: Skill[];
  isEditing: boolean;
  onUpdate: (skills: Skill[]) => void;
}) {
  const addSkill = () => {
    const newSkill: Skill = {
      id: uuidv4(),
      name: '',
      category: 'other',
      proficiencyLevel: 3,
      addedAt: new Date(),
    };
    onUpdate([...skills, newSkill]);
  };

  const updateSkill = (id: string, updates: Partial<Skill>) => {
    onUpdate(skills.map((s) => (s.id === id ? { ...s, ...updates } : s)));
  };

  const removeSkill = (id: string) => {
    onUpdate(skills.filter((s) => s.id !== id));
  };

  const groupedSkills = skills.reduce(
    (acc, skill) => {
      if (!acc[skill.category]) acc[skill.category] = [];
      acc[skill.category].push(skill);
      return acc;
    },
    {} as Record<string, Skill[]>
  );

  if (!isEditing && skills.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <Code className="h-12 w-12 mx-auto mb-4 text-gray-300" />
        <p>No skills added yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isEditing && (
        <button
          onClick={addSkill}
          className="inline-flex items-center gap-2 px-4 py-2 border border-dashed border-gray-300 text-gray-600 rounded-lg hover:border-primary-500 hover:text-primary-600 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Skill
        </button>
      )}

      {isEditing ? (
        <div className="space-y-4">
          {skills.map((skill) => (
            <div key={skill.id} className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <input
                type="text"
                value={skill.name}
                onChange={(e) => updateSkill(skill.id, { name: e.target.value })}
                placeholder="Skill name"
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 rounded-lg focus:ring-primary-500 focus:border-primary-500"
              />
              <select
                value={skill.category}
                onChange={(e) => updateSkill(skill.id, { category: e.target.value as SkillCategory })}
                className="px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg focus:ring-primary-500 focus:border-primary-500"
              >
                {SKILL_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
              <select
                value={skill.proficiencyLevel}
                onChange={(e) =>
                  updateSkill(skill.id, { proficiencyLevel: parseInt(e.target.value) as 1 | 2 | 3 | 4 | 5 })
                }
                className="px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg focus:ring-primary-500 focus:border-primary-500"
              >
                <option value={1}>Beginner</option>
                <option value={2}>Basic</option>
                <option value={3}>Intermediate</option>
                <option value={4}>Advanced</option>
                <option value={5}>Expert</option>
              </select>
              <button
                onClick={() => removeSkill(skill.id)}
                className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedSkills).map(([category, categorySkills]) => (
            <div key={category}>
              <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">
                {SKILL_CATEGORIES.find((c) => c.value === category)?.label || category}
              </h4>
              <div className="flex flex-wrap gap-2">
                {categorySkills.map((skill) => (
                  <span
                    key={skill.id}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-primary-50 text-primary-700 rounded-full text-sm"
                  >
                    {skill.name}
                    <span className="text-xs text-primary-400">
                      ({['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'][skill.proficiencyLevel]})
                    </span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ExperienceTab({
  experience,
  isEditing,
  onUpdate,
}: {
  experience: Experience[];
  isEditing: boolean;
  onUpdate: (experience: Experience[]) => void;
}) {
  const addExperience = () => {
    const newExp: Experience = {
      id: uuidv4(),
      company: '',
      title: '',
      startDate: new Date(),
      endDate: null,
      bullets: [],
    };
    onUpdate([newExp, ...experience]);
  };

  const updateExperience = (id: string, updates: Partial<Experience>) => {
    onUpdate(experience.map((e) => (e.id === id ? { ...e, ...updates } : e)));
  };

  const removeExperience = (id: string) => {
    onUpdate(experience.filter((e) => e.id !== id));
  };

  const addBullet = (expId: string) => {
    const exp = experience.find((e) => e.id === expId);
    if (!exp) return;
    const newBullet: ParsedBullet = {
      id: uuidv4(),
      originalText: '',
      metrics: [],
      skillsMentioned: [],
    };
    updateExperience(expId, { bullets: [...exp.bullets, newBullet] });
  };

  const updateBullet = (expId: string, bulletId: string, text: string) => {
    const exp = experience.find((e) => e.id === expId);
    if (!exp) return;
    updateExperience(expId, {
      bullets: exp.bullets.map((b) => (b.id === bulletId ? { ...b, originalText: text } : b)),
    });
  };

  const removeBullet = (expId: string, bulletId: string) => {
    const exp = experience.find((e) => e.id === expId);
    if (!exp) return;
    updateExperience(expId, { bullets: exp.bullets.filter((b) => b.id !== bulletId) });
  };

  if (!isEditing && experience.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <Briefcase className="h-12 w-12 mx-auto mb-4 text-gray-300" />
        <p>No experience added yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isEditing && (
        <button
          onClick={addExperience}
          className="inline-flex items-center gap-2 px-4 py-2 border border-dashed border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 rounded-lg hover:border-primary-500 hover:text-primary-600 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Experience
        </button>
      )}

      <div className="space-y-6">
        {experience.map((exp) => (
          <div key={exp.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
            {isEditing ? (
              <div className="space-y-4">
                <div className="flex justify-between">
                  <div className="flex-1 grid grid-cols-2 gap-4">
                    <input
                      type="text"
                      value={exp.title}
                      onChange={(e) => updateExperience(exp.id, { title: e.target.value })}
                      placeholder="Job Title"
                      className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                    />
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) => updateExperience(exp.id, { company: e.target.value })}
                      placeholder="Company"
                      className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                    />
                  </div>
                  <button
                    onClick={() => removeExperience(exp.id)}
                    className="ml-4 p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-500 dark:text-gray-400 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={toDateInputValue(exp.startDate)}
                      onChange={(e) => updateExperience(exp.id, { startDate: e.target.value ? new Date(e.target.value) : undefined })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-500 dark:text-gray-400 mb-1">End Date</label>
                    <input
                      type="date"
                      value={toDateInputValue(exp.endDate)}
                      onChange={(e) =>
                        updateExperience(exp.id, { endDate: e.target.value ? new Date(e.target.value) : null })
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-gray-500 dark:text-gray-400 mb-2">Bullets</label>
                  {exp.bullets.map((bullet) => (
                    <div key={bullet.id} className="flex gap-2 mb-2">
                      <input
                        type="text"
                        value={bullet.originalText}
                        onChange={(e) => updateBullet(exp.id, bullet.id, e.target.value)}
                        placeholder="Achievement or responsibility..."
                        className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                      />
                      <button
                        onClick={() => removeBullet(exp.id, bullet.id)}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => addBullet(exp.id)}
                    className="text-sm text-primary-600 hover:text-primary-700"
                  >
                    + Add bullet
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h4 className="font-semibold text-gray-900 dark:text-white">{exp.title}</h4>
                    <p className="text-gray-600 dark:text-gray-400">{exp.company}</p>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {formatDate(exp.startDate)} - {exp.endDate ? formatDate(exp.endDate) : 'Present'}
                  </p>
                </div>
                {exp.bullets.length > 0 && (
                  <ul className="list-disc list-inside space-y-1 text-gray-700 dark:text-gray-300">
                    {exp.bullets.map((bullet) => (
                      <li key={bullet.id}>{bullet.originalText}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function EducationTab({
  education,
  isEditing,
  onUpdate,
}: {
  education: Education[];
  isEditing: boolean;
  onUpdate: (education: Education[]) => void;
}) {
  const addEducation = () => {
    const newEdu: Education = {
      id: uuidv4(),
      institution: '',
      degree: '',
      fieldOfStudy: '',
      graduationDate: new Date(),
    };
    onUpdate([newEdu, ...education]);
  };

  const updateEducation = (id: string, updates: Partial<Education>) => {
    onUpdate(education.map((e) => (e.id === id ? { ...e, ...updates } : e)));
  };

  const removeEducation = (id: string) => {
    onUpdate(education.filter((e) => e.id !== id));
  };

  if (!isEditing && education.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <GraduationCap className="h-12 w-12 mx-auto mb-4 text-gray-300" />
        <p>No education added yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isEditing && (
        <button
          onClick={addEducation}
          className="inline-flex items-center gap-2 px-4 py-2 border border-dashed border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 rounded-lg hover:border-primary-500 hover:text-primary-600 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Education
        </button>
      )}

      <div className="space-y-4">
        {education.map((edu) => (
          <div key={edu.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
            {isEditing ? (
              <div className="space-y-4">
                <div className="flex justify-between">
                  <input
                    type="text"
                    value={edu.institution}
                    onChange={(e) => updateEducation(edu.id, { institution: e.target.value })}
                    placeholder="Institution"
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                  />
                  <button
                    onClick={() => removeEducation(edu.id)}
                    className="ml-4 p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <input
                    type="text"
                    value={edu.degree}
                    onChange={(e) => updateEducation(edu.id, { degree: e.target.value })}
                    placeholder="Degree"
                    className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                  />
                  <input
                    type="text"
                    value={edu.fieldOfStudy}
                    onChange={(e) => updateEducation(edu.id, { fieldOfStudy: e.target.value })}
                    placeholder="Field of Study"
                    className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                  />
                  <input
                    type="date"
                    value={toDateInputValue(edu.graduationDate)}
                    onChange={(e) => updateEducation(edu.id, { graduationDate: e.target.value ? new Date(e.target.value) : undefined })}
                    className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                  />
                </div>
              </div>
            ) : (
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white">{edu.degree}</h4>
                  <p className="text-gray-600 dark:text-gray-400">{edu.institution}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{edu.fieldOfStudy}</p>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{formatDate(edu.graduationDate)}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CertificationsTab({
  certifications,
  isEditing,
  onUpdate,
}: {
  certifications: Certification[];
  isEditing: boolean;
  onUpdate: (certifications: Certification[]) => void;
}) {
  const addCertification = () => {
    const newCert: Certification = {
      id: uuidv4(),
      name: '',
      issuer: '',
      issueDate: new Date(),
    };
    onUpdate([newCert, ...certifications]);
  };

  const updateCertification = (id: string, updates: Partial<Certification>) => {
    onUpdate(certifications.map((c) => (c.id === id ? { ...c, ...updates } : c)));
  };

  const removeCertification = (id: string) => {
    onUpdate(certifications.filter((c) => c.id !== id));
  };

  if (!isEditing && certifications.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <Award className="h-12 w-12 mx-auto mb-4 text-gray-300" />
        <p>No certifications added yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isEditing && (
        <button
          onClick={addCertification}
          className="inline-flex items-center gap-2 px-4 py-2 border border-dashed border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 rounded-lg hover:border-primary-500 hover:text-primary-600 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Certification
        </button>
      )}

      <div className="space-y-4">
        {certifications.map((cert) => (
          <div key={cert.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
            {isEditing ? (
              <div className="space-y-4">
                <div className="flex justify-between">
                  <input
                    type="text"
                    value={cert.name}
                    onChange={(e) => updateCertification(cert.id, { name: e.target.value })}
                    placeholder="Certification Name"
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                  />
                  <button
                    onClick={() => removeCertification(cert.id)}
                    className="ml-4 p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <input
                    type="text"
                    value={cert.issuer}
                    onChange={(e) => updateCertification(cert.id, { issuer: e.target.value })}
                    placeholder="Issuer"
                    className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                  />
                  <input
                    type="date"
                    value={toDateInputValue(cert.issueDate)}
                    onChange={(e) => updateCertification(cert.id, { issueDate: e.target.value ? new Date(e.target.value) : undefined })}
                    className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                  />
                  <input
                    type="url"
                    value={cert.credentialUrl || ''}
                    onChange={(e) => updateCertification(cert.id, { credentialUrl: e.target.value })}
                    placeholder="Credential URL"
                    className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                  />
                </div>
              </div>
            ) : (
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white">{cert.name}</h4>
                  <p className="text-gray-600 dark:text-gray-400">{cert.issuer}</p>
                  {cert.credentialUrl && (
                    <a
                      href={cert.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary-600 hover:underline"
                    >
                      View Credential
                    </a>
                  )}
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{formatDate(cert.issueDate)}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function toDateInputValue(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}
