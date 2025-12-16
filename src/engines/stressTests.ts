/**
 * Stress Tests & Checkers - Section 5 of Master Design Document
 * 
 * Five critical tests:
 * 1. Keyword Removal Test - Tests if resume still works without matching keywords
 * 2. Recruiter 6-Second Scan - Tests visual hierarchy and scannability
 * 3. Overfitting Test - Checks if resume is too tailored to one job
 * 4. Generic Content Detector - Identifies vague/non-specific language
 * 5. Buzzword Inflation Checker - Detects overuse of buzzwords
 */

import type { Resume, JobDescription, StressTestResults, StressTestVerdict } from '../types';

// =============================================================================
// Main Stress Test Runner
// =============================================================================

export function runStressTests(
  resume: Resume,
  jd: JobDescription
): StressTestResults {
  return {
    keywordRemovalResilience: runKeywordRemovalTest(resume, jd),
    recruiterScanability: runRecruiterScanTest(resume),
    overfittingRisk: runOverfittingTest(resume, jd),
    genericContentRisk: runGenericContentTest(resume),
    buzzwordInflationRisk: runBuzzwordTest(resume),
  };
}

// =============================================================================
// Test 1: Keyword Removal Resilience
// =============================================================================

function runKeywordRemovalTest(resume: Resume, jd: JobDescription): StressTestVerdict {
  // Extract JD keywords
  const jdKeywords = new Set<string>();
  if (jd.parsed) {
    jd.parsed.skillsExtracted.technical.forEach((s) => 
      jdKeywords.add(s.skill.toLowerCase())
    );
    jd.parsed.skillsExtracted.softSkills.forEach((s) => 
      jdKeywords.add(s.toLowerCase())
    );
  }
  
  // Count meaningful content elements that don't rely on keyword matching
  let strongElements = 0;
  let totalElements = 0;
  
  const allBullets = resume.content.experience.flatMap((e) => e.bullets);
  
  allBullets.forEach((bullet) => {
    totalElements++;
    const bulletText = bullet.displayedText || bullet.originalText;
    
    // Check if remaining content is still meaningful
    const hasMetrics = /(\d+%|\$[\d,]+|\d+[xKMB])/i.test(bulletText);
    const hasActionVerb = hasStrongActionVerb(bulletText);
    const hasResult = /resulting|leading to|achieving|increased|decreased|improved/i.test(bulletText);
    
    // Content is resilient if it has meaningful elements beyond keywords
    if (hasMetrics && hasActionVerb) strongElements++;
    else if (hasMetrics || (hasActionVerb && hasResult)) strongElements += 0.5;
  });
  
  const resilienceRatio = totalElements > 0 ? strongElements / totalElements : 0;
  
  if (resilienceRatio >= 0.7) return 'STRONG';
  return 'FRAGILE';
}

// =============================================================================
// Test 2: Recruiter 6-Second Scan
// =============================================================================

function runRecruiterScanTest(resume: Resume): StressTestVerdict {
  let score = 0;
  
  // Check summary exists and is concise
  if (resume.content.summary) {
    const summaryWords = resume.content.summary.split(/\s+/).length;
    if (summaryWords <= 50) {
      score += 20;
    } else if (summaryWords <= 80) {
      score += 10;
    }
  }
  
  // Check experience bullet length
  const allBullets = resume.content.experience.flatMap((e) => e.bullets);
  const shortBullets = allBullets.filter((b) => {
    const text = b.displayedText || b.originalText;
    return text.length <= 150;
  });
  const bulletRatio = allBullets.length > 0 ? shortBullets.length / allBullets.length : 0;
  
  if (bulletRatio >= 0.8) score += 20;
  else if (bulletRatio >= 0.5) score += 10;
  
  // Check for metrics visibility (numbers pop visually)
  const bulletsWithMetrics = allBullets.filter((b) => {
    const text = b.displayedText || b.originalText;
    return /(\d+%|\$[\d,]+|\d+[xKMB+])/i.test(text);
  });
  const metricRatio = allBullets.length > 0 ? bulletsWithMetrics.length / allBullets.length : 0;
  
  if (metricRatio >= 0.5) score += 20;
  else if (metricRatio >= 0.25) score += 10;
  
  // Check action verbs (strong openers)
  const bulletsWithActionVerbs = allBullets.filter((b) => {
    const text = b.displayedText || b.originalText;
    return hasStrongActionVerb(text);
  });
  const actionVerbRatio = allBullets.length > 0 ? bulletsWithActionVerbs.length / allBullets.length : 0;
  
  if (actionVerbRatio >= 0.8) score += 20;
  else if (actionVerbRatio >= 0.5) score += 10;
  
  // Check skills section exists
  const hasSkills = resume.content.skills.proficient.length > 0 || 
                    resume.content.skills.intermediate.length > 0 ||
                    resume.content.skills.familiar.length > 0;
  if (hasSkills) {
    score += 20;
  }
  
  if (score >= 80) return 'SCANNABLE';
  return 'NEEDS_IMPROVEMENT';
}

// =============================================================================
// Test 3: Overfitting Detection
// =============================================================================

function runOverfittingTest(resume: Resume, jd: JobDescription): StressTestVerdict {
  if (!jd.parsed) return 'HEALTHY';
  
  // Extract JD-specific terms
  const jdTerms = new Set<string>();
  
  // Job title terms
  jd.jobTitle.toLowerCase().split(/\s+/).forEach((t) => {
    if (t.length > 3) jdTerms.add(t);
  });
  
  // Technical skills
  jd.parsed.skillsExtracted.technical.forEach((s) => {
    jdTerms.add(s.skill.toLowerCase());
  });
  
  // Count JD term occurrences in resume
  const resumeText = extractResumeText(resume).toLowerCase();
  let termOccurrences = 0;
  const totalWords = resumeText.split(/\s+/).length;
  
  jdTerms.forEach((term) => {
    const regex = new RegExp(`\\b${escapeRegex(term)}\\b`, 'gi');
    const matches = resumeText.match(regex);
    if (matches) {
      termOccurrences += matches.length;
    }
  });
  
  // Calculate density
  const density = totalWords > 0 ? termOccurrences / totalWords : 0;
  
  // Check for exact phrase copying
  const jdText = jd.rawJdText.toLowerCase();
  const resumeBullets = resume.content.experience.flatMap((e) => e.bullets);
  let exactCopies = 0;
  
  resumeBullets.forEach((bullet) => {
    const bulletText = (bullet.displayedText || bullet.originalText).toLowerCase();
    // Check if significant portions (6+ words) appear verbatim in JD
    const words = bulletText.split(/\s+/);
    for (let i = 0; i <= words.length - 6; i++) {
      const phrase = words.slice(i, i + 6).join(' ');
      if (jdText.includes(phrase)) {
        exactCopies++;
        break;
      }
    }
  });
  
  const copyRatio = resumeBullets.length > 0 ? exactCopies / resumeBullets.length : 0;
  
  // Determine result
  if (copyRatio > 0.3 || density > 0.15) return 'RISKY';
  return 'HEALTHY';
}

// =============================================================================
// Test 4: Generic Content Detection
// =============================================================================

function runGenericContentTest(resume: Resume): StressTestVerdict {
  const genericPhrases = [
    'responsible for',
    'duties included',
    'worked on',
    'helped with',
    'assisted in',
    'involved in',
    'participated in',
    'team player',
    'hard worker',
    'go-getter',
    'self-starter',
    'detail-oriented',
    'results-driven',
    'proven track record',
    'excellent communication',
    'strong analytical',
    'problem-solving skills',
    'fast learner',
    'dynamic environment',
    'various projects',
    'multiple tasks',
    'day-to-day',
    'on a daily basis',
    'successfully completed',
    'effectively managed',
  ];
  
  const allBullets = resume.content.experience.flatMap((e) => e.bullets);
  let genericCount = 0;
  let specificCount = 0;
  
  allBullets.forEach((bullet) => {
    const bulletText = bullet.displayedText || bullet.originalText;
    const bulletLower = bulletText.toLowerCase();
    
    // Check for generic phrases
    const hasGeneric = genericPhrases.some((phrase) => bulletLower.includes(phrase));
    
    // Check for specific elements
    const hasMetrics = /(\d+%|\$[\d,]+[KMB]?|\d+[xKMB+]|\d+ (users|customers|clients|projects|team members))/i.test(bulletText);
    const hasSpecificTech = /\b(Python|JavaScript|React|AWS|Docker|SQL|API|CI\/CD|Kubernetes|MongoDB)\b/i.test(bulletText);
    const hasSpecificDomain = /\b(revenue|conversion|latency|uptime|deployment|pipeline|architecture|microservice|database)\b/i.test(bulletText);
    
    if (hasGeneric && !hasMetrics) {
      genericCount++;
    }
    
    if (hasMetrics || (hasSpecificTech && hasSpecificDomain)) {
      specificCount++;
    }
  });
  
  const totalBullets = allBullets.length;
  if (totalBullets === 0) return 'GENERIC';
  
  const genericRatio = genericCount / totalBullets;
  const specificRatio = specificCount / totalBullets;
  
  if (specificRatio >= 0.6 && genericRatio < 0.2) return 'SPECIFIC';
  return 'GENERIC';
}

// =============================================================================
// Test 5: Buzzword Inflation
// =============================================================================

function runBuzzwordTest(resume: Resume): StressTestVerdict {
  const buzzwords = [
    'synergy', 'synergize', 'leverage', 'leveraged', 'leveraging',
    'paradigm', 'paradigm shift',
    'disrupt', 'disruptive', 'disruption',
    'scalable', 'scalability',
    'robust',
    'innovative', 'innovation',
    'cutting-edge', 'cutting edge',
    'best-in-class', 'best in class',
    'world-class', 'world class',
    'game-changer', 'game changer', 'game-changing',
    'thought leader', 'thought leadership',
    'next-generation', 'next generation', 'next-gen',
    'bleeding edge', 'bleeding-edge',
    'holistic',
    'ecosystem',
    'bandwidth',
    'circle back',
    'deep dive',
    'move the needle',
    'low-hanging fruit',
    'value-add', 'value add',
    'core competency', 'core competencies',
    'best practices',
    'strategic', 'strategize',
    'proactive', 'proactively',
    'ninja', 'rockstar', 'guru', 'wizard',
    'passionate',
    'driven',
  ];
  
  const resumeText = extractResumeText(resume).toLowerCase();
  const words = resumeText.split(/\s+/);
  const totalWords = words.length;
  
  let buzzwordCount = 0;
  const foundBuzzwords = new Set<string>();
  
  buzzwords.forEach((buzzword) => {
    const regex = new RegExp(`\\b${escapeRegex(buzzword)}\\b`, 'gi');
    const matches = resumeText.match(regex);
    if (matches) {
      buzzwordCount += matches.length;
      foundBuzzwords.add(buzzword);
    }
  });
  
  // Calculate buzzword density
  const density = totalWords > 0 ? (buzzwordCount / totalWords) * 100 : 0;
  
  // Also consider unique buzzword count
  const uniqueBuzzwords = foundBuzzwords.size;
  
  if (density > 3 || uniqueBuzzwords > 8) return 'INFLATED';
  return 'CLEAN';
}

// =============================================================================
// Utility Functions
// =============================================================================

function hasStrongActionVerb(text: string): boolean {
  const strongActionVerbs = [
    'achieved', 'accelerated', 'architected', 'automated',
    'built', 'consolidated', 'created',
    'decreased', 'delivered', 'designed', 'developed', 'drove',
    'enabled', 'engineered', 'established', 'executed', 'expanded',
    'generated', 'grew',
    'implemented', 'improved', 'increased', 'integrated',
    'launched', 'led',
    'managed', 'migrated',
    'optimized', 'orchestrated',
    'pioneered',
    'reduced', 'reengineered', 'revamped',
    'scaled', 'spearheaded', 'streamlined',
    'transformed',
    'unified', 'upgraded',
  ];
  
  const firstWord = text.toLowerCase().split(/\s+/)[0];
  return strongActionVerbs.some((verb) => firstWord.startsWith(verb));
}

function extractResumeText(resume: Resume): string {
  const parts: string[] = [];
  
  if (resume.content.summary) {
    parts.push(resume.content.summary);
  }
  
  resume.content.experience.forEach((exp) => {
    parts.push(exp.title);
    exp.bullets.forEach((b) => parts.push(b.displayedText || b.originalText));
  });
  
  return parts.join(' ');
}

function escapeRegex(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// =============================================================================
// Exports
// =============================================================================

export {
  runKeywordRemovalTest,
  runRecruiterScanTest,
  runOverfittingTest,
  runGenericContentTest,
  runBuzzwordTest,
};
