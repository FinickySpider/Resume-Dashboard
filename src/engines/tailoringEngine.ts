/**
 * Tailoring Engine - Section 3.3 of Master Design Document
 * 
 * Core functionality:
 * - Strategic bullet rewriting with XYZ formula
 * - Keyword injection
 * - Skills gap analysis
 * - Quality scoring
 */

import type {
  Resume,
  JobDescription,
  TailoringConfig,
  TailoringResult,
  ChangeLog,
  QualityScores,
  ResumeBullet,
  ResumeExperience,
  RewrittenBullet,
} from '../types';
import { generateId } from '../db';
import { runStressTests } from './stressTests';

// =============================================================================
// Main Tailoring Function
// =============================================================================

export async function tailorResume(
  resume: Resume,
  jd: JobDescription,
  config: TailoringConfig,
  apiKey: string
): Promise<TailoringResult> {
  // Extract target keywords from JD
  const targetKeywords = extractTargetKeywords(jd);
  
  // Analyze current keyword coverage
  const currentKeywords = extractKeywordsFromResume(resume);
  const missingKeywords = findMissingKeywords(targetKeywords, currentKeywords);
  
  // Tailor experience bullets
  const { tailoredExperience, rewrittenBullets } = await tailorExperience(
    resume.content.experience,
    jd,
    config,
    targetKeywords,
    apiKey
  );
  
  // Build change log
  const changeLog = buildChangeLog(
    resume.content.experience,
    tailoredExperience,
    missingKeywords,
    targetKeywords,
    rewrittenBullets
  );
  
  // Create tailored resume
  const tailoredResume: Resume = {
    ...resume,
    id: generateId(),
    name: `${resume.name} - Tailored for ${jd.jobTitle}`,
    content: {
      ...resume.content,
      experience: tailoredExperience,
    },
    isTailored: true,
    tailoringMetadata: {
      sourceJdId: jd.id,
      tailoredAt: new Date(),
      tailoringConfig: config,
      changesSummary: {
        bulletsReordered: 0,
        bulletsRewritten: changeLog.bulletsRewritten,
        keywordsInjected: changeLog.keywordsAdded,
        skillsHighlighted: changeLog.skillsHighlighted,
      },
    },
    updatedAt: new Date(),
    createdAt: new Date(),
  };
  
  // Calculate quality scores
  const qualityScores = calculateQualityScores(tailoredResume, targetKeywords);
  
  // Run stress tests
  const stressTestResults = runStressTests(tailoredResume, jd);
  
  // Update tailored resume with scores
  tailoredResume.qualityScores = qualityScores;
  tailoredResume.stressTestResults = stressTestResults;
  
  return {
    tailoredResume,
    changeLog,
    qualityScores,
    stressTestResults,
  };
}

// =============================================================================
// Keyword Extraction
// =============================================================================

function extractTargetKeywords(jd: JobDescription): string[] {
  const keywords: string[] = [];
  
  if (jd.parsed) {
    // Add technical skills
    jd.parsed.skillsExtracted.technical.forEach((skill) => {
      keywords.push(skill.skill.toLowerCase());
    });
    
    // Add soft skills
    jd.parsed.skillsExtracted.softSkills.forEach((skill) => {
      keywords.push(skill.toLowerCase());
    });
  }
  
  // Add ATS keywords
  if (jd.atsKeywords) {
    jd.atsKeywords.forEach((kw) => {
      keywords.push(kw.toLowerCase());
    });
  }
  
  return [...new Set(keywords)];
}

function extractKeywordsFromResume(resume: Resume): string[] {
  const keywords: string[] = [];
  const text: string[] = [];
  
  // Gather all text
  resume.content.experience.forEach((exp) => {
    text.push(exp.title.toLowerCase());
    exp.bullets.forEach((b) => {
      const bulletText = b.displayedText || b.originalText;
      text.push(bulletText.toLowerCase());
    });
  });
  
  // Add skills
  keywords.push(...resume.content.skills.proficient.map(s => s.toLowerCase()));
  keywords.push(...resume.content.skills.intermediate.map(s => s.toLowerCase()));
  keywords.push(...resume.content.skills.familiar.map(s => s.toLowerCase()));
  
  if (resume.content.summary) {
    text.push(resume.content.summary.toLowerCase());
  }
  
  // Find unique words that could be keywords
  const fullText = text.join(' ');
  const words = fullText.split(/\s+/).filter((w) => w.length > 2);
  
  return [...new Set([...keywords, ...words])];
}

function findMissingKeywords(target: string[], current: string[]): string[] {
  const currentSet = new Set(current.map((k) => k.toLowerCase()));
  return target.filter((kw) => !currentSet.has(kw.toLowerCase()));
}

// =============================================================================
// Experience Tailoring
// =============================================================================

async function tailorExperience(
  experience: ResumeExperience[],
  jd: JobDescription,
  config: TailoringConfig,
  targetKeywords: string[],
  apiKey: string
): Promise<{ tailoredExperience: ResumeExperience[]; rewrittenBullets: RewrittenBullet[] }> {
  const tailored: ResumeExperience[] = [];
  const allRewritten: RewrittenBullet[] = [];
  
  for (const exp of experience) {
    const { tailoredBullets, rewrittenBullets } = await tailorBullets(
      exp.bullets,
      jd,
      config,
      targetKeywords,
      apiKey
    );
    
    tailored.push({
      ...exp,
      bullets: tailoredBullets,
    });
    
    allRewritten.push(...rewrittenBullets);
  }
  
  return { tailoredExperience: tailored, rewrittenBullets: allRewritten };
}

async function tailorBullets(
  bullets: ResumeBullet[],
  jd: JobDescription,
  config: TailoringConfig,
  targetKeywords: string[],
  apiKey: string
): Promise<{ tailoredBullets: ResumeBullet[]; rewrittenBullets: RewrittenBullet[] }> {
  const tailored: ResumeBullet[] = [];
  const rewritten: RewrittenBullet[] = [];
  
  for (const bullet of bullets) {
    const { tailoredBullet, rewrittenBullet } = await tailorBullet(bullet, jd, config, targetKeywords, apiKey);
    tailored.push(tailoredBullet);
    if (rewrittenBullet) {
      rewritten.push(rewrittenBullet);
    }
  }
  
  return { tailoredBullets: tailored, rewrittenBullets: rewritten };
}

async function tailorBullet(
  bullet: ResumeBullet,
  jd: JobDescription,
  config: TailoringConfig,
  targetKeywords: string[],
  apiKey: string
): Promise<{ tailoredBullet: ResumeBullet; rewrittenBullet: RewrittenBullet | null }> {
  const bulletText = bullet.displayedText || bullet.originalText;
  
  // Analyze current bullet
  const analysis = analyzeBullet(bulletText);
  
  // Determine if rewriting is needed
  const needsRewrite = shouldRewrite(bulletText, analysis, config, targetKeywords);
  
  if (!needsRewrite) {
    return { tailoredBullet: bullet, rewrittenBullet: null };
  }
  
  // Rewrite bullet using LLM
  const rewrittenText = await rewriteBulletWithLLM(
    bulletText,
    jd,
    config,
    targetKeywords,
    apiKey
  );
  
  // Re-analyze rewritten bullet
  const newAnalysis = analyzeBullet(rewrittenText);
  
  // Find injected keywords
  const keywordsInjected = targetKeywords.filter(
    kw => !bulletText.toLowerCase().includes(kw) && rewrittenText.toLowerCase().includes(kw)
  );
  
  const tailoredBullet: ResumeBullet = {
    ...bullet,
    displayedText: rewrittenText,
    skillsDemonstrated: newAnalysis.skills,
    metricsUsed: newAnalysis.metrics,
    isRewritten: true,
    rewriteRationale: `Optimized for ${jd.jobTitle} position`,
  };
  
  const rewrittenBullet: RewrittenBullet = {
    original: bulletText,
    rewritten: rewrittenText,
    rationale: `Improved impact and keyword alignment for ${config.mode} mode`,
    keywordsInjected,
    riskFlags: [],
    confidenceScore: 0.85,
  };
  
  return { tailoredBullet, rewrittenBullet };
}

function analyzeBullet(text: string): {
  hasActionVerb: boolean;
  hasMetrics: boolean;
  hasResult: boolean;
  metrics: string[];
  skills: string[];
  actionVerb?: string;
} {
  const actionVerbs = [
    'achieved', 'accelerated', 'administered', 'analyzed', 'architected', 'automated',
    'built', 'collaborated', 'consolidated', 'coordinated', 'created', 'decreased',
    'delivered', 'designed', 'developed', 'drove', 'enabled', 'engineered', 'enhanced',
    'established', 'executed', 'expanded', 'facilitated', 'formulated', 'generated',
    'grew', 'implemented', 'improved', 'increased', 'initiated', 'integrated', 'launched',
    'led', 'managed', 'mentored', 'migrated', 'negotiated', 'optimized', 'orchestrated',
    'overhauled', 'partnered', 'pioneered', 'planned', 'processed', 'produced', 'reduced',
    'reengineered', 'resolved', 'revamped', 'scaled', 'simplified', 'spearheaded',
    'streamlined', 'strengthened', 'supervised', 'transformed', 'unified', 'upgraded',
  ];
  
  const lowerText = text.toLowerCase();
  const firstWord = lowerText.split(/\s+/)[0];
  const actionVerb = actionVerbs.find((v) => firstWord.startsWith(v));
  
  // Extract metrics (numbers with context)
  const metricPattern = /(\d+%|\$[\d,]+[KMB]?|\d+[KMB]\+?|\d+x|\d+\+)/gi;
  const metrics = text.match(metricPattern) || [];
  
  // Check for result indicator
  const resultIndicators = ['resulting in', 'leading to', 'achieving', 'which', 'thereby'];
  const hasResult = resultIndicators.some((ind) => lowerText.includes(ind));
  
  // Extract skills (simplified)
  const skillPattern = /\b(Python|JavaScript|TypeScript|React|Node\.js|AWS|Azure|GCP|SQL|Docker|Kubernetes|CI\/CD|Git|REST|GraphQL|MongoDB|PostgreSQL|Redis|Kafka)\b/gi;
  const skills = [...new Set((text.match(skillPattern) || []).map((s) => s.toLowerCase()))];
  
  return {
    hasActionVerb: !!actionVerb,
    hasMetrics: metrics.length > 0,
    hasResult,
    metrics,
    skills,
    actionVerb,
  };
}

function shouldRewrite(
  bulletText: string,
  analysis: ReturnType<typeof analyzeBullet>,
  config: TailoringConfig,
  targetKeywords: string[]
): boolean {
  // Check keyword coverage
  const bulletLower = bulletText.toLowerCase();
  const hasTargetKeyword = targetKeywords.some((kw) => bulletLower.includes(kw));
  
  // Scoring factors
  let score = 0;
  
  if (!analysis.hasActionVerb) score += 2;
  if (!analysis.hasMetrics) score += 1;
  if (!hasTargetKeyword) score += 2;
  
  // Threshold based on config
  const threshold = config.tone === 'aggressive' ? 1 : config.tone === 'conservative' ? 4 : 2;
  
  return score >= threshold;
}

// =============================================================================
// LLM Rewriting
// =============================================================================

async function rewriteBulletWithLLM(
  originalText: string,
  jd: JobDescription,
  config: TailoringConfig,
  targetKeywords: string[],
  apiKey: string
): Promise<string> {
  const systemPrompt = buildSystemPrompt(config);
  const userPrompt = buildUserPrompt(originalText, jd, targetKeywords);
  
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 200,
      }),
    });
    
    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }
    
    const data = await response.json();
    const rewritten = data.choices[0]?.message?.content?.trim();
    
    if (rewritten && rewritten.length > 10) {
      return rewritten;
    }
    
    return originalText;
  } catch (error) {
    console.error('LLM rewriting failed:', error);
    // Fallback to simple enhancement
    return enhanceBulletFallback(originalText);
  }
}

function buildSystemPrompt(config: TailoringConfig): string {
  const modeInstructions = {
    ats_first: 'Prioritize keyword matching and ATS compatibility. Include exact keywords from the job description.',
    balanced: 'Balance ATS optimization with readability. Include relevant keywords while maintaining natural flow.',
    human_first: 'Prioritize readability and storytelling. Use keywords naturally without forced insertion.',
  };
  
  const toneInstructions = {
    conservative: 'Make minimal changes. Preserve the original structure and most content.',
    balanced: 'Moderately rewrite to improve impact while keeping the core message.',
    aggressive: 'Significantly rewrite to maximize impact. Feel free to restructure entirely.',
  };
  
  return `You are an expert resume writer specializing in tech industry resumes.
Your task is to rewrite resume bullet points to be more impactful and targeted.

Guidelines:
- Use XYZ formula: Accomplished [X] as measured by [Y], by doing [Z]
- Start with a strong action verb
- Include metrics when possible (numbers, percentages, dollar amounts)
- Keep bullets concise (under 180 characters preferred)
- ${modeInstructions[config.mode]}
- ${toneInstructions[config.tone]}

Output only the rewritten bullet point, nothing else.`;
}

function buildUserPrompt(
  originalText: string,
  jd: JobDescription,
  targetKeywords: string[]
): string {
  const relevantKeywords = targetKeywords.slice(0, 10).join(', ');
  const jobContext = jd.jobTitle + (jd.source?.company ? ` at ${jd.source.company}` : '');
  
  return `Rewrite this resume bullet point for a ${jobContext} position:

Original: "${originalText}"

Target keywords to incorporate naturally: ${relevantKeywords}

Rewrite this to be more impactful and aligned with the job requirements.`;
}

function enhanceBulletFallback(text: string): string {
  // Simple fallback enhancement
  let enhanced = text;
  
  // Add action verb if missing
  const actionVerbs = ['Led', 'Developed', 'Implemented', 'Designed', 'Built', 'Created', 'Managed'];
  const firstWord = text.split(/\s+/)[0];
  if (!actionVerbs.some((v) => firstWord.toLowerCase().startsWith(v.toLowerCase()))) {
    enhanced = `Executed ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  }
  
  return enhanced;
}

// =============================================================================
// Change Log Builder
// =============================================================================

function buildChangeLog(
  original: ResumeExperience[],
  tailored: ResumeExperience[],
  missingKeywords: string[],
  addedKeywords: string[],
  rewrittenBullets: RewrittenBullet[]
): ChangeLog {
  // Find keywords that were actually added
  const originalText = original
    .flatMap((e) => e.bullets.map((b) => b.displayedText || b.originalText))
    .join(' ')
    .toLowerCase();
  const tailoredText = tailored
    .flatMap((e) => e.bullets.map((b) => b.displayedText || b.originalText))
    .join(' ')
    .toLowerCase();
  
  const keywordsAdded = addedKeywords.filter(
    (kw) => !originalText.includes(kw.toLowerCase()) && tailoredText.includes(kw.toLowerCase())
  );
  
  // Extract skills highlighted
  const skillsHighlighted = rewrittenBullets
    .flatMap(b => b.keywordsInjected)
    .filter((v, i, a) => a.indexOf(v) === i);
  
  return {
    bulletsReordered: false,
    bulletsRewritten: rewrittenBullets.length,
    keywordsAdded,
    skillsHighlighted,
    missingSkills: missingKeywords.slice(0, 10),
    details: rewrittenBullets,
  };
}

// =============================================================================
// Quality Scoring
// =============================================================================

function calculateQualityScores(
  resume: Resume,
  targetKeywords: string[]
): QualityScores {
  const atsScore = calculateATSScore(resume, targetKeywords);
  const specificityScore = calculateSpecificityScore(resume);
  const impactScore = calculateImpactScore(resume);
  const overallScore = Math.round((atsScore + specificityScore + impactScore) / 3);
  
  return {
    atsCompatibilityScore: atsScore,
    specificityScore,
    impactScore,
    overallQualityScore: overallScore,
  };
}

function calculateATSScore(resume: Resume, targetKeywords: string[]): number {
  const resumeText = extractAllText(resume).toLowerCase();
  
  let matches = 0;
  targetKeywords.forEach((kw) => {
    if (resumeText.includes(kw.toLowerCase())) {
      matches++;
    }
  });
  
  const matchRatio = targetKeywords.length > 0 ? matches / targetKeywords.length : 0;
  return Math.min(100, Math.round(matchRatio * 100 + 20)); // Base 20 + up to 80
}

function calculateSpecificityScore(resume: Resume): number {
  let score = 50; // Base score
  
  const allBullets = resume.content.experience.flatMap((e) => e.bullets);
  
  allBullets.forEach((bullet) => {
    const bulletText = bullet.displayedText || bullet.originalText;
    const analysis = analyzeBullet(bulletText);
    
    if (analysis.hasMetrics) score += 5;
    if (analysis.hasActionVerb) score += 2;
    if (analysis.skills.length > 0) score += 3;
  });
  
  return Math.min(100, score);
}

function calculateImpactScore(resume: Resume): number {
  let score = 40; // Base score
  
  const allBullets = resume.content.experience.flatMap((e) => e.bullets);
  
  allBullets.forEach((bullet) => {
    const bulletText = bullet.displayedText || bullet.originalText;
    const analysis = analyzeBullet(bulletText);
    
    if (analysis.hasResult) score += 5;
    if (analysis.hasMetrics) score += 3;
    if (analysis.hasActionVerb) score += 2;
  });
  
  return Math.min(100, score);
}

function extractAllText(resume: Resume): string {
  const parts: string[] = [];
  
  if (resume.content.summary) {
    parts.push(resume.content.summary);
  }
  
  resume.content.experience.forEach((exp) => {
    parts.push(exp.title);
    parts.push(exp.company);
    exp.bullets.forEach((b) => parts.push(b.displayedText || b.originalText));
  });
  
  parts.push(...resume.content.skills.proficient);
  parts.push(...resume.content.skills.intermediate);
  parts.push(...resume.content.skills.familiar);
  
  return parts.join(' ');
}

// =============================================================================
// Exports
// =============================================================================

export { analyzeBullet, calculateQualityScores, extractTargetKeywords };
