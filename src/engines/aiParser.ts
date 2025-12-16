/**
 * AI-Enhanced Parsing Utility
 * Uses LLM to extract structured data from resumes and job descriptions
 * when standard regex parsing might miss information
 */

import type { ParsedResume, ParsedExperience, ParsedEducation, ParsedContact } from './resumeParser';
import type { ParsedJD, ExtractedSkill, SkillsExtracted } from '../types';

// =============================================================================
// Types
// =============================================================================

export interface AIParserConfig {
  apiKey: string;
  model?: string;
}

// =============================================================================
// Resume Parsing with AI
// =============================================================================

export async function enhanceResumeParsingWithAI(
  rawText: string,
  basicParsed: ParsedResume,
  config: AIParserConfig
): Promise<ParsedResume> {
  const systemPrompt = `You are an expert resume parser. Extract structured information from the resume text.
Output ONLY valid JSON with no additional text or explanation.`;

  const userPrompt = `Parse this resume and extract ALL information. Be thorough - don't miss any skills, experiences, or education.

RESUME TEXT:
${rawText.substring(0, 8000)}

Return a JSON object with this structure:
{
  "contact": {
    "name": "full name",
    "email": "email address",
    "phone": "phone number",
    "location": "city, state or location",
    "linkedin": "linkedin URL if present",
    "portfolio": "portfolio/website URL if present"
  },
  "skills": ["skill1", "skill2", ...],
  "experience": [
    {
      "company": "company name",
      "title": "job title",
      "startDate": "YYYY-MM or Month YYYY",
      "endDate": "YYYY-MM or Month YYYY or Present",
      "bullets": ["achievement 1", "achievement 2", ...]
    }
  ],
  "education": [
    {
      "institution": "school name",
      "degree": "degree type",
      "field": "field of study",
      "graduationDate": "YYYY or Month YYYY"
    }
  ]
}`;

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.1, // Low temperature for consistent parsing
        max_tokens: 3000,
      }),
    });

    if (!response.ok) {
      console.error('AI parsing failed, using basic parsing');
      return basicParsed;
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content?.trim();
    
    if (!content) {
      return basicParsed;
    }

    // Extract JSON from response (handle potential markdown code blocks)
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return basicParsed;
    }

    const aiParsed = JSON.parse(jsonMatch[0]);
    
    // Merge AI parsed data with basic parsed data (AI takes priority for filled fields)
    return mergeResumeData(basicParsed, aiParsed, rawText);
  } catch (error) {
    console.error('AI resume parsing failed:', error);
    return basicParsed;
  }
}

function mergeResumeData(
  basic: ParsedResume,
  ai: {
    contact?: Partial<ParsedContact>;
    skills?: string[];
    experience?: Array<{
      company: string;
      title: string;
      startDate?: string;
      endDate?: string;
      bullets?: string[];
    }>;
    education?: Array<{
      institution: string;
      degree: string;
      field?: string;
      graduationDate?: string;
    }>;
  },
  rawText: string
): ParsedResume {
  // Merge contact info (AI values take priority if present)
  const contact: ParsedContact = {
    name: ai.contact?.name || basic.contact.name,
    email: ai.contact?.email || basic.contact.email,
    phone: ai.contact?.phone || basic.contact.phone,
    location: ai.contact?.location || basic.contact.location,
    linkedin: ai.contact?.linkedin || basic.contact.linkedin,
    portfolio: ai.contact?.portfolio || basic.contact.portfolio,
  };

  // Merge skills (combine and deduplicate)
  const allSkills = new Set([
    ...basic.skills.map(s => s.toLowerCase()),
    ...(ai.skills || []).map(s => s.toLowerCase()),
  ]);
  // Preserve original casing from AI if available
  const skills = Array.from(allSkills).map(skill => {
    const aiSkill = ai.skills?.find(s => s.toLowerCase() === skill);
    const basicSkill = basic.skills.find(s => s.toLowerCase() === skill);
    return aiSkill || basicSkill || skill;
  });

  // Use AI experience if it has more/better data
  const experience: ParsedExperience[] = (ai.experience && ai.experience.length > 0)
    ? ai.experience.map(exp => ({
        company: exp.company,
        title: exp.title,
        dates: {
          start: exp.startDate,
          end: exp.endDate,
        },
        bullets: (exp.bullets || []).map(b => ({
          original: b,
          metrics: extractMetrics(b),
          skillsMentioned: [],
          actionVerb: extractActionVerb(b),
        })),
        rawText: '',
      }))
    : basic.experience;

  // Use AI education if it has more/better data
  const education: ParsedEducation[] = (ai.education && ai.education.length > 0)
    ? ai.education.map(edu => ({
        institution: edu.institution,
        degree: edu.degree,
        field: edu.field,
        graduationDate: edu.graduationDate,
      }))
    : basic.education;

  return {
    contact,
    skills,
    experience,
    education,
    rawOriginal: rawText,
  };
}

// =============================================================================
// Job Description Parsing with AI
// =============================================================================

export async function enhanceJDParsingWithAI(
  jdText: string,
  basicParsed: ParsedJD,
  config: AIParserConfig
): Promise<ParsedJD> {
  const systemPrompt = `You are an expert job description analyzer. Extract structured information from the job description.
Output ONLY valid JSON with no additional text or explanation.`;

  const userPrompt = `Parse this job description and extract ALL requirements, skills, and information. Be thorough.

JOB DESCRIPTION:
${jdText.substring(0, 8000)}

Return a JSON object with this structure:
{
  "title": "job title",
  "company": "company name if mentioned",
  "location": "job location",
  "jobType": "remote" | "hybrid" | "onsite" | "unknown",
  "summary": "brief 1-2 sentence summary of the role",
  "responsibilities": ["responsibility 1", "responsibility 2", ...],
  "requiredSkills": ["required skill 1", "required skill 2", ...],
  "preferredSkills": ["preferred skill 1", "preferred skill 2", ...],
  "technicalSkills": ["tech skill 1", "tech skill 2", ...],
  "softSkills": ["soft skill 1", "soft skill 2", ...],
  "experienceYears": "e.g., 3-5 years or 5+",
  "seniorityLevel": "junior" | "mid" | "senior" | "lead" | "executive",
  "education": "education requirements if any",
  "benefits": ["benefit 1", "benefit 2", ...],
  "salary": "salary range if mentioned"
}`;

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.1,
        max_tokens: 3000,
      }),
    });

    if (!response.ok) {
      console.error('AI JD parsing failed, using basic parsing');
      return basicParsed;
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content?.trim();
    
    if (!content) {
      return basicParsed;
    }

    // Extract JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return basicParsed;
    }

    const aiParsed = JSON.parse(jsonMatch[0]);
    
    // Merge AI parsed data with basic parsed data
    return mergeJDData(basicParsed, aiParsed);
  } catch (error) {
    console.error('AI JD parsing failed:', error);
    return basicParsed;
  }
}

function mergeJDData(
  basic: ParsedJD,
  ai: {
    title?: string;
    company?: string;
    location?: string;
    jobType?: string;
    summary?: string;
    responsibilities?: string[];
    requiredSkills?: string[];
    preferredSkills?: string[];
    technicalSkills?: string[];
    softSkills?: string[];
    experienceYears?: string;
    seniorityLevel?: string;
    education?: string;
    benefits?: string[];
    salary?: string;
  }
): ParsedJD {
  // Build enhanced skills extracted
  const technicalSkills: ExtractedSkill[] = [
    ...basic.skillsExtracted.technical,
  ];
  
  // Add AI-detected technical skills
  if (ai.technicalSkills) {
    const requiredSet = new Set((ai.requiredSkills || []).map(s => s.toLowerCase()));
    for (const skill of ai.technicalSkills) {
      if (!technicalSkills.some(s => s.skill.toLowerCase() === skill.toLowerCase())) {
        technicalSkills.push({
          skill,
          frequency: 1,
          importanceRank: requiredSet.has(skill.toLowerCase()) ? 1 : 2,
          isRequired: requiredSet.has(skill.toLowerCase()),
        });
      }
    }
  }

  // Build soft skills set
  const softSkills = new Set([
    ...basic.skillsExtracted.softSkills,
    ...(ai.softSkills || []),
  ]);

  const skillsExtracted: SkillsExtracted = {
    technical: technicalSkills,
    softSkills: Array.from(softSkills),
    tools: basic.skillsExtracted.tools,
  };

  // Merge responsibilities
  const responsibilities = ai.responsibilities && ai.responsibilities.length > 0
    ? ai.responsibilities
    : basic.responsibilities;

  // Merge requirements
  const requirements = {
    required: ai.requiredSkills && ai.requiredSkills.length > 0
      ? ai.requiredSkills
      : basic.requirements.required,
    preferred: ai.preferredSkills && ai.preferredSkills.length > 0
      ? ai.preferredSkills
      : basic.requirements.preferred,
  };

  // Map AI job type to valid type
  const mapJobType = (type?: string): 'full_time' | 'part_time' | 'contract' | 'remote' => {
    if (!type) return basic.jobType;
    const lower = type.toLowerCase();
    if (lower === 'remote') return 'remote';
    if (lower.includes('part')) return 'part_time';
    if (lower.includes('contract') || lower.includes('freelance')) return 'contract';
    return 'full_time';
  };

  return {
    summary: ai.summary || basic.summary,
    responsibilities,
    requirements,
    skillsExtracted,
    location: ai.location || basic.location,
    jobType: mapJobType(ai.jobType),
  };
}

// =============================================================================
// Helper Functions
// =============================================================================

function extractMetrics(text: string): string[] {
  const metricPatterns = [
    /\d+%/g,
    /\$[\d,]+[KMB]?/gi,
    /\d+[xX]/g,
    /\d+\+?\s*(users?|customers?|clients?|team members?|engineers?)/gi,
    /\d+\s*(million|thousand|hundred)/gi,
  ];

  const metrics: string[] = [];
  for (const pattern of metricPatterns) {
    const matches = text.match(pattern);
    if (matches) {
      metrics.push(...matches);
    }
  }
  return metrics;
}

function extractActionVerb(text: string): string | undefined {
  const actionVerbs = [
    'achieved', 'administered', 'analyzed', 'architected', 'automated', 'built',
    'collaborated', 'configured', 'contributed', 'coordinated', 'created', 'debugged',
    'delivered', 'deployed', 'designed', 'developed', 'documented', 'drove', 'enabled',
    'engineered', 'established', 'executed', 'expanded', 'facilitated', 'founded',
    'grew', 'guided', 'handled', 'helped', 'identified', 'implemented', 'improved',
    'increased', 'initiated', 'integrated', 'introduced', 'launched', 'led', 'leveraged',
    'maintained', 'managed', 'mentored', 'migrated', 'modernized', 'monitored',
    'optimized', 'orchestrated', 'organized', 'owned', 'partnered', 'performed',
    'pioneered', 'planned', 'presented', 'produced', 'programmed', 'provided',
    'rebuilt', 'reduced', 'refactored', 'released', 'resolved', 'reviewed',
    'scaled', 'secured', 'simplified', 'solved', 'spearheaded', 'standardized',
    'streamlined', 'strengthened', 'supervised', 'supported', 'tested', 'trained',
    'transformed', 'troubleshot', 'unified', 'updated', 'upgraded', 'utilized',
  ];

  const words = text.toLowerCase().split(/\s+/);
  for (const word of words) {
    if (actionVerbs.includes(word)) {
      return word;
    }
  }
  return undefined;
}
