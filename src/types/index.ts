// Core type definitions based on Master Design Document schemas

// =============================================================================
// MASTER PROFILE TYPES (Section 7.1)
// =============================================================================

export interface Contact {
  name?: string;
  email: string;
  phone?: string;
  location?: string;
  linkedin?: string;
  portfolio?: string;
}

export interface Skill {
  id: string;
  name: string;
  category: SkillCategory;
  proficiencyLevel: 1 | 2 | 3 | 4 | 5;
  yearsOfExperience?: number;
  endorsements?: number;
  certifications?: string[];
  projectIds?: string[];
  lastUsed?: Date;
  addedAt: Date;
}

export type SkillCategory = 
  | 'programming_language'
  | 'framework'
  | 'database'
  | 'cloud'
  | 'devops'
  | 'tool'
  | 'soft_skill'
  | 'methodology'
  | 'other';

export interface ParsedBullet {
  id: string;
  originalText: string;
  metrics: string[];
  skillsMentioned: string[];
  actionVerb?: string;
  impactScore?: number;
  usedInResumes?: number;
  lastUsed?: Date;
}

export interface Experience {
  id: string;
  company: string;
  title: string;
  startDate: Date;
  endDate?: Date | null;
  description?: string;
  bullets: ParsedBullet[];
  rawText?: string;
}

export interface Education {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  graduationDate: Date;
  gpa?: number;
  honors?: string[];
}

export interface Certification {
  id: string;
  name: string;
  issuer: string;
  issueDate: Date;
  expirationDate?: Date | null;
  credentialUrl?: string;
}

export interface Reference {
  id: string;
  name: string;
  title: string;
  company: string;
  email?: string;
  phone?: string;
  relationship: string;
  notes?: string;
}

export interface MasterProfileMetadata {
  totalYearsExperience?: number;
  seniorityLevel: SeniorityLevel;
  industries?: string[];
  specializations?: string[];
  languages?: string[];
  clearances?: string[];
}

export type SeniorityLevel = 'junior' | 'mid' | 'senior' | 'lead' | 'executive';

export interface MasterProfile {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  contact: Contact;
  skills: Skill[];
  experience: Experience[];
  education: Education[];
  certifications: Certification[];
  references: Reference[];
  metadata: MasterProfileMetadata;
}

// =============================================================================
// RESUME TYPES (Section 7.2)
// =============================================================================

export interface TailoringConfig {
  tone: 'conservative' | 'balanced' | 'aggressive';
  mode: 'ats_first' | 'human_first' | 'balanced';
  seniorityFocus?: SeniorityLevel;
}

export interface ChangesSummary {
  bulletsReordered: number;
  bulletsRewritten: number;
  keywordsInjected: string[];
  skillsHighlighted: string[];
}

export interface TailoringMetadata {
  sourceJdId?: string;
  tailoredAt?: Date;
  tailoringConfig: TailoringConfig;
  changesSummary?: ChangesSummary;
}

export interface ResumeBullet {
  id: string;
  originalText: string;
  displayedText: string;
  skillsDemonstrated?: string[];
  metricsUsed?: string[];
  relevanceScore?: number;
  isRewritten: boolean;
  rewriteRationale?: string;
}

export interface ResumeExperience {
  id: string;
  company: string;
  title: string;
  startDate: Date;
  endDate?: Date | null;
  description?: string;
  bullets: ResumeBullet[];
}

export interface ResumeEducation {
  institution: string;
  degree: string;
  field: string;
  graduationDate: Date;
  gpa?: number;
}

export interface ResumeSkills {
  proficient: string[];
  intermediate: string[];
  familiar: string[];
}

export interface ResumeContent {
  contact: Contact;
  summary?: string;
  experience: ResumeExperience[];
  education: ResumeEducation[];
  skills: ResumeSkills;
  certifications: string[];
}

export interface QualityScores {
  atsCompatibilityScore: number;
  specificityScore: number;
  impactScore: number;
  overallQualityScore: number;
}

export type StressTestVerdict = 'STRONG' | 'FRAGILE' | 'SCANNABLE' | 'NEEDS_IMPROVEMENT' | 
  'HEALTHY' | 'RISKY' | 'SPECIFIC' | 'GENERIC' | 'CLEAN' | 'INFLATED';

export interface StressTestResults {
  keywordRemovalResilience: StressTestVerdict;
  recruiterScanability: StressTestVerdict;
  overfittingRisk: StressTestVerdict;
  genericContentRisk: StressTestVerdict;
  buzzwordInflationRisk: StressTestVerdict;
}

export interface Resume {
  id: string;
  masterProfileId: string;
  createdAt: Date;
  updatedAt: Date;
  name: string;
  version: number;
  isTailored: boolean;
  tailoringMetadata?: TailoringMetadata;
  content: ResumeContent;
  qualityScores?: QualityScores;
  stressTestResults?: StressTestResults;
  rawOriginal?: string;
}

// =============================================================================
// JOB DESCRIPTION TYPES (Section 7.3)
// =============================================================================

export interface ExtractedSkill {
  skill: string;
  frequency: number;
  importanceRank: number;
  isRequired: boolean;
}

export interface SkillsExtracted {
  technical: ExtractedSkill[];
  softSkills: string[];
  tools: string[];
}

export interface SalaryRange {
  min?: number;
  max?: number;
  currency: string;
}

export interface SenioritySignals {
  yearsRequiredMin?: number;
  yearsRequiredMax?: number;
  levelInferred: SeniorityLevel;
}

export interface ParsedJD {
  summary: string;
  responsibilities: string[];
  requirements: {
    required: string[];
    preferred: string[];
  };
  skillsExtracted: SkillsExtracted;
  salaryRange?: SalaryRange;
  location?: string;
  jobType: 'full_time' | 'part_time' | 'contract' | 'remote';
}

export interface JobDescription {
  id: string;
  addedAt: Date;
  updatedAt: Date;
  source?: {
    url?: string;
    company?: string;
    postedDate?: Date;
  };
  jobTitle: string;
  jobLevel: SeniorityLevel;
  rawJdText: string;
  parsed?: ParsedJD;
  atsKeywords: string[];
  senioritySignals?: SenioritySignals;
  complexityScore?: number;
  matchingNote?: string;
}

// =============================================================================
// TAILORING & CHANGELOG TYPES (Section 3.3)
// =============================================================================

export interface RewrittenBullet {
  original: string;
  rewritten: string;
  rationale: string;
  keywordsInjected: string[];
  riskFlags: RiskFlag[];
  confidenceScore: number;
}

export interface RiskFlag {
  rule: 'FACTUAL_INVENTION' | 'RESPONSIBILITY_INFLATION' | 'METRIC_INVENTION' | 'TIMELINE_VIOLATION';
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  message: string;
  original?: string;
  rewritten?: string;
  recommendation?: string;
}

export interface ChangeLog {
  bulletsReordered: boolean;
  bulletsRewritten: number;
  keywordsAdded: string[];
  skillsHighlighted: string[];
  missingSkills: string[];
  details: RewrittenBullet[];
}

export interface TailoringResult {
  tailoredResume: Resume;
  changeLog: ChangeLog;
  qualityScores: QualityScores;
  stressTestResults: StressTestResults;
}

// =============================================================================
// STRESS TEST TYPES (Section 5)
// =============================================================================

export interface KeywordRemovalTestResult {
  testName: string;
  originalScore: number;
  afterRemoval: number;
  resiliencePercentage: number;
  verdict: 'STRONG' | 'FRAGILE';
  interpretation: string;
}

export interface RecruiterScanTestResult {
  testName: string;
  scanabilityScore: number;
  checks: {
    hasMetrics: boolean;
    actionVerbsPresent: boolean;
    firstBulletCompelling: boolean;
    readabilityScore: boolean;
    bulletsPerRoleOptimal: boolean;
  };
  verdict: 'SCANNABLE' | 'NEEDS_IMPROVEMENT';
  recommendation: string;
}

export interface OverfittingTestResult {
  testName: string;
  overfittingRiskScore: number;
  textChangePercentage: number;
  jdPhraseOverlapPercentage: number;
  keywordDensity: number;
  flags: string[];
  verdict: 'HEALTHY' | 'RISKY';
  interpretation: string;
}

export interface GenericContentTestResult {
  testName: string;
  specificityScore: number;
  genericBulletsFound: number;
  specificBulletsFound: number;
  verdict: 'SPECIFIC' | 'GENERIC';
  recommendation: string;
}

export interface BuzzwordTestResult {
  testName: string;
  inflationRiskScore: number;
  newlyAddedBuzzwords: Record<string, number>;
  flags: string[];
  verdict: 'CLEAN' | 'INFLATED';
  recommendation: string;
}

export interface AllStressTestResults {
  keywordRemovalTest: KeywordRemovalTestResult;
  recruiterScanTest: RecruiterScanTestResult;
  overfittingDetector: OverfittingTestResult;
  genericResumeDetector: GenericContentTestResult;
  buzzwordInflationDetector: BuzzwordTestResult;
}

// =============================================================================
// ATS COMPATIBILITY TYPES (Section 5.1)
// =============================================================================

export interface ATSCompatibilityResult {
  keywordMatchScore: number;
  formattingRisks: string[];
  sectionCompliance: Record<string, boolean>;
  atsParseSuccess: boolean;
  confidence: number;
  atsCompatibilityScore: number;
}

// =============================================================================
// LLM TYPES (Section 4)
// =============================================================================

export interface LLMConfig {
  apiKey: string;
  maxTokensPerRequest: number;
  temperature: number;
  determinismTemp: number;
  rateLimitDelay: number;
  cacheExpiry: number;
}

export interface LLMResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  tokensUsed?: number;
}

// =============================================================================
// APP STATE TYPES
// =============================================================================

export interface AppSettings {
  id: string;
  openAiApiKey?: string;
  aiModel?: 
    // Budget-Friendly
    | 'gpt-4o-mini'
    | 'gpt-4.1-nano'
    | 'gpt-5-nano'
    // Balanced
    | 'gpt-4o'
    | 'gpt-4.1-mini'
    | 'gpt-5-mini'
    | 'o4-mini'
    // Premium
    | 'gpt-4.1'
    | 'gpt-5'
    | 'gpt-5.1'
    | 'o3-mini'
    // Expensive
    | 'o3'
    | 'o4-mini-deep-research';
  theme: 'light' | 'dark' | 'system';
  defaultTailoringConfig: TailoringConfig;
  autoSave: boolean;
  llmConfig?: LLMConfig;
  createdAt: Date;
  updatedAt: Date;
}

// Alias for convenience
export type Settings = AppSettings;

export interface AppState {
  isInitialized: boolean;
  currentProfileId?: string;
  settings?: AppSettings;
  isLoading: boolean;
  error?: string;
}
