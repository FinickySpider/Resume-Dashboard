/**
 * Resume Parsing Engine
 * Based on Master Design Document Section 3.1
 * 
 * Input: PDF / DOCX / text resume
 * Output: Structured ResumeParsed schema
 */

import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';

import { enhanceResumeParsingWithAI, type AIParserConfig } from './aiParser';

// Initialize PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

// =============================================================================
// Types
// =============================================================================

export interface ParsedBulletRaw {
  original: string;
  metrics: string[];
  skillsMentioned: string[];
  actionVerb?: string;
}

export interface ParsedExperience {
  company: string;
  title: string;
  dates: {
    start?: string;
    end?: string;
  };
  description?: string;
  bullets: ParsedBulletRaw[];
  rawText: string;
}

export interface ParsedEducation {
  institution: string;
  degree: string;
  field?: string;
  graduationDate?: string;
  gpa?: number;
  honors?: string[];
}

export interface ParsedContact {
  name?: string;
  email?: string;
  phone?: string;
  location?: string;
  linkedin?: string;
  portfolio?: string;
}

export interface ParsedResume {
  experience: ParsedExperience[];
  education: ParsedEducation[];
  skills: string[];
  contact: ParsedContact;
  rawOriginal: string;
}

// =============================================================================
// Skill Taxonomy
// =============================================================================

const SKILL_TAXONOMY: string[] = [
  // Programming Languages
  'Python', 'JavaScript', 'TypeScript', 'Java', 'C++', 'C#', 'Go', 'Rust', 'Ruby', 'PHP',
  'Swift', 'Kotlin', 'Scala', 'R', 'MATLAB', 'Perl', 'Shell', 'Bash', 'PowerShell', 'SQL',
  
  // Frontend
  'React', 'Angular', 'Vue', 'Vue.js', 'Next.js', 'Nuxt.js', 'Svelte', 'HTML', 'CSS',
  'SASS', 'SCSS', 'Tailwind', 'Bootstrap', 'Material UI', 'Redux', 'MobX', 'jQuery',
  
  // Backend
  'Node.js', 'Express', 'Django', 'Flask', 'FastAPI', 'Spring', 'Spring Boot', 'Rails',
  'Laravel', 'ASP.NET', '.NET', 'NestJS', 'GraphQL', 'REST', 'RESTful', 'gRPC',
  
  // Databases
  'MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Elasticsearch', 'DynamoDB', 'Cassandra',
  'Oracle', 'SQL Server', 'SQLite', 'Firebase', 'Supabase', 'Neo4j',
  
  // Cloud & DevOps
  'AWS', 'Azure', 'GCP', 'Google Cloud', 'Docker', 'Kubernetes', 'K8s', 'Terraform',
  'Jenkins', 'CI/CD', 'GitHub Actions', 'GitLab CI', 'CircleCI', 'Ansible', 'Puppet',
  'Chef', 'Nginx', 'Apache', 'Linux', 'Unix',
  
  // Data & ML
  'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'Keras', 'Scikit-learn',
  'Pandas', 'NumPy', 'Spark', 'Hadoop', 'Kafka', 'Airflow', 'Data Science', 'NLP',
  'Computer Vision', 'AI', 'LLM', 'OpenAI', 'GPT',
  
  // Tools & Others
  'Git', 'GitHub', 'GitLab', 'Bitbucket', 'Jira', 'Confluence', 'Slack', 'Figma',
  'Agile', 'Scrum', 'Kanban', 'TDD', 'Unit Testing', 'Jest', 'Pytest', 'Selenium',
  'Cypress', 'Postman', 'Swagger', 'OpenAPI', 'Microservices', 'API',
];

// Common action verbs for bullet points
const ACTION_VERBS: string[] = [
  'achieved', 'administered', 'analyzed', 'architected', 'automated', 'built',
  'collaborated', 'configured', 'contributed', 'coordinated', 'created', 'debugged',
  'delivered', 'deployed', 'designed', 'developed', 'documented', 'drove', 'enabled',
  'engineered', 'established', 'executed', 'expanded', 'facilitated', 'founded',
  'grew', 'guided', 'handled', 'helped', 'identified', 'implemented', 'improved',
  'increased', 'initiated', 'integrated', 'introduced', 'launched', 'led', 'leveraged',
  'maintained', 'managed', 'mentored', 'migrated', 'modernized', 'monitored', 'negotiated',
  'operated', 'optimized', 'orchestrated', 'organized', 'owned', 'partnered', 'performed',
  'pioneered', 'planned', 'presented', 'produced', 'programmed', 'proposed', 'provided',
  'published', 'rebuilt', 'reduced', 'refactored', 'refined', 'released', 'remediated',
  'reorganized', 'replaced', 'researched', 'resolved', 'reviewed', 'revitalized', 'saved',
  'scaled', 'secured', 'simplified', 'solved', 'spearheaded', 'standardized', 'started',
  'streamlined', 'strengthened', 'supervised', 'supported', 'taught', 'tested', 'trained',
  'transformed', 'transitioned', 'troubleshot', 'unified', 'updated', 'upgraded', 'utilized',
  'validated', 'worked', 'wrote',
];

// =============================================================================
// File Parsing Functions
// =============================================================================

export async function parseResumeFile(file: File, aiConfig?: AIParserConfig): Promise<ParsedResume> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  let rawText: string;

  switch (extension) {
    case 'pdf':
      rawText = await extractTextFromPDF(file);
      break;
    case 'docx':
      rawText = await extractTextFromDOCX(file);
      break;
    case 'txt':
    case 'md':
      rawText = await file.text();
      break;
    default:
      throw new Error(`Unsupported file format: ${extension}`);
  }

  // First, do basic regex-based parsing
  const basicParsed = parseResumeText(rawText);
  
  // If AI config is provided, enhance with AI
  if (aiConfig?.apiKey) {
    return enhanceResumeParsingWithAI(rawText, basicParsed, aiConfig);
  }
  
  return basicParsed;
}

async function extractTextFromPDF(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  
  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item: unknown) => (item as { str: string }).str)
      .join(' ');
    fullText += pageText + '\n';
  }
  
  return fullText;
}

async function extractTextFromDOCX(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}

// =============================================================================
// Main Parsing Logic
// =============================================================================

export function parseResumeText(rawText: string): ParsedResume {
  // 1. Segment by sections
  const sections = segmentBySections(rawText);
  
  // 2. Parse each section
  const experience = parseExperienceSection(sections.experience);
  const education = parseEducationSection(sections.education);
  const skills = parseSkillsSection(sections.skills, rawText);
  const contact = parseContactInfo(rawText);

  return {
    experience,
    education,
    skills,
    contact,
    rawOriginal: rawText,
  };
}

// =============================================================================
// Section Segmentation
// =============================================================================

interface ResumeSections {
  experience: string;
  education: string;
  skills: string;
  summary: string;
  other: string;
}

function segmentBySections(text: string): ResumeSections {
  const sections: ResumeSections = {
    experience: '',
    education: '',
    skills: '',
    summary: '',
    other: '',
  };

  // Common section headers
  const experienceHeaders = /(?:work\s+)?experience|employment|work\s+history|professional\s+experience/i;
  const educationHeaders = /education|academic|degree|university|college/i;
  const skillsHeaders = /skills|technical\s+skills|technologies|competencies|expertise/i;
  const summaryHeaders = /summary|objective|profile|about/i;

  // Split into lines and process
  const lines = text.split('\n');
  let currentSection: keyof ResumeSections = 'other';

  for (const line of lines) {
    const trimmedLine = line.trim();
    
    // Check if this line is a section header
    if (experienceHeaders.test(trimmedLine) && trimmedLine.length < 50) {
      currentSection = 'experience';
      continue;
    } else if (educationHeaders.test(trimmedLine) && trimmedLine.length < 50) {
      currentSection = 'education';
      continue;
    } else if (skillsHeaders.test(trimmedLine) && trimmedLine.length < 50) {
      currentSection = 'skills';
      continue;
    } else if (summaryHeaders.test(trimmedLine) && trimmedLine.length < 50) {
      currentSection = 'summary';
      continue;
    }

    // Add line to current section
    sections[currentSection] += trimmedLine + '\n';
  }

  return sections;
}

// =============================================================================
// Experience Parsing
// =============================================================================

function parseExperienceSection(text: string): ParsedExperience[] {
  if (!text.trim()) return [];

  const experiences: ParsedExperience[] = [];
  
  // Split by common patterns that indicate new job entries
  // Look for patterns like "Company Name - Title" or "Title at Company" followed by dates
  const datePattern = /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|May|June|July|August|September|October|November|December)\s*\d{4}|(?:\d{1,2}\/\d{4})|(?:\d{4})\s*[-–—]\s*(?:Present|Current|Now|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|May|June|July|August|September|October|November|December|\d{4})/gi;
  
  // Find potential experience blocks by looking for date patterns
  const lines = text.split('\n').filter(l => l.trim());
  let currentBlock: string[] = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const hasDate = datePattern.test(line);
    datePattern.lastIndex = 0; // Reset regex state
    
    // If this line has a date and we have accumulated content, it might be a new entry
    if (hasDate && currentBlock.length > 0) {
      // Parse the previous block
      const exp = parseExperienceBlock(currentBlock.join('\n'));
      if (exp) experiences.push(exp);
      currentBlock = [line];
    } else {
      currentBlock.push(line);
    }
  }
  
  // Parse the last block
  if (currentBlock.length > 0) {
    const exp = parseExperienceBlock(currentBlock.join('\n'));
    if (exp) experiences.push(exp);
  }

  return experiences;
}

function parseExperienceBlock(block: string): ParsedExperience | null {
  const lines = block.split('\n').filter(l => l.trim());
  if (lines.length === 0) return null;

  // Extract dates from the block
  const dates = extractDates(block);
  
  // First line is usually title/company
  const firstLine = lines[0];
  const { title, company } = extractTitleAndCompany(firstLine);

  // Extract bullets
  const bullets = extractBullets(lines.slice(1));

  if (!company && !title) return null;

  return {
    company: company || 'Unknown Company',
    title: title || 'Unknown Position',
    dates,
    bullets,
    rawText: block,
  };
}

function extractTitleAndCompany(line: string): { title: string; company: string } {
  // Common patterns:
  // "Software Engineer at Google"
  // "Google - Software Engineer"
  // "Software Engineer | Google"
  // "Software Engineer, Google Inc."
  
  let title = '';
  let company = '';

  // Pattern: "Title at Company"
  const atMatch = line.match(/^(.+?)\s+at\s+(.+)$/i);
  if (atMatch) {
    title = atMatch[1].trim();
    company = atMatch[2].trim();
    return { title, company };
  }

  // Pattern: "Company - Title" or "Company | Title"
  const separatorMatch = line.match(/^(.+?)\s*[-|–—]\s*(.+)$/);
  if (separatorMatch) {
    // Determine which is company vs title based on common patterns
    const part1 = separatorMatch[1].trim();
    const part2 = separatorMatch[2].trim();
    
    // Titles often contain words like Engineer, Manager, Developer, etc.
    const titleKeywords = /engineer|developer|manager|director|analyst|designer|architect|lead|senior|junior|specialist|consultant/i;
    
    if (titleKeywords.test(part1)) {
      title = part1;
      company = part2;
    } else if (titleKeywords.test(part2)) {
      company = part1;
      title = part2;
    } else {
      company = part1;
      title = part2;
    }
    return { title, company };
  }

  // Pattern: "Title, Company"
  const commaMatch = line.match(/^(.+?),\s*(.+)$/);
  if (commaMatch) {
    title = commaMatch[1].trim();
    company = commaMatch[2].trim();
    return { title, company };
  }

  // Fallback: assume the whole line is the title
  title = line.trim();
  return { title, company };
}

function extractDates(text: string): { start?: string; end?: string } {
  const datePattern = /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|January|February|March|April|May|June|July|August|September|October|November|December)\s*\d{4}|\d{1,2}\/\d{4}|\d{4})/gi;
  const matches = text.match(datePattern);
  
  if (!matches || matches.length === 0) return {};
  
  // Check for "Present" or "Current"
  const presentPattern = /present|current|now/i;
  const hasPresent = presentPattern.test(text);

  return {
    start: matches[0],
    end: hasPresent ? 'Present' : (matches[1] || undefined),
  };
}

function extractBullets(lines: string[]): ParsedBulletRaw[] {
  const bullets: ParsedBulletRaw[] = [];
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    
    // Skip if it looks like a company/title line (usually short without bullet markers)
    if (trimmed.length < 20 && !trimmed.startsWith('•') && !trimmed.startsWith('-') && !trimmed.startsWith('*')) {
      continue;
    }
    
    // Remove bullet markers
    const cleanedLine = trimmed.replace(/^[•\-*▪◦]\s*/, '');
    if (!cleanedLine) continue;

    bullets.push({
      original: cleanedLine,
      metrics: extractMetrics(cleanedLine),
      skillsMentioned: extractSkillsFromText(cleanedLine),
      actionVerb: extractActionVerb(cleanedLine),
    });
  }

  return bullets;
}

// =============================================================================
// Education Parsing
// =============================================================================

function parseEducationSection(text: string): ParsedEducation[] {
  if (!text.trim()) return [];

  const education: ParsedEducation[] = [];
  const lines = text.split('\n').filter(l => l.trim());
  
  let currentEdu: Partial<ParsedEducation> = {};
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    // Look for degree patterns
    const degreePatterns = /(?:bachelor|master|ph\.?d|associate|b\.?s\.?|b\.?a\.?|m\.?s\.?|m\.?a\.?|m\.?b\.?a\.?)/i;
    const hasDegree = degreePatterns.test(trimmed);
    
    // Look for institution patterns (usually ends with University, College, Institute)
    const institutionPatterns = /university|college|institute|school/i;
    const hasInstitution = institutionPatterns.test(trimmed);
    
    // Look for date
    const dateMatch = trimmed.match(/\d{4}/);
    
    if (hasDegree || hasInstitution) {
      // Save previous education if exists
      if (currentEdu.institution || currentEdu.degree) {
        education.push({
          institution: currentEdu.institution || 'Unknown',
          degree: currentEdu.degree || 'Degree',
          field: currentEdu.field,
          graduationDate: currentEdu.graduationDate,
          gpa: currentEdu.gpa,
        });
        currentEdu = {};
      }
      
      if (hasInstitution) {
        currentEdu.institution = trimmed.replace(/[,\-–—|].*$/, '').trim();
      }
      if (hasDegree) {
        currentEdu.degree = extractDegree(trimmed);
        currentEdu.field = extractFieldOfStudy(trimmed);
      }
    }
    
    if (dateMatch) {
      currentEdu.graduationDate = dateMatch[0];
    }
    
    // Look for GPA
    const gpaMatch = trimmed.match(/gpa:?\s*([\d.]+)/i);
    if (gpaMatch) {
      currentEdu.gpa = parseFloat(gpaMatch[1]);
    }
  }
  
  // Save last education
  if (currentEdu.institution || currentEdu.degree) {
    education.push({
      institution: currentEdu.institution || 'Unknown',
      degree: currentEdu.degree || 'Degree',
      field: currentEdu.field,
      graduationDate: currentEdu.graduationDate,
      gpa: currentEdu.gpa,
    });
  }

  return education;
}

function extractDegree(text: string): string {
  const degreeMap: Record<string, string> = {
    'bachelor': "Bachelor's",
    'b.s.': 'B.S.',
    'bs': 'B.S.',
    'b.a.': 'B.A.',
    'ba': 'B.A.',
    'master': "Master's",
    'm.s.': 'M.S.',
    'ms': 'M.S.',
    'm.a.': 'M.A.',
    'ma': 'M.A.',
    'mba': 'MBA',
    'm.b.a.': 'MBA',
    'ph.d': 'Ph.D.',
    'phd': 'Ph.D.',
    'associate': "Associate's",
  };

  const lowerText = text.toLowerCase();
  for (const [pattern, degree] of Object.entries(degreeMap)) {
    if (lowerText.includes(pattern)) {
      return degree;
    }
  }

  return text.split(/[,\-–—|]/)[0].trim();
}

function extractFieldOfStudy(text: string): string | undefined {
  const inMatch = text.match(/(?:in|of)\s+([^,\-–—|(]+)/i);
  if (inMatch) {
    return inMatch[1].trim();
  }
  return undefined;
}

// =============================================================================
// Skills Parsing
// =============================================================================

function parseSkillsSection(skillsText: string, fullText: string): string[] {
  const foundSkills = new Set<string>();
  
  // First, extract from skills section
  if (skillsText) {
    const skillsFromSection = extractSkillsFromText(skillsText);
    skillsFromSection.forEach(s => foundSkills.add(s));
  }
  
  // Then, scan the full document for additional skills
  const skillsFromFull = extractSkillsFromText(fullText);
  skillsFromFull.forEach(s => foundSkills.add(s));

  return Array.from(foundSkills);
}

function extractSkillsFromText(text: string): string[] {
  const foundSkills: string[] = [];

  for (const skill of SKILL_TAXONOMY) {
    // Create regex for case-insensitive word boundary matching
    const regex = new RegExp(`\\b${escapeRegex(skill)}\\b`, 'i');
    if (regex.test(text)) {
      foundSkills.push(skill);
    }
  }

  return foundSkills;
}

// =============================================================================
// Contact Parsing
// =============================================================================

function parseContactInfo(text: string): ParsedContact {
  const contact: ParsedContact = {};

  // Email
  const emailMatch = text.match(/[\w.-]+@[\w.-]+\.\w+/);
  if (emailMatch) {
    contact.email = emailMatch[0];
  }

  // Phone
  const phoneMatch = text.match(/(?:\+\d{1,2}\s?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
  if (phoneMatch) {
    contact.phone = phoneMatch[0];
  }

  // LinkedIn
  const linkedinMatch = text.match(/linkedin\.com\/in\/[\w-]+/i);
  if (linkedinMatch) {
    contact.linkedin = `https://${linkedinMatch[0]}`;
  }

  // Name - usually at the beginning, first line with substantial text
  const lines = text.split('\n').filter(l => l.trim());
  for (const line of lines.slice(0, 5)) {
    const trimmed = line.trim();
    // Skip if it looks like an email, phone, or URL
    if (trimmed.includes('@') || /\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/.test(trimmed) || trimmed.includes('http')) {
      continue;
    }
    // Name is usually 2-4 words, all capitalized or title case
    if (/^[A-Z][a-z]+(\s+[A-Z][a-z]+){1,3}$/.test(trimmed) || trimmed.length < 40) {
      contact.name = trimmed;
      break;
    }
  }

  // Location - look for city, state patterns
  const locationMatch = text.match(/(?:^|\s)([A-Z][a-z]+(?:\s[A-Z][a-z]+)?,\s*[A-Z]{2}(?:\s*\d{5})?)/m);
  if (locationMatch) {
    contact.location = locationMatch[1].trim();
  }

  return contact;
}

// =============================================================================
// Utility Functions
// =============================================================================

function extractMetrics(text: string): string[] {
  const metrics: string[] = [];
  
  // Percentages
  const percentages = text.match(/\d+(?:\.\d+)?%/g);
  if (percentages) metrics.push(...percentages);
  
  // Dollar amounts
  const dollars = text.match(/\$[\d,]+(?:\.\d{2})?(?:\s*(?:million|billion|M|B|K))?/gi);
  if (dollars) metrics.push(...dollars);
  
  // Numbers with context
  const numbersWithContext = text.match(/\d+(?:,\d{3})*(?:\+)?\s*(?:users?|customers?|clients?|employees?|team\s*members?|engineers?|developers?)/gi);
  if (numbersWithContext) metrics.push(...numbersWithContext);
  
  // Time improvements
  const timeImprovements = text.match(/\d+(?:\.\d+)?x\s*(?:faster|slower|improvement)?/gi);
  if (timeImprovements) metrics.push(...timeImprovements);

  return metrics;
}

function extractActionVerb(text: string): string | undefined {
  const words = text.toLowerCase().split(/\s+/);
  for (const word of words.slice(0, 3)) {
    const cleanWord = word.replace(/[^a-z]/g, '');
    if (ACTION_VERBS.includes(cleanWord)) {
      return cleanWord;
    }
  }
  return undefined;
}

function escapeRegex(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
