/**
 * Job Description Decomposition Engine
 * Based on Master Design Document Section 3.2
 * 
 * Input: Job description (text or URL)
 * Output: Structured JobDescriptionParsed schema
 */

import type { ParsedJD, ExtractedSkill, SeniorityLevel, SkillsExtracted } from '../types';
import { enhanceJDParsingWithAI, type AIParserConfig } from './aiParser';

// =============================================================================
// Skill Taxonomy (Extended for JD parsing)
// =============================================================================

const TECH_SKILLS: string[] = [
  // Programming Languages
  'Python', 'JavaScript', 'TypeScript', 'Java', 'C++', 'C#', 'Go', 'Golang', 'Rust', 'Ruby', 'PHP',
  'Swift', 'Kotlin', 'Scala', 'R', 'MATLAB', 'Perl', 'Shell', 'Bash', 'PowerShell', 'SQL',
  
  // Frontend
  'React', 'React.js', 'Angular', 'Vue', 'Vue.js', 'Next.js', 'Nuxt.js', 'Svelte', 'HTML', 'HTML5',
  'CSS', 'CSS3', 'SASS', 'SCSS', 'Less', 'Tailwind', 'TailwindCSS', 'Bootstrap', 'Material UI',
  'Redux', 'MobX', 'Zustand', 'jQuery', 'Webpack', 'Vite', 'Rollup', 'Parcel',
  
  // Backend
  'Node.js', 'Node', 'Express', 'Express.js', 'Django', 'Flask', 'FastAPI', 'Spring', 'Spring Boot',
  'Rails', 'Ruby on Rails', 'Laravel', 'ASP.NET', '.NET', '.NET Core', 'NestJS', 'Koa',
  
  // APIs
  'GraphQL', 'REST', 'RESTful', 'gRPC', 'WebSocket', 'WebSockets', 'API', 'APIs', 'OpenAPI', 'Swagger',
  
  // Databases
  'MySQL', 'PostgreSQL', 'Postgres', 'MongoDB', 'Redis', 'Elasticsearch', 'DynamoDB',
  'Cassandra', 'Oracle', 'SQL Server', 'MSSQL', 'SQLite', 'Firebase', 'Firestore',
  'Supabase', 'Neo4j', 'CouchDB', 'MariaDB', 'InfluxDB', 'TimescaleDB',
  
  // Cloud
  'AWS', 'Amazon Web Services', 'Azure', 'Microsoft Azure', 'GCP', 'Google Cloud', 'Google Cloud Platform',
  'EC2', 'S3', 'Lambda', 'ECS', 'EKS', 'CloudFormation', 'CloudWatch', 'RDS',
  'Heroku', 'Vercel', 'Netlify', 'DigitalOcean', 'Linode',
  
  // DevOps & Infrastructure
  'Docker', 'Kubernetes', 'K8s', 'Terraform', 'Pulumi', 'Ansible', 'Puppet', 'Chef',
  'Jenkins', 'CircleCI', 'Travis CI', 'GitHub Actions', 'GitLab CI', 'ArgoCD',
  'Prometheus', 'Grafana', 'Datadog', 'New Relic', 'Splunk', 'ELK', 'Nginx', 'Apache',
  'CI/CD', 'DevOps', 'SRE', 'Site Reliability', 'Infrastructure as Code', 'IaC',
  
  // Data & ML
  'Machine Learning', 'ML', 'Deep Learning', 'DL', 'TensorFlow', 'PyTorch', 'Keras',
  'Scikit-learn', 'sklearn', 'Pandas', 'NumPy', 'Spark', 'Apache Spark', 'PySpark',
  'Hadoop', 'Kafka', 'Apache Kafka', 'Airflow', 'Apache Airflow', 'DBT', 'Snowflake',
  'BigQuery', 'Redshift', 'Data Science', 'Data Engineering', 'ETL', 'Data Pipeline',
  'NLP', 'Natural Language Processing', 'Computer Vision', 'CV', 'AI', 'Artificial Intelligence',
  'LLM', 'Large Language Model', 'GPT', 'OpenAI', 'Langchain', 'RAG',
  
  // Mobile
  'iOS', 'Android', 'React Native', 'Flutter', 'Xamarin', 'SwiftUI', 'Jetpack Compose',
  
  // Security
  'OAuth', 'OAuth2', 'JWT', 'SAML', 'SSO', 'RBAC', 'Security', 'Cybersecurity',
  'Penetration Testing', 'OWASP', 'Encryption', 'SSL', 'TLS',
  
  // Testing
  'Jest', 'Mocha', 'Cypress', 'Selenium', 'Playwright', 'Pytest', 'JUnit', 'TestNG',
  'Unit Testing', 'Integration Testing', 'E2E Testing', 'TDD', 'BDD',
  
  // Version Control
  'Git', 'GitHub', 'GitLab', 'Bitbucket', 'SVN',
  
  // Project Management / Methodologies
  'Agile', 'Scrum', 'Kanban', 'SAFe', 'Jira', 'Confluence', 'Asana', 'Monday.com',
  'Trello', 'Linear',
];

const SOFT_SKILLS: string[] = [
  'communication', 'leadership', 'teamwork', 'collaboration', 'problem solving',
  'problem-solving', 'critical thinking', 'time management', 'adaptability',
  'creativity', 'attention to detail', 'detail-oriented', 'self-motivated',
  'self-starter', 'interpersonal', 'presentation', 'negotiation', 'mentoring',
  'coaching', 'project management', 'stakeholder management', 'cross-functional',
  'fast-paced', 'dynamic environment', 'multitasking', 'prioritization',
];

// Seniority indicators
const SENIORITY_INDICATORS: Record<SeniorityLevel, string[]> = {
  junior: ['junior', 'entry level', 'entry-level', 'associate', 'graduate', 'intern', '0-2 years', '1-2 years', 'new grad'],
  mid: ['mid-level', 'mid level', 'intermediate', '2-5 years', '3-5 years', '2+ years', '3+ years'],
  senior: ['senior', 'sr.', 'sr ', 'lead', 'principal', '5+ years', '5-7 years', '7+ years', 'experienced'],
  lead: ['lead', 'tech lead', 'team lead', 'staff', 'principal', 'architect', '8+ years', '10+ years'],
  executive: ['director', 'vp', 'vice president', 'cto', 'cio', 'chief', 'head of', 'executive'],
};

// =============================================================================
// Main Parsing Function
// =============================================================================

export function parseJobDescription(jdText: string): ParsedJD {
  // 1. Segment JD into sections
  const sections = segmentJD(jdText);
  
  // 2. Extract skills
  const skillsExtracted = extractAllSkills(jdText, sections);
  
  // 3. Detect seniority level
  const seniorityLevel = detectSeniority(jdText);
  
  // 4. Calculate complexity score
  void scoreJobComplexity(jdText, skillsExtracted); // Evaluated for side effects, may be used later
  
  // 5. Detect job type
  const jobType = detectJobType(jdText);
  
  // 6. Generate summary
  const summary = generateJDSummary(skillsExtracted, seniorityLevel);
  
  return {
    summary,
    responsibilities: sections.responsibilities,
    requirements: {
      required: sections.required,
      preferred: sections.preferred,
    },
    skillsExtracted,
    location: extractLocation(jdText),
    jobType,
  };
}

/**
 * Parse job description with optional AI enhancement
 * AI will extract skills and requirements that regex might miss
 */
export async function parseJobDescriptionWithAI(
  jdText: string,
  aiConfig?: AIParserConfig
): Promise<ParsedJD> {
  // First, do basic regex-based parsing
  const basicParsed = parseJobDescription(jdText);
  
  // If AI config is provided, enhance with AI
  if (aiConfig?.apiKey) {
    return enhanceJDParsingWithAI(jdText, basicParsed, aiConfig);
  }
  
  return basicParsed;
}

// =============================================================================
// Section Segmentation
// =============================================================================

interface JDSections {
  responsibilities: string[];
  required: string[];
  preferred: string[];
  benefits: string[];
  about: string;
}

function segmentJD(text: string): JDSections {
  const sections: JDSections = {
    responsibilities: [],
    required: [],
    preferred: [],
    benefits: [],
    about: '',
  };

  // Define section header patterns
  const responsibilityHeaders = /responsibilities|what you['']ll do|your role|duties|key responsibilities|about the role/i;
  const requiredHeaders = /requirements|qualifications|what you['']ll need|must have|required|minimum qualifications/i;
  const preferredHeaders = /nice to have|preferred|bonus|plus|ideal|desired/i;
  const benefitsHeaders = /benefits|perks|what we offer|compensation/i;
  const aboutHeaders = /about us|about the company|who we are/i;

  const lines = text.split('\n');
  let currentSection: keyof JDSections | 'unknown' = 'unknown';

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Check for section headers
    if (responsibilityHeaders.test(trimmed) && trimmed.length < 60) {
      currentSection = 'responsibilities';
      continue;
    } else if (preferredHeaders.test(trimmed) && trimmed.length < 60) {
      currentSection = 'preferred';
      continue;
    } else if (requiredHeaders.test(trimmed) && trimmed.length < 60) {
      currentSection = 'required';
      continue;
    } else if (benefitsHeaders.test(trimmed) && trimmed.length < 60) {
      currentSection = 'benefits';
      continue;
    } else if (aboutHeaders.test(trimmed) && trimmed.length < 60) {
      currentSection = 'about';
      continue;
    }

    // Extract bullet points
    const cleanedLine = trimmed.replace(/^[•\-*▪◦●○]\s*/, '').trim();
    if (!cleanedLine) continue;

    if (currentSection === 'responsibilities') {
      sections.responsibilities.push(cleanedLine);
    } else if (currentSection === 'required') {
      sections.required.push(cleanedLine);
    } else if (currentSection === 'preferred') {
      sections.preferred.push(cleanedLine);
    } else if (currentSection === 'benefits') {
      sections.benefits.push(cleanedLine);
    } else if (currentSection === 'about') {
      sections.about += cleanedLine + ' ';
    }
  }

  // If no clear sections found, try to infer from content
  if (sections.required.length === 0 && sections.responsibilities.length === 0) {
    const allBullets = extractAllBullets(text);
    // Heuristic: first half are likely responsibilities, second half requirements
    const midpoint = Math.floor(allBullets.length / 2);
    sections.responsibilities = allBullets.slice(0, midpoint);
    sections.required = allBullets.slice(midpoint);
  }

  return sections;
}

function extractAllBullets(text: string): string[] {
  const bullets: string[] = [];
  const lines = text.split('\n');
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    
    // Check if it looks like a bullet point
    if (/^[•\-*▪◦●○]\s/.test(trimmed) || /^\d+[.)]\s/.test(trimmed)) {
      const cleanedLine = trimmed.replace(/^[•\-*▪◦●○\d.)\s]+/, '').trim();
      if (cleanedLine.length > 10) {
        bullets.push(cleanedLine);
      }
    }
  }
  
  return bullets;
}

// =============================================================================
// Skill Extraction
// =============================================================================

function extractAllSkills(text: string, sections: JDSections): SkillsExtracted {
  const technicalSkills: ExtractedSkill[] = [];
  const foundTechSkills = new Map<string, { count: number; inRequired: boolean }>();
  
  // Count occurrences in full text
  for (const skill of TECH_SKILLS) {
    const regex = new RegExp(`\\b${escapeRegex(skill)}\\b`, 'gi');
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      const normalizedSkill = normalizeSkillName(skill);
      const existing = foundTechSkills.get(normalizedSkill);
      const inRequired = sections.required.some(req => 
        new RegExp(`\\b${escapeRegex(skill)}\\b`, 'i').test(req)
      );
      
      if (existing) {
        existing.count += matches.length;
        existing.inRequired = existing.inRequired || inRequired;
      } else {
        foundTechSkills.set(normalizedSkill, {
          count: matches.length,
          inRequired,
        });
      }
    }
  }

  // Convert to array and rank
  let rank = 1;
  const sortedSkills = Array.from(foundTechSkills.entries())
    .sort((a, b) => {
      // Required skills first, then by frequency
      if (a[1].inRequired !== b[1].inRequired) {
        return a[1].inRequired ? -1 : 1;
      }
      return b[1].count - a[1].count;
    });

  for (const [skill, data] of sortedSkills) {
    technicalSkills.push({
      skill,
      frequency: data.count,
      importanceRank: rank++,
      isRequired: data.inRequired,
    });
  }

  // Extract soft skills
  const softSkills: string[] = [];
  for (const skill of SOFT_SKILLS) {
    const regex = new RegExp(`\\b${escapeRegex(skill)}\\b`, 'gi');
    if (regex.test(text)) {
      softSkills.push(skill);
    }
  }

  // Extract tools (subset of tech skills that are primarily tools)
  const toolKeywords = ['jira', 'confluence', 'slack', 'figma', 'notion', 'github', 'gitlab', 'bitbucket', 'jenkins', 'datadog', 'splunk', 'grafana'];
  const tools = technicalSkills
    .filter(s => toolKeywords.some(t => s.skill.toLowerCase().includes(t)))
    .map(s => s.skill);

  return {
    technical: technicalSkills,
    softSkills,
    tools,
  };
}

function normalizeSkillName(skill: string): string {
  // Normalize common variations
  const normalizations: Record<string, string> = {
    'react.js': 'React',
    'vue.js': 'Vue',
    'node.js': 'Node.js',
    'node': 'Node.js',
    'express.js': 'Express',
    'golang': 'Go',
    'postgres': 'PostgreSQL',
    'mssql': 'SQL Server',
    'k8s': 'Kubernetes',
    'amazon web services': 'AWS',
    'microsoft azure': 'Azure',
    'google cloud': 'GCP',
    'google cloud platform': 'GCP',
  };

  const lower = skill.toLowerCase();
  return normalizations[lower] || skill;
}

// =============================================================================
// Seniority Detection
// =============================================================================

function detectSeniority(text: string): SeniorityLevel {
  const lowerText = text.toLowerCase();
  
  const scores: Record<SeniorityLevel, number> = {
    junior: 0,
    mid: 0,
    senior: 0,
    lead: 0,
    executive: 0,
  };

  for (const [level, indicators] of Object.entries(SENIORITY_INDICATORS)) {
    for (const indicator of indicators) {
      if (lowerText.includes(indicator)) {
        scores[level as SeniorityLevel] += 1;
      }
    }
  }

  // Also check for years of experience patterns
  const yearsMatch = text.match(/(\d+)\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:experience|exp)/i);
  if (yearsMatch) {
    const years = parseInt(yearsMatch[1]);
    if (years <= 2) scores.junior += 2;
    else if (years <= 5) scores.mid += 2;
    else if (years <= 8) scores.senior += 2;
    else scores.lead += 2;
  }

  // Find highest score
  let maxLevel: SeniorityLevel = 'mid'; // default
  let maxScore = 0;
  
  for (const [level, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      maxLevel = level as SeniorityLevel;
    }
  }

  return maxLevel;
}

// =============================================================================
// Complexity Scoring
// =============================================================================

function scoreJobComplexity(text: string, skills: SkillsExtracted): number {
  let score = 5; // baseline
  
  // More technical skills = higher complexity
  const techCount = skills.technical.length;
  if (techCount > 15) score += 2;
  else if (techCount > 10) score += 1;
  else if (techCount < 5) score -= 1;

  // Look for complex domain indicators
  const complexDomains = [
    'distributed systems', 'machine learning', 'artificial intelligence',
    'microservices', 'real-time', 'high availability', 'scalability',
    'security', 'cryptography', 'blockchain', 'fintech', 'healthcare',
  ];
  
  const lowerText = text.toLowerCase();
  for (const domain of complexDomains) {
    if (lowerText.includes(domain)) score += 0.5;
  }

  // Clamp between 1-10
  return Math.max(1, Math.min(10, Math.round(score)));
}

// =============================================================================
// Job Type Detection
// =============================================================================

function detectJobType(text: string): 'full_time' | 'part_time' | 'contract' | 'remote' {
  const lowerText = text.toLowerCase();
  
  if (lowerText.includes('remote') || lowerText.includes('work from home') || lowerText.includes('fully distributed')) {
    return 'remote';
  }
  if (lowerText.includes('contract') || lowerText.includes('contractor') || lowerText.includes('freelance')) {
    return 'contract';
  }
  if (lowerText.includes('part-time') || lowerText.includes('part time')) {
    return 'part_time';
  }
  return 'full_time';
}

// =============================================================================
// Location Extraction
// =============================================================================

function extractLocation(text: string): string | undefined {
  // Look for common location patterns
  const patterns = [
    /location:\s*([^,\n]+(?:,\s*[A-Z]{2})?)/i,
    /based in\s+([^,.\n]+(?:,\s*[A-Z]{2})?)/i,
    /(?:San Francisco|New York|Seattle|Austin|Boston|Chicago|Los Angeles|Denver|Atlanta|Portland|Remote)/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1] || match[0];
    }
  }

  return undefined;
}

// =============================================================================
// Summary Generation
// =============================================================================

function generateJDSummary(skills: SkillsExtracted, seniority: SeniorityLevel): string {
  const topSkills = skills.technical.slice(0, 5).map(s => s.skill).join(', ');
  const seniorityLabel = seniority.charAt(0).toUpperCase() + seniority.slice(1);
  
  return `${seniorityLabel}-level position requiring expertise in ${topSkills || 'various technologies'}. ${
    skills.technical.filter(s => s.isRequired).length
  } required technical skills identified.`;
}

// =============================================================================
// ATS Keywords Extraction
// =============================================================================

export function extractATSKeywords(jdText: string): string[] {
  const keywords = new Set<string>();
  
  // Add all technical skills found
  const skills = extractAllSkills(jdText, segmentJD(jdText));
  skills.technical.forEach(s => keywords.add(s.skill));
  
  // Add specific action words and phrases commonly scanned by ATS
  const atsPatterns = [
    'years of experience', 'degree', "bachelor's", "master's", 'phd',
    'certification', 'certified', 'proficient', 'expert', 'experienced',
    'managed', 'led', 'developed', 'designed', 'implemented', 'deployed',
    'collaborated', 'optimized', 'automated', 'scaled',
  ];
  
  const lowerText = jdText.toLowerCase();
  for (const pattern of atsPatterns) {
    if (lowerText.includes(pattern)) {
      keywords.add(pattern);
    }
  }

  return Array.from(keywords);
}

// =============================================================================
// Utility Functions
// =============================================================================

function escapeRegex(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// =============================================================================
// Job Title Extraction
// =============================================================================

export function extractJobTitle(text: string): string {
  // Common patterns for job titles at the beginning
  const lines = text.split('\n').filter(l => l.trim());
  
  // First non-empty line is often the title
  for (const line of lines.slice(0, 5)) {
    const trimmed = line.trim();
    // Skip if too long or looks like a paragraph
    if (trimmed.length > 60 || trimmed.includes('.') || trimmed.split(' ').length > 8) {
      continue;
    }
    // Check if it looks like a job title
    const titlePatterns = /engineer|developer|manager|designer|analyst|architect|scientist|specialist|coordinator|lead|director|consultant/i;
    if (titlePatterns.test(trimmed)) {
      return trimmed;
    }
  }
  
  return 'Untitled Position';
}

// =============================================================================
// Company Extraction
// =============================================================================

export function extractCompanyName(text: string): string | undefined {
  // Look for patterns like "About [Company]" or "[Company] is hiring"
  const patterns = [
    /about\s+([A-Z][a-zA-Z0-9\s&]+?)(?:\s+is|\s+we|\n)/,
    /([A-Z][a-zA-Z0-9\s&]+?)\s+is\s+(?:hiring|looking|seeking)/,
    /join\s+([A-Z][a-zA-Z0-9\s&]+?)(?:\s+as|\s+and|\n)/i,
    /at\s+([A-Z][a-zA-Z0-9\s&]+?)(?:\s+we|\s+you|\n)/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const company = match[1].trim();
      // Validate it looks like a company name (not too long, not common words)
      if (company.length < 50 && !/^(the|a|an|this|we|our)$/i.test(company)) {
        return company;
      }
    }
  }

  return undefined;
}
