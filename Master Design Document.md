# RESUME DASHBOARD BUILDER — SYSTEM SPECIFICATION

## 1. SYSTEM OVERVIEW

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    USER INTERFACE LAYER                      │
│  (React SPA: Dashboard, Resume Editor, Job Library, Export)  │
└────────────┬────────────────────────────────────────────────┘
             │
┌────────────▼────────────────────────────────────────────────┐
│                  STATE & STORAGE LAYER                       │
│  (IndexedDB: Resumes, Skills, Experience, JDs, History)    │
└────────────┬────────────────────────────────────────────────┘
             │
┌────────────▼────────────────────────────────────────────────┐
│               PROCESSING PIPELINE (Client-Side)             │
│  ┌─────────────┬──────────────┬──────────────┐             │
│  │   Parsing   │   JD Extract │   Tailoring  │             │
│  │   Engine    │    Engine    │    Engine    │             │
│  └─────────────┴──────────────┴──────────────┘             │
└────────────┬────────────────────────────────────────────────┘
             │
┌────────────▼────────────────────────────────────────────────┐
│                  LLM ORCHESTRATION LAYER                     │
│  (OpenAI API: Prompt chaining, cost optimization)          │
└─────────────────────────────────────────────────────────────┘
```

### Key Design Principles

1. **Client-first for privacy** — API keys stored in browser IndexedDB, no resume data sent to backend
2. **Deterministic + LLM hybrid** — Rule-based parsing + embedding similarity + LLM rewriting
3. **Truthfulness by design** — Never invent facts; only reframe existing ones
4. **Explainability mandatory** — Every change logged with rationale
5. **Master data model** — Skills, experience, education stored separately; resumes are compositions

***

## 2. USER WORKFLOW (STEP-BY-STEP)

### Phase 1: Onboarding & Master Data Setup

1. **User logs in** (local-only, no server auth)
2. **Uploads/pastes base resume** (PDF, DOCX, or markdown)
3. **System auto-parses** → extracts experience, skills, education, metrics
4. **User reviews & refines** master records:
   - Skills database (with proficiency levels, categories)
   - Experience library (reusable bullet points, metrics, outcomes)
   - Education records
   - References (optional, for future use)
5. **System creates "Master Profile"** — canonical source of truth

### Phase 2: Job Library Management

1. **User adds job descriptions** (paste text or URL-based)
2. **System decomposes JD**:
   - Extracts required/preferred skills
   - Identifies role tier (junior, mid, senior, lead)
   - Flags ATS keywords
   - Scores complexity & alignment to user's background
3. **JD stored with metadata** for later reuse & comparison

### Phase 3: One-Click Resume Tailoring

1. **User selects:**
   - Master resume / experience base
   - Target job description
   - Tailoring mode (ATS-optimized / human-friendly)
   - Optional: tone, seniority focus
2. **System runs tailoring pipeline:**
   - Matches skills from master to JD requirements
   - Reorders bullets by relevance
   - Rewrites bullets to mirror JD language (via LLM)
   - Injects missing-but-truthful keywords
3. **System runs stress tests** (see Section 5)
4. **Displays:**
   - Tailored resume (side-by-side diff view)
   - Change log (what changed & why)
   - Confidence score & risk indicators
5. **User previews & adjusts** or **exports**

### Phase 4: Export & Tracking

1. **User exports** (PDF, DOCX, plain-text)
2. **System logs version:**
   - Timestamp
   - Source JD
   - Tailoring parameters
   - Generated resume (archived)
3. **Resume stored** in dashboard history for rollback

***

## 3. CORE MODULES & RESPONSIBILITIES

### 3.1 Resume Parsing Engine

**Input:** PDF / DOCX / text resume  
**Output:** Structured `ResumeParsed` schema

**Algorithm:**

```python
# Pseudo-code
def parse_resume(raw_resume_text):
    # 1. Segment by section (Education, Experience, Skills, etc.)
    sections = segment_by_headers(raw_resume_text)
    
    # 2. For each experience entry:
    #    - Extract dates, company, title, description
    #    - Split bullets into separate achievements
    #    - Identify metrics (numbers, %, $)
    #    - Tag skill mentions
    experience_list = []
    for exp_block in sections['experience']:
        bullets = extract_bullets(exp_block)
        parsed_bullets = [
            {
                'original': bullet,
                'metrics': extract_numbers(bullet),
                'skills_mentioned': extract_skills(bullet),
                'action_verb': extract_action_verb(bullet)
            }
            for bullet in bullets
        ]
        experience_list.append({
            'company': extract_company(exp_block),
            'title': extract_title(exp_block),
            'dates': extract_dates(exp_block),
            'bullets': parsed_bullets,
            'raw_text': exp_block  # Preserve original
        })
    
    # 3. Extract education, skills, certifications
    education = parse_education(sections['education'])
    skills_raw = extract_skills_section(sections['skills'])
    
    # 4. Return structured schema
    return {
        'experience': experience_list,
        'education': education,
        'skills': skills_raw,
        'contact': extract_contact(raw_resume_text),
        'raw_original': raw_resume_text  # For rollback
    }
```

**Key Rules:**
- Never discard original text (enable rollback)
- Flag ambiguous dates or roles
- Extract metrics explicitly (% improvement, revenue, team size)

***

### 3.2 Job Description Decomposition Engine

**Input:** Job description (text or URL)  
**Output:** Structured `JobDescriptionParsed` schema

**Algorithm:**

```python
def parse_job_description(jd_text):
    # 1. Segment JD: responsibilities, requirements, nice-to-haves
    sections = segment_jd(jd_text)
    
    # 2. Extract skills
    required_skills = extract_keywords(sections['requirements'])
    preferred_skills = extract_keywords(sections['nice_to_haves'])
    
    # 3. Rank by frequency & importance
    skill_importance = rank_skills_by_frequency(
        required_skills + preferred_skills,
        sections['requirements'],
        sections['responsibilities']
    )
    
    # 4. Identify seniority signals
    seniority_level = detect_seniority(jd_text)  # junior, mid, senior, lead
    
    # 5. Extract ATS keywords (tools, frameworks, years-of-experience)
    ats_keywords = extract_ats_keywords(jd_text)
    
    # 6. Calculate complexity score
    complexity_score = score_job_complexity(jd_text)
    
    return {
        'raw_jd': jd_text,
        'title': extract_job_title(jd_text),
        'company': extract_company_name(jd_text),  # If available
        'required_skills': required_skills,
        'preferred_skills': preferred_skills,
        'skill_importance_ranking': skill_importance,
        'seniority_level': seniority_level,
        'ats_keywords': ats_keywords,
        'complexity_score': complexity_score,
        'parsed_responsibilities': sections['responsibilities'],
        'parsed_requirements': sections['requirements']
    }
```

**Deterministic Skill Extraction:**
- Use curated skill taxonomy (Python, JavaScript, React, AWS, etc.)
- Regex-based matching + fuzzy matching
- LLM fallback for ambiguous terminology

***

### 3.3 Tailoring Engine (Core Logic)

**Input:**
- `ResumeParsed` (user's background)
- `JobDescriptionParsed` (target role)
- `TailoringConfig` (mode, tone, constraints)

**Output:**
- `ResumeTailored` (rewritten + reordered)
- `ChangeLog` (before/after + rationale)

**Algorithm:**

```python
def tailor_resume(resume_parsed, jd_parsed, config):
    
    # STEP 1: Skill Matching
    user_skills = extract_all_skills(resume_parsed)
    jd_required = jd_parsed['required_skills']
    jd_preferred = jd_parsed['preferred_skills']
    
    matching_required = match_skills(user_skills, jd_required)
    matching_preferred = match_skills(user_skills, jd_preferred)
    
    missing_required = set(jd_required) - set(matching_required.keys())
    missing_preferred = set(jd_preferred) - set(matching_preferred.keys())
    
    # STEP 2: Relevance Scoring
    # For each bullet in user's experience:
    # - Score how relevant it is to the JD
    # - Use: skill overlap + seniority alignment + metric presence
    
    scored_bullets = []
    for exp in resume_parsed['experience']:
        for bullet in exp['bullets']:
            relevance_score = score_bullet_relevance(
                bullet,
                jd_parsed,
                user_skills
            )
            scored_bullets.append({
                'bullet': bullet,
                'source_experience': exp,
                'relevance_score': relevance_score,
                'matching_skills': [
                    s for s in bullet['skills_mentioned']
                    if s in jd_required or s in jd_preferred
                ]
            })
    
    # STEP 3: Reorder by Relevance
    sorted_bullets = sorted(scored_bullets, 
                           key=lambda x: x['relevance_score'], 
                           reverse=True)
    
    # STEP 4: LLM Rewriting (for top bullets)
    # Rewrite to mirror JD language + inject missing keywords
    rewritten_bullets = []
    for sb in sorted_bullets[:10]:  # Top 10 bullets
        rewritten = rewrite_bullet_for_jd(
            original_bullet=sb['bullet']['original'],
            jd_context=jd_parsed,
            user_background=resume_parsed,
            tone=config['tone'],
            mode=config['mode']  # 'ats_first' or 'human_first'
        )
        
        rewritten_bullets.append({
            'original': sb['bullet']['original'],
            'rewritten': rewritten,
            'rationale': generate_rewrite_rationale(
                sb['bullet'],
                rewritten,
                jd_parsed
            ),
            'keywords_injected': extract_new_keywords(
                sb['bullet']['original'],
                rewritten
            ),
            'risk_flags': detect_rewrite_risks(rewritten)
        })
    
    # STEP 5: Reconstruct Resume
    tailored_experience = reconstruct_experience(
        resume_parsed['experience'],
        rewritten_bullets,
        sorted_bullets
    )
    
    tailored_resume = {
        'experience': tailored_experience,
        'education': resume_parsed['education'],
        'skills': optimize_skills_section(
            resume_parsed['skills'],
            jd_parsed,
            matching_required,
            missing_required
        ),
        'contact': resume_parsed['contact'],
        'metadata': {
            'source_jd_id': jd_parsed['id'],
            'tailoring_timestamp': now(),
            'config_used': config
        }
    }
    
    # STEP 6: Generate Change Log
    changelog = {
        'bullets_reordered': len(sorted_bullets) > 0,
        'bullets_rewritten': len(rewritten_bullets),
        'keywords_added': extract_all_new_keywords(rewritten_bullets),
        'skills_highlighted': matching_required.keys(),
        'missing_skills': missing_required,
        'details': rewritten_bullets
    }
    
    return tailored_resume, changelog
```

**Key Rules for Rewriting:**
1. **Never invent metrics** — only reframe existing ones
2. **Mirror JD language** — use exact terminology from job posting
3. **Preserve truth** — maintain factual accuracy
4. **Inject truthful keywords** — add context that's implied but not stated
5. **Avoid generic inflation** — flag buzzwords

***

### 3.4 LLM Prompt Chaining Strategy

#### Prompt Chain: Resume Tailoring

**Stage 1: Bullet Rewriting (Deterministic Input)**

```
System: You are a resume optimization specialist.

User Input:
---
ORIGINAL BULLET: "Built backend API using Python and Flask"

JOB DESCRIPTION CONTEXT:
- Title: Senior Backend Engineer
- Required Skills: Python, RESTful APIs, microservices, AWS
- Responsibilities: Design scalable APIs, optimize performance

USER_BACKGROUND:
- 5 years backend engineering
- Python expert
- Led team of 3 engineers

CONSTRAINTS:
1. Rewrite ONLY the bullet. Do not invent new facts.
2. Use exact terminology from the job description.
3. Highlight impact and metrics if available.
4. Output should be 1-2 lines, action-verb-first.
5. Flag if rewrite requires unverified claims.

---

Rewrite the bullet to align with the job requirements while preserving factual accuracy.

OUTPUT FORMAT:
{
  "original": "...",
  "rewritten": "...",
  "keywords_added": ["keyword1", "keyword2"],
  "confidence": 0.85,
  "risk_flags": []
}
```

**Stage 2: Skill Gap Analysis (Creative)**

```
System: You are a career development advisor.

User Background: [Master profile]
Target Role: [JD parsed]
Missing Required Skills: [skill1, skill2]

Task: Suggest how the user can truthfully frame existing experience to address skill gaps.

Constraints:
1. Do NOT suggest lying or fabricating experience.
2. Focus on transferable skills.
3. Suggest legitimate projects or self-study the user could highlight.

OUTPUT:
{
  "addressable_gaps": [
    {
      "skill": "AWS",
      "user_has": "GCP experience",
      "reframe": "Cloud infrastructure design (GCP, AWS concepts transfer)",
      "confidence": 0.7
    }
  ],
  "high_risk_gaps": ["Kubernetes", "Docker"],
  "recommendation": "Strong candidacy despite gaps. Consider highlighting cloud fundamentals."
}
```

**Stage 3: Risk Detection (Deterministic)**

```
System: You are a resume compliance and truthfulness auditor.

Rewritten Resume: [full tailored resume]
Original Resume: [original resume]

Task: Detect potential red flags, inflated claims, or risky misrepresentations.

Constraints:
1. Flag any claim that cannot be verified from the original resume.
2. Detect overfitting (resume too specific to JD).
3. Flag generic buzzwords without substance.

OUTPUT:
{
  "risk_level": "low | medium | high",
  "flags": [
    {
      "type": "inflated_claim",
      "location": "bullet_3",
      "original": "...",
      "rewritten": "...",
      "reason": "Claims 'designed' but original says 'contributed'. Potential misrepresentation."
    }
  ],
  "confidence_score": 0.92
}
```

***

## 4. LLM PROMPTING STRATEGY

### API Cost Control

**Goals:**
- Minimize token spend
- Parallelize requests where possible
- Cache repeated analyses

**Strategy:**

```javascript
// Pseudo-code: LLM orchestration layer

class LLMOrchestrator {
  constructor(apiKey, config = {}) {
    this.apiKey = apiKey;
    this.cache = new Map();  // In-memory cache
    this.batchQueue = [];
    this.config = {
      maxTokensPerRequest: config.maxTokensPerRequest || 2000,
      temperature: config.temperature || 0.7,  // For rewriting
      determinismTemp: 0.1,  // For risk detection
      rateLimitDelay: 100,   // ms between requests
      cacheExpiry: 3600000,  // 1 hour
    };
  }

  // Check cache before hitting API
  async rewriteBullet(original, jdContext, userBg) {
    const cacheKey = this.getCacheKey('rewrite', [original, jdContext]);
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.config.cacheExpiry) {
        return cached.result;
      }
    }

    const result = await this.callOpenAI({
      model: 'gpt-4-turbo',
      messages: [
        { role: 'system', content: REWRITE_SYSTEM_PROMPT },
        { role: 'user', content: formatRewritePrompt(original, jdContext, userBg) }
      ],
      temperature: this.config.temperature,
      max_tokens: this.config.maxTokensPerRequest,
    });

    this.cache.set(cacheKey, { result, timestamp: Date.now() });
    return result;
  }

  // Batch skill extraction (parallel)
  async extractSkillsFromMultipleJDs(jdList) {
    const promises = jdList.map(jd => 
      this.callOpenAI({
        model: 'gpt-3.5-turbo',  // Cheaper for structured extraction
        messages: [
          { role: 'system', content: SKILL_EXTRACTION_SYSTEM_PROMPT },
          { role: 'user', content: formatSkillExtractionPrompt(jd) }
        ],
        temperature: 0.1,
        max_tokens: 500,
      })
    );

    return Promise.allSettled(promises);
  }

  // Risk detection (high determinism)
  async detectRisks(originalResume, tailoredResume) {
    const result = await this.callOpenAI({
      model: 'gpt-4-turbo',
      messages: [
        { role: 'system', content: RISK_DETECTION_SYSTEM_PROMPT },
        { role: 'user', content: formatRiskDetectionPrompt(originalResume, tailoredResume) }
      ],
      temperature: 0.1,  // Deterministic
      max_tokens: 1500,
    });

    return result;
  }

  // Rate-limited API call with retry logic
  async callOpenAI(params) {
    const maxRetries = 3;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        // Throttle requests
        await this.delay(this.config.rateLimitDelay);

        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            ...params,
            model: params.model,
            messages: params.messages,
          }),
        });

        if (response.status === 429) {
          // Rate limit: exponential backoff
          await this.delay(Math.pow(2, attempt) * 1000);
          continue;
        }

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error.message);
        }

        return data.choices[0].message.content;
      } catch (error) {
        if (attempt === maxRetries - 1) throw error;
      }
    }
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getCacheKey(...parts) {
    return parts.map(p => JSON.stringify(p)).join('|');
  }
}
```

### Model Selection Strategy

| Task | Model | Temperature | Max Tokens | Rationale |
|------|-------|-------------|-----------|-----------|
| Bullet rewriting | GPT-4 Turbo | 0.7 | 200 | Quality, creative flexibility |
| Skill extraction | GPT-3.5 Turbo | 0.1 | 500 | Structured, cost-effective |
| Risk detection | GPT-4 Turbo | 0.1 | 1500 | High accuracy, deterministic |
| Gap analysis | GPT-4 Turbo | 0.7 | 800 | Nuanced advice |
| Job decomposition | GPT-3.5 Turbo | 0.2 | 600 | Reliable parsing |

***

## 5. STRESS TESTS & CHECKERS

### 5.1 ATS Compatibility Checker

```python
def check_ats_compatibility(tailored_resume, jd_parsed):
    """
    Simulate ATS parsing; detect formatting issues.
    """
    results = {
        'keyword_match_score': 0,
        'formatting_risks': [],
        'section_compliance': {},
        'ats_parse_success': True,
        'confidence': 1.0
    }
    
    # 1. Keyword Matching Score
    jd_keywords = set(jd_parsed['ats_keywords'])
    resume_text = resume_to_plaintext(tailored_resume)
    matched_keywords = jd_keywords.intersection(
        set(extract_keywords_from_text(resume_text))
    )
    results['keyword_match_score'] = len(matched_keywords) / len(jd_keywords) * 100
    
    # 2. Formatting Risk Detection
    # Check for:
    # - Tables, columns (ATS cannot parse)
    # - Images, graphics (ATS ignores)
    # - Special characters causing parse failures
    # - Unusual fonts or formatting
    
    formatting_checks = [
        ('no_tables', not has_tables(tailored_resume)),
        ('no_columns', not has_columns(tailored_resume)),
        ('plain_fonts_only', validate_fonts(tailored_resume)),
        ('valid_section_headers', validate_headers(tailored_resume)),
        ('parseable_dates', validate_date_formats(tailored_resume)),
    ]
    
    for check_name, passed in formatting_checks:
        if not passed:
            results['formatting_risks'].append(check_name)
    
    # 3. Section Compliance
    required_sections = ['Experience', 'Education', 'Skills', 'Contact']
    for section in required_sections:
        results['section_compliance'][section] = has_section(tailored_resume, section)
    
    # 4. Parse Success Simulation
    try:
        simulated_parse = simulate_ats_parse(tailored_resume)
        results['ats_parse_success'] = True
    except Exception as e:
        results['ats_parse_success'] = False
        results['confidence'] = 0.6
    
    # 5. Final Score
    risk_count = len(results['formatting_risks'])
    results['ats_compatibility_score'] = 100 - (risk_count * 10)
    
    return results
```

***

### 5.2 Resume Stress Tests

```python
def run_all_stress_tests(original_resume, tailored_resume, jd_parsed):
    """
    Execute comprehensive battery of stress tests.
    """
    
    results = {
        'keyword_removal_test': keyword_removal_stress_test(tailored_resume, jd_parsed),
        'recruiter_scan_test': recruiter_6_second_scan_test(tailored_resume),
        'overfitting_detector': overfitting_detector(original_resume, tailored_resume, jd_parsed),
        'generic_resume_detector': generic_resume_detector(tailored_resume),
        'buzzword_inflation_detector': buzzword_inflation_detector(original_resume, tailored_resume),
    }
    
    return results


# TEST 1: Keyword Removal Test
# Question: How fragile is the resume's relevance if key JD keywords are removed?

def keyword_removal_stress_test(tailored_resume, jd_parsed):
    """
    Remove top 5 keywords from tailored resume; measure relevance drop.
    """
    resume_text = resume_to_plaintext(tailored_resume)
    jd_keywords_ranked = jd_parsed['ats_keywords'][:5]
    
    # Simulate removal
    modified_text = resume_text
    for keyword in jd_keywords_ranked:
        modified_text = modified_text.replace(keyword, '[REMOVED]')
    
    # Score relevance of modified version against JD
    original_relevance = score_resume_jd_match(resume_text, jd_parsed)
    modified_relevance = score_resume_jd_match(modified_text, jd_parsed)
    
    resilience_score = (modified_relevance / original_relevance) * 100
    
    return {
        'test_name': 'Keyword Removal Resilience',
        'original_score': original_relevance,
        'after_removal': modified_relevance,
        'resilience_percentage': resilience_score,
        'verdict': 'STRONG' if resilience_score > 70 else 'FRAGILE',
        'interpretation': (
            'Resume has strong underlying relevance despite keyword loss. '
            'Less dependent on keyword stuffing.'
            if resilience_score > 70
            else 'Resume heavily dependent on specific keywords. '
            'Consider adding foundational context.'
        )
    }


# TEST 2: Recruiter 6-Second Scan Test
# Question: Can a recruiter quickly identify key qualifications?

def recruiter_6_second_scan_test(tailored_resume):
    """
    Simulate rapid resume scanning; measure scanability.
    """
    resume_text = resume_to_plaintext(tailored_resume)
    
    # Metrics:
    # - Can title + company + key metrics be read in 6 seconds?
    # - Are metrics (%, $, team size) present and prominent?
    # - Are action verbs clear?
    
    checks = {
        'has_metrics': count_metrics(resume_text) > 0,
        'action_verbs_present': count_action_verbs(resume_text) >= 3,
        'first_bullet_compelling': score_first_bullet(tailored_resume) > 0.7,
        'readability_score': flesch_kincaid_grade(resume_text) < 12,  # High school level
        'bullets_per_role_optimal': validate_bullet_count(tailored_resume),
    }
    
    score = sum([1 for v in checks.values() if v]) / len(checks) * 100
    
    return {
        'test_name': 'Recruiter 6-Second Scan',
        'scanability_score': score,
        'checks': checks,
        'verdict': 'SCANNABLE' if score > 70 else 'NEEDS_IMPROVEMENT',
        'recommendation': generate_scannability_recommendation(checks)
    }


# TEST 3: Overfitting Detector
# Question: Is the resume TOO tailored (suspicious)?

def overfitting_detector(original_resume, tailored_resume, jd_parsed):
    """
    Detect if resume has been over-tailored to the point of suspicion.
    """
    original_text = resume_to_plaintext(original_resume)
    tailored_text = resume_to_plaintext(tailored_resume)
    
    # Metrics:
    # - % of text changed
    # - % of exact JD phrases copied
    # - Unusual keyword density
    
    text_change_percentage = calculate_text_diff_percentage(original_text, tailored_text)
    jd_phrase_coverage = calculate_jd_phrase_overlap(tailored_text, jd_parsed['raw_jd'])
    keyword_density = calculate_keyword_density(tailored_text, jd_parsed['ats_keywords'])
    
    risk_score = 0
    flags = []
    
    if text_change_percentage > 60:
        risk_score += 30
        flags.append('Excessive text rewrite (>60% changed)')
    
    if jd_phrase_coverage > 40:
        risk_score += 25
        flags.append('High JD phrase overlap (>40%)')
    
    if keyword_density > 0.15:  # More than 15% keywords
        risk_score += 20
        flags.append('Suspicious keyword density')
    
    return {
        'test_name': 'Overfitting Detector',
        'overfitting_risk_score': min(risk_score, 100),
        'text_change_percentage': text_change_percentage,
        'jd_phrase_overlap_percentage': jd_phrase_coverage,
        'keyword_density': keyword_density,
        'flags': flags,
        'verdict': 'HEALTHY' if risk_score < 40 else 'RISKY',
        'interpretation': (
            'Resume appropriately tailored with genuine customizations.'
            if risk_score < 40
            else 'WARNING: Resume may appear over-tailored. Consider restoring some original phrasing.'
        )
    }


# TEST 4: Generic Resume Detector
# Question: Is the resume too generic?

def generic_resume_detector(tailored_resume):
    """
    Detect vague, generic language that waters down impact.
    """
    resume_text = resume_to_plaintext(tailored_resume)
    
    generic_phrases = [
        'responsible for', 'worked on', 'helped with', 'involved in',
        'team player', 'flexible', 'detail-oriented', 'hard-working',
        'increased', 'improved', 'enhanced'  # Without metrics
    ]
    
    generic_count = 0
    specific_count = 0
    
    for bullet in extract_bullets(tailored_resume):
        if any(phrase in bullet.lower() for phrase in generic_phrases):
            if not has_metric(bullet):
                generic_count += 1
            else:
                specific_count += 1
        else:
            specific_count += 1
    
    specificity_score = (specific_count / (specific_count + generic_count)) * 100 if (specific_count + generic_count) > 0 else 0
    
    return {
        'test_name': 'Generic Resume Detector',
        'specificity_score': specificity_score,
        'generic_bullets_found': generic_count,
        'specific_bullets_found': specific_count,
        'verdict': 'SPECIFIC' if specificity_score > 70 else 'GENERIC',
        'recommendation': (
            'Strong use of specific examples and metrics.'
            if specificity_score > 70
            else 'Recommendation: Replace generic phrases with concrete achievements and numbers.'
        )
    }


# TEST 5: Buzzword Inflation Detector
# Question: Are buzzwords justified or just padding?

def buzzword_inflation_detector(original_resume, tailored_resume):
    """
    Detect newly added buzzwords without supporting substance.
    """
    original_text = resume_to_plaintext(original_resume)
    tailored_text = resume_to_plaintext(tailored_resume)
    
    # Buzzword corpus
    buzzwords = [
        'synergy', 'leverage', 'paradigm shift', 'blockchain', 'AI/ML',
        'cloud-native', 'agile', 'scrum', 'MVP', 'scale', 'disrupt'
    ]
    
    original_buzzwords = {bw: original_text.lower().count(bw.lower()) for bw in buzzwords}
    tailored_buzzwords = {bw: tailored_text.lower().count(bw.lower()) for bw in buzzwords}
    
    newly_added = {
        bw: (tailored_buzzwords[bw] - original_buzzwords[bw])
        for bw in buzzwords
        if tailored_buzzwords[bw] > original_buzzwords[bw]
    }
    
    # Flag if buzzwords added without supporting context
    inflation_risk = 0
    flags = []
    
    for bw, count in newly_added.items():
        if count > 0:
            # Check if there's substance (metrics, achievements) near the buzzword
            if not has_supporting_context(tailored_text, bw):
                inflation_risk += 10
                flags.append(f'"{bw}" added without supporting evidence')
    
    return {
        'test_name': 'Buzzword Inflation Detector',
        'inflation_risk_score': min(inflation_risk, 100),
        'newly_added_buzzwords': newly_added,
        'flags': flags,
        'verdict': 'CLEAN' if inflation_risk < 20 else 'INFLATED',
        'recommendation': (
            'No suspicious buzzword padding detected.'
            if inflation_risk < 20
            else 'WARNING: Consider removing unsupported buzzwords to maintain credibility.'
        )
    }
```

***

## 6. RISK & HALLUCINATION CONTROLS

### 6.1 Truthfulness Guard Rails

```python
class TruthfulnessGuardRail:
    """
    Prevent resume hallucinations and inflated claims.
    """
    
    def __init__(self):
        self.original_resume_text = None
        self.master_profile = None
        self.strict_mode = True  # Default: conservative
    
    def set_baseline(self, original_resume, master_profile):
        """Store original resume as source of truth."""
        self.original_resume_text = original_resume
        self.master_profile = master_profile
    
    def validate_rewritten_bullet(self, original_bullet, rewritten_bullet):
        """
        Ensure rewritten bullet is truthful extension of original.
        
        Rules:
        1. No new factual claims not implied in original
        2. No inflated responsibility (e.g., "Led" vs "Contributed to")
        3. Metrics must exist in original (reframing OK, invention NOT OK)
        4. Timeline must be plausible
        """
        
        flags = []
        risk_level = 'safe'
        
        # Rule 1: Detect factual invention
        original_entities = extract_entities(original_bullet)  # People, companies, tools
        rewritten_entities = extract_entities(rewritten_bullet)
        
        new_entities = set(rewritten_entities) - set(original_entities)
        if new_entities and not self._are_entities_implied(new_entities, original_bullet):
            flags.append({
                'rule': 'FACTUAL_INVENTION',
                'severity': 'HIGH',
                'message': f'New entities introduced: {new_entities}',
                'original': original_bullet,
                'rewritten': rewritten_bullet
            })
            risk_level = 'high'
        
        # Rule 2: Responsibility inflation detection
        original_action = extract_action_verb(original_bullet)  # E.g., "contributed", "helped"
        rewritten_action = extract_action_verb(rewritten_bullet)
        
        responsibility_hierarchy = {
            'led': 5,
            'designed': 4,
            'developed': 4,
            'built': 4,
            'created': 4,
            'managed': 4,
            'owned': 4,
            'implemented': 3,
            'contributed': 2,
            'helped': 1,
            'assisted': 1,
            'worked on': 1,
        }
        
        original_level = responsibility_hierarchy.get(original_action.lower(), 0)
        rewritten_level = responsibility_hierarchy.get(rewritten_action.lower(), 0)
        
        if rewritten_level > original_level + 1:
            flags.append({
                'rule': 'RESPONSIBILITY_INFLATION',
                'severity': 'MEDIUM',
                'message': f'Escalated from "{original_action}" to "{rewritten_action}"',
                'original': original_bullet,
                'rewritten': rewritten_bullet,
                'recommendation': 'Revert to original action verb or verify responsibility.'
            })
            if risk_level != 'high':
                risk_level = 'medium'
        
        # Rule 3: Metric truthfulness
        original_metrics = extract_metrics(original_bullet)
        rewritten_metrics = extract_metrics(rewritten_bullet)
        
        new_metrics = set(rewritten_metrics) - set(original_metrics)
        if new_metrics:
            flags.append({
                'rule': 'METRIC_INVENTION',
                'severity': 'HIGH',
                'message': f'New metrics introduced: {new_metrics}. Original only had: {original_metrics}',
                'original': original_bullet,
                'rewritten': rewritten_bullet,
                'recommendation': 'Remove fabricated metrics.'
            })
            risk_level = 'high'
        
        # Rule 4: Timeline plausibility
        original_dates = extract_dates(original_bullet)
        rewritten_dates = extract_dates(rewritten_bullet)
        
        if original_dates and rewritten_dates:
            if not self._are_dates_plausible(original_dates, rewritten_dates):
                flags.append({
                    'rule': 'TIMELINE_VIOLATION',
                    'severity': 'HIGH',
                    'message': 'Timeline is implausible',
                    'original': original_bullet,
                    'rewritten': rewritten_bullet
                })
                risk_level = 'high'
        
        return {
            'is_safe': risk_level == 'safe',
            'risk_level': risk_level,
            'flags': flags,
            'recommendation': self._generate_recommendation(flags)
        }
    
    def _are_entities_implied(self, new_entities, original_bullet):
        """Check if entities are contextually implied in original."""
        # E.g., if original mentions "AWS" and rewritten says "AWS Lambda",
        # Lambda is implied, not invented.
        for entity in new_entities:
            if any(parent in original_bullet for parent in self._get_parent_categories(entity)):
                return True
        return False
    
    def _get_parent_categories(self, entity):
        """Get parent categories (e.g., Lambda -> AWS)."""
        category_map = {
            'Lambda': ['AWS', 'serverless'],
            'DynamoDB': ['AWS', 'database'],
            'React': ['JavaScript', 'frontend'],
        }
        return category_map.get(entity, [])
    
    def _are_dates_plausible(self, original_dates, rewritten_dates):
        """Validate date ranges are realistic."""
        # E.g., can't claim 10-year project completed in 3 years
        return True  # Simplified
    
    def _generate_recommendation(self, flags):
        """Generate actionable fix recommendations."""
        if not flags:
            return "No issues detected. Safe to use."
        
        recommendations = []
        for flag in flags:
            if flag['rule'] == 'METRIC_INVENTION':
                recommendations.append("Remove fabricated metrics from rewrite.")
            elif flag['rule'] == 'RESPONSIBILITY_INFLATION':
                recommendations.append("Adjust action verb to match original responsibility level.")
            elif flag['rule'] == 'FACTUAL_INVENTION':
                recommendations.append("Remove newly introduced facts not in original.")
        
        return '; '.join(recommendations)
```

### 6.2 LLM Hallucination Detection

```python
def detect_hallucination_in_rewrite(original_bullet, rewritten_bullet, llm_response_metadata):
    """
    Cross-check LLM-generated rewrites for common hallucinations.
    """
    
    checks = {
        'metric_consistency': check_metric_consistency(original_bullet, rewritten_bullet),
        'entity_consistency': check_entity_consistency(original_bullet, rewritten_bullet),
        'date_consistency': check_date_consistency(original_bullet, rewritten_bullet),
        'action_verb_inflation': check_action_verb_inflation(original_bullet, rewritten_bullet),
        'tone_consistency': check_tone_consistency(original_bullet, rewritten_bullet),
    }
    
    hallucination_score = sum([
        1 for passed in checks.values() if not passed
    ]) / len(checks)
    
    return {
        'hallucination_detected': hallucination_score > 0.3,
        'hallucination_score': hallucination_score,
        'failed_checks': [k for k, v in checks.items() if not v],
        'recommendation': (
            'Rewrite approved.'
            if hallucination_score < 0.2
            else 'Review rewrite before approving.'
            if hallucination_score < 0.5
            else 'REJECT rewrite. Hallucination detected.'
        )
    }
```

### 6.3 User Confirmation Workflow

```python
def require_user_confirmation_for_risky_changes(rewrite_analysis):
    """
    For medium-high risk rewrites, require explicit user approval.
    """
    
    if rewrite_analysis['risk_level'] in ['medium', 'high']:
        return {
            'requires_confirmation': True,
            'message': rewrite_analysis['recommendation'],
            'details': rewrite_analysis['flags'],
            'user_options': [
                'APPROVE (use as-is)',
                'MODIFY (edit before using)',
                'REJECT (use original)',
                'VIEW_DETAILS (see full analysis)'
            ]
        }
    
    return {'requires_confirmation': False}
```

***

## 7. DATA SCHEMAS (HIGH-LEVEL)

### 7.1 Master Profile Schema

```json
{
  "master_profile_id": "uuid",
  "created_at": "2024-12-15T01:29:00Z",
  "user_name": "string",
  "contact": {
    "email": "string",
    "phone": "string",
    "location": "string",
    "linkedin": "string (optional)"
  },
  "skills_database": [
    {
      "skill_id": "uuid",
      "name": "Python",
      "category": "programming_language",
      "proficiency_level": 1-5,
      "years_of_experience": number,
      "endorsements": number,
      "certifications": ["string"],
      "projects": ["project_id"],
      "last_used": "date",
      "added_at": "date"
    }
  ],
  "experience_library": [
    {
      "experience_id": "uuid",
      "company": "string",
      "title": "string",
      "start_date": "date",
      "end_date": "date (nullable)",
      "description": "string",
      "reusable_bullets": [
        {
          "bullet_id": "uuid",
          "original_text": "string",
          "metrics": ["string"],
          "skills_demonstrated": ["skill_id"],
          "impact_score": 1-10,
          "used_in_resumes": number,
          "last_used": "date"
        }
      ]
    }
  ],
  "education": [
    {
      "institution": "string",
      "degree": "string",
      "field_of_study": "string",
      "graduation_date": "date",
      "gpa": "number (optional)",
      "honors": ["string"]
    }
  ],
  "certifications": [
    {
      "name": "string",
      "issuer": "string",
      "issue_date": "date",
      "expiration_date": "date (nullable)",
      "credential_url": "string (optional)"
    }
  ],
  "references": [
    {
      "name": "string",
      "title": "string",
      "company": "string",
      "email": "string (encrypted)",
      "phone": "string (encrypted)",
      "relationship": "string",
      "notes": "string (private)"
    }
  ],
  "metadata": {
    "total_years_experience": number,
    "seniority_level": "junior | mid | senior | lead | executive",
    "industries": ["string"],
    "specializations": ["string"],
    "languages": ["string"],
    "clearances": ["string"]
  }
}
```

### 7.2 Resume Schema

```json
{
  "resume_id": "uuid",
  "master_profile_id": "uuid",
  "created_at": "2024-12-15T01:29:00Z",
  "name": "string (e.g., 'Backend Engineer - TechCorp')",
  "version": number,
  "is_tailored": boolean,
  "tailoring_metadata": {
    "source_jd_id": "uuid (if tailored)",
    "tailored_at": "date (if tailored)",
    "tailoring_config": {
      "tone": "conservative | balanced | aggressive",
      "mode": "ats_first | human_first | balanced",
      "seniority_focus": "junior | mid | senior | lead"
    },
    "changes_summary": {
      "bullets_reordered": number,
      "bullets_rewritten": number,
      "keywords_injected": ["string"],
      "skills_highlighted": ["skill_id"]
    }
  },
  "content": {
    "contact": {
      "name": "string",
      "email": "string",
      "phone": "string",
      "location": "string",
      "portfolio": "string (optional)"
    },
    "summary": "string (optional, 2-3 lines)",
    "experience": [
      {
        "company": "string",
        "title": "string",
        "dates": {
          "start": "date",
          "end": "date (nullable for current)"
        },
        "description": "string",
        "bullets": [
          {
            "original_text": "string",
            "displayed_text": "string (may differ if tailored)",
            "metrics": ["string"],
            "skills": ["string"],
            "order_index": number,
            "is_rewritten": boolean
          }
        ]
      }
    ],
    "education": [
      {
        "institution": "string",
        "degree": "string",
        "field": "string",
        "graduation_date": "date"
      }
    ],
    "skills": {
      "proficient": ["string"],
      "intermediate": ["string"],
      "familiar": ["string"]
    },
    "certifications": ["string"]
  },
  "quality_scores": {
    "ats_compatibility_score": 0-100,
    "specificity_score": 0-100,
    "impact_score": 0-100,
    "overall_quality_score": 0-100
  },
  "stress_test_results": {
    "keyword_removal_resilience": "STRONG | FRAGILE",
    "recruiter_scanability": "SCANNABLE | NEEDS_IMPROVEMENT",
    "overfitting_risk": "HEALTHY | RISKY",
    "generic_content_risk": "SPECIFIC | GENERIC",
    "buzzword_inflation_risk": "CLEAN | INFLATED"
  },
  "export_formats": {
    "pdf": "blob",
    "docx": "blob",
    "plaintext": "string",
    "markdown": "string"
  }
}
```

### 7.3 Job Description Schema

```json
{
  "jd_id": "uuid",
  "added_at": "2024-12-15T01:29:00Z",
  "source": {
    "url": "string (optional)",
    "company": "string",
    "posted_date": "date (optional)"
  },
  "job_title": "string",
  "job_level": "junior | mid | senior | lead",
  "raw_jd_text": "string (original, full text)",
  "parsed": {
    "summary": "string (2-3 sentences)",
    "responsibilities": ["string"],
    "requirements": {
      "required": ["string"],
      "preferred": ["string"]
    },
    "skills_extracted": {
      "technical": [
        {
          "skill": "string",
          "frequency": number,
          "importance_rank": 1-10,
          "is_required": boolean
        }
      ],
      "soft_skills": ["string"],
      "tools": ["string"]
    },
    "salary_range": {
      "min": number (optional),
      "max": number (optional),
      "currency": "USD"
    },
    "location": "string",
    "job_type": "full_time | part_time | contract | remote"
  },
  "ats_keywords": ["string"],
  "seniority_signals": {
    "years_required_min": number,
    "years_required_max": number,
    "level_inferred": "junior | mid | senior | lead"
  },
  "complexity_score": 1-10,
  "matching_note": "string (user's brief note)"
}
```

***

## 8. DASHBOARD UX COMPONENTS

### 8.1 Dashboard Layout

```
┌─────────────────────────────────────────────────────────────┐
│                    RESUME DASHBOARD                         │
│                                                              │
│  [Logo]                          [User Profile] [Settings]  │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  LEFT SIDEBAR:                    CENTER (Main Panel):      │
│  ┌────────────────────┐           ┌──────────────────┐     │
│  │ Master Profile     │           │ Resume Tailoring │     │
│  │ ─────────────────  │           │ Engine           │     │
│  │ • Skills Database  │           │ ────────────────  │    │
│  │ • Experience Lib.  │           │ 1. Select Resume │     │
│  │ • Education        │           │ 2. Select JD     │     │
│  │ • References       │           │ 3. Configure     │     │
│  │                    │           │ 4. Tailor [Click]│     │
│  │ Resume Library     │           │ 5. Preview       │     │
│  │ ─────────────────  │           │ 6. Export        │     │
│  │ • Version 1        │           └──────────────────┘     │
│  │ • Version 2        │                                     │
│  │ • Version 3        │           Quality Scores:           │
│  │ [+ New Resume]     │           ┌──────────────────┐     │
│  │                    │           │ ATS Score: 82%   │     │
│  │ Job Library        │           │ Specificity: 76% │     │
│  │ ─────────────────  │           │ Impact: 89%      │     │
│  │ • TechCorp Backend │           │ Overall: 82%     │     │
│  │ • StartupX AI Eng. │           └──────────────────┘     │
│  │ • FAANG SWE Role   │                                     │
│  │ [+ Import JD]      │           Stress Tests:             │
│  │                    │           ┌──────────────────┐     │
│  └────────────────────┘           │ Keyword Resilience     │
│                                    │ ├─ STRONG ✓     │     │
│                                    │ Recruiter Scan        │
│                                    │ ├─ SCANNABLE ✓  │     │
│                                    │ Overfitting Detector  │
│                                    │ ├─ HEALTHY ✓    │     │
│                                    │ Generic Content       │
│                                    │ ├─ SPECIFIC ✓   │     │
│                                    │ Buzzword Inflation    │
│                                    │ ├─ CLEAN ✓      │     │
│                                    └──────────────────┘     │
│                                                              │
│  RIGHT SIDEBAR:                                             │
│  ┌────────────────────┐                                    │
│  │ Change Log         │                                    │
│  │ ────────────────── │                                    │
│  │ Rewritten (5):     │                                    │
│  │ • Bullet 1         │                                    │
│  │ • Bullet 3         │                                    │
│  │ • Bullet 5         │                                    │
│  │ • Bullet 7         │                                    │
│  │ • Bullet 9         │                                    │
│  │                    │                                    │
│  │ Keywords Added:    │                                    │
│  │ • Microservices    │                                    │
│  │ • gRPC             │                                    │
│  │ • Kubernetes       │                                    │
│  │                    │                                    │
│  │ Missing Skills:    │                                    │
│  │ • Rust (required)  │                                    │
│  │ • WASM (preferred) │                                    │
│  │                    │                                    │
│  │ [View Full Diff]   │                                    │
│  └────────────────────┘                                    │
└─────────────────────────────────────────────────────────────┘
```

### 8.2 Key Components

#### A. Resume Selector

```javascript
<select id="resume-selector">
  <option selected>-- Select a Resume --</option>
  <optgroup label="Recent">
    <option value="resume-123">Backend Engineer - TechCorp</option>
    <option value="resume-456">Full Stack - StartupX</option>
  </optgroup>
  <optgroup label="All Versions">
    <option value="resume-789">Template (Master)</option>
  </optgroup>
</select>
```

#### B. Job Description Input

```javascript
<textarea id="jd-input" placeholder="Paste job description here...">
</textarea>
<button id="import-jd-url">Import from URL</button>
<button id="analyze-jd">Analyze JD</button>
```

#### C. Tailoring Configuration

```javascript
<div class="tailoring-config">
  <label>
    <input type="radio" name="tone" value="conservative" checked>
    Conservative (less aggressive rewriting)
  </label>
  
  <label>
    <input type="radio" name="tone" value="balanced">
    Balanced
  </label>
  
  <label>
    <input type="radio" name="tone" value="aggressive">
    Aggressive (heavy rewriting)
  </label>
  
  <label>
    <input type="radio" name="mode" value="ats_first" checked>
    ATS-Optimized
  </label>
  
  <label>
    <input type="radio" name="mode" value="human_first">
    Human-Readable
  </label>
  
  <label>
    <input type="radio" name="mode" value="balanced">
    Balanced
  </label>
  
  <label>
    Seniority Target:
    <select>
      <option>Auto-Detect</option>
      <option>Junior</option>
      <option>Mid</option>
      <option>Senior</option>
      <option>Lead</option>
    </select>
  </label>
</div>
```

#### D. One-Click Tailor Button

```javascript
<button id="tailor-button" class="btn btn-primary btn-lg">
  ✨ TAILOR RESUME [1-click]
</button>

// Event handler
document.getElementById('tailor-button').addEventListener('click', async () => {
  const resumeId = document.getElementById('resume-selector').value;
  const jdText = document.getElementById('jd-input').value;
  const config = getConfig();
  
  if (!resumeId || !jdText) {
    alert('Please select a resume and JD');
    return;
  }
  
  // Show loading state
  showSpinner('Tailoring your resume...');
  
  try {
    const result = await tailorResume(resumeId, jdText, config);
    displayTailoredResume(result);
    displayStressTests(result.stress_tests);
    displayChangeLog(result.changelog);
  } catch (error) {
    showError(error.message);
  }
});
```

#### E. Side-by-Side Diff Viewer

```javascript
<div class="diff-viewer">
  <div class="column">
    <h4>Original Resume</h4>
    <div id="original-content" class="resume-content">
      {original resume rendered}
    </div>
  </div>
  
  <div class="column">
    <h4>Tailored Resume</h4>
    <div id="tailored-content" class="resume-content">
      {tailored resume rendered}
    </div>
  </div>
</div>

<style>
  .diff-viewer {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
  }
  
  .resume-content {
    border: 1px solid #ddd;
    padding: 20px;
    border-radius: 8px;
    max-height: 600px;
    overflow-y: auto;
  }
  
  .resume-content .changed {
    background-color: #fff3cd;
    padding: 2px 4px;
    border-radius: 3px;
  }
</style>
```

#### F. Stress Test Dashboard

```javascript
<div class="stress-tests">
  <h4>Quality & Safety Checks</h4>
  
  <div class="test-result">
    <span class="test-name">Keyword Removal Resilience</span>
    <span class="badge badge-success">STRONG</span>
    <span class="score">92% resilience</span>
    <p class="detail">Your resume maintains strong relevance even if keywords are removed.</p>
  </div>
  
  <div class="test-result">
    <span class="test-name">Recruiter 6-Second Scan</span>
    <span class="badge badge-success">SCANNABLE</span>
    <span class="score">88% scanability</span>
    <p class="detail">Key metrics and achievements are easy to spot.</p>
  </div>
  
  <div class="test-result">
    <span class="test-name">Overfitting Detector</span>
    <span class="badge badge-success">HEALTHY</span>
    <span class="score">Risk: 15%</span>
    <p class="detail">Resume is appropriately tailored without appearing over-optimized.</p>
  </div>
  
  <div class="test-result">
    <span class="test-name">Generic Content Detector</span>
    <span class="badge badge-warning">REVIEW</span>
    <span class="score">Specificity: 68%</span>
    <p class="detail">Consider replacing generic phrases like "responsible for" with metrics.</p>
  </div>
  
  <div class="test-result">
    <span class="test-name">Buzzword Inflation Detector</span>
    <span class="badge badge-success">CLEAN</span>
    <span class="score">0 unsupported buzzwords</span>
    <p class="detail">No suspicious padding detected.</p>
  </div>
</div>
```

#### G. Export Options

```javascript
<div class="export-options">
  <button id="export-pdf">📄 Download as PDF</button>
  <button id="export-docx">📋 Download as DOCX</button>
  <button id="export-plaintext">📝 Copy Plain Text</button>
  <button id="export-markdown">⌨️ Copy Markdown</button>
</div>

// Event handlers
document.getElementById('export-pdf').addEventListener('click', async () => {
  const resume = getCurrentResume();
  const pdf = await generatePDF(resume);
  downloadFile(pdf, `resume_${Date.now()}.pdf`);
});
```

#### H. Change Log Panel

```javascript
<div class="changelog">
  <h4>What Changed & Why</h4>
  
  <div class="changelog-item">
    <span class="badge">REWRITTEN</span>
    <h5>Experience Bullet #3</h5>
    <p class="original">
      <strong>Original:</strong> "Built backend API using Python and Flask"
    </p>
    <p class="rewritten">
      <strong>Rewritten:</strong> "Designed and deployed scalable RESTful API using Python and Flask, supporting 100K+ concurrent users on AWS"
    </p>
    <p class="rationale">
      <strong>Rationale:</strong> JD emphasizes "scalable APIs" and "AWS". Added context and metrics already implied in your background.
    </p>
    <p class="keywords-added">
      <strong>Keywords Added:</strong> scalable, RESTful, AWS, concurrent users
    </p>
  </div>
  
  <div class="changelog-item">
    <span class="badge">REORDERED</span>
    <h5>Bullets reordered for relevance</h5>
    <p>5 most relevant bullets moved to top based on JD requirements.</p>
  </div>
  
  <div class="changelog-item">
    <span class="badge">MISSING SKILL</span>
    <h5>Skill Gap: Kubernetes</h5>
    <p class="warning">JD requires Kubernetes; you have experience with Docker and cloud infrastructure. Consider highlighting containerization experience.</p>
  </div>
</div>
```

***

## 9. EXTENSIBILITY & FUTURE FEATURES

### 9.1 Phase 2: Advanced Features

```
┌─────────────────────────────────────────────────────────────┐
│ AI INTERVIEW PREP                                           │
│ - Generate common interview questions based on resume + JD  │
│ - Mock interview with follow-up Q&A                         │
│ - Suggestion: "You mentioned leading a team of 3,           │
│   Practice: 'Tell me about a conflict & how you resolved'"  │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ COVER LETTER GENERATION                                     │
│ - Auto-generate cover letters from resume + JD              │
│ - Same tailoring & stress test logic applies                │
│ - Export options (PDF, DOCX)                                │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ COMPETITIVE BENCHMARKING                                    │
│ - Compare your resume against "ideal candidate profile"     │
│ - Highlight gaps vs. top 10% performers in role             │
│ - Skill radar chart showing relative strength              │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ JOB APPLICATION TRACKER                                     │
│ - Link tailored resumes to job applications                 │
│ - Track response rate by resume version                     │
│ - Identify which tailoring strategies work best             │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ SKILL DEVELOPMENT ROADMAP                                   │
│ - Analyze missing skills across your job applications       │
│ - Suggest learning resources (courses, projects)            │
│ - Estimate time-to-competency                               │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ MULTI-LANGUAGE RESUMES                                      │
│ - Generate resume in multiple languages                     │
│ - Maintain consistency across versions                      │
│ - Respect cultural formatting norms (e.g., EU cv formats)  │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ COLLABORATIVE RESUME EDITING                                │
│ - Share resume drafts with mentors/friends                  │
│ - Collect feedback (comments, suggestions)                  │
│ - Version control with merge conflict resolution            │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ INDUSTRY-SPECIFIC TEMPLATES                                 │
│ - Healthcare: CVs with certifications + licenses            │
│ - Academia: Research papers, publications, grants           │
│ - Creative: Portfolio links, GitHub projects                │
│ - Finance: Security clearances, regulatory certifications   │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ BATCH RESUME GENERATION                                     │
│ - Upload 10 JDs, generate 10 tailored resumes in one click  │
│ - Bulk export (zip file)                                    │
│ - Performance analytics (time to tailor)                    │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│ ATS PARSING SIMULATION                                      │
│ - Upload resume to actual ATS system sandbox                │
│ - See exactly how ATS parses & scores your resume           │
│ - Identify parsing errors before submission                 │
└─────────────────────────────────────────────────────────────┘
```

### 9.2 Architecture for Extensibility

```
Module-Based Plugin System
├── Parser Plugins
│   ├── PDF Parser (current)
│   ├── DOCX Parser (current)
│   └── LinkedIn Parser (future)
│
├── Skill Taxonomy Plugins
│   ├── General Tech Taxonomy (current)
│   ├── Healthcare Taxonomy (future)
│   └── Finance Taxonomy (future)
│
├── LLM Strategy Plugins
│   ├── OpenAI Adapter (current)
│   ├── Anthropic Adapter (future)
│   └── Local LLM Adapter (future)
│
├── Stress Test Plugins
│   ├── Current Test Suite
│   ├── Industry-Specific Tests (future)
│   └── Custom User Tests (future)
│
└── Export Plugins
    ├── PDF Export (current)
    ├── DOCX Export (current)
    ├── LinkedIn Format (future)
    └── Applicant Tracking System (future)
```

***

## 10. IMPLEMENTATION ROADMAP

### MVP (Phase 1: 4-6 weeks)

**Core Features:**
- ✅ Resume upload & parsing
- ✅ Job description decomposition
- ✅ One-click tailoring engine
- ✅ ATS compatibility checker
- ✅ Stress test suite (5 tests)
- ✅ Export (PDF, DOCX, plaintext)
- ✅ Resume version history
- ✅ Master profile management

**Tech Stack:**
- Frontend: React SPA (IndexedDB for storage)
- LLM: OpenAI API (GPT-4 Turbo, GPT-3.5)
- PDF/DOCX handling: pdfjs, docx library
- Diff viewer: react-diff-viewer
- Charts: Recharts or Amcharts

### Phase 2 (6-8 weeks)

- Interview prep module
- Cover letter generation
- Competitive benchmarking
- Job application tracker
- UI polish & analytics

### Phase 3+

- Collaborative editing
- Industry-specific templates
- Batch generation
- ATS sandbox integration

***

## FINAL GUARD RAILS & WARNINGS

### What This System WILL NOT Do

❌ **Lie or fabricate** — Only reframe truthful information  
❌ **Hide red flags** — Flag concerns explicitly  
❌ **Optimize for deception** — Designed for honest self-presentation  
❌ **Bypass actual skill requirements** — Cannot magically make unqualified candidates qualified  
❌ **Guarantee interviews** — Improves odds, doesn't guarantee outcomes  

### User Responsibilities

1. **Verify all claims** — User is responsible for truth in final resume
2. **Disclose limitations** — If your background doesn't match JD, we flag it
3. **No over-tailoring** — We warn when resume appears over-optimized
4. **Ethical use** — System assumes honest self-representation

### Audit Trail

Every resume change is logged with:
- Timestamp
- Original → Rewritten
- Rationale
- Risk flags
- User confirmation (if risky)

This creates a defensible record.

***

## SUMMARY

This **Resume Dashboard** is a **defensible, modular system** that:

1. **Preserves truthfulness** via guard rails and validation
2. **Explains every change** via detailed changelogs
3. **Detects hallucinations** via multi-layered checking
4. **Scales efficiency** (one-click tailoring for unlimited JDs)
5. **Builds long-term value** (master profile + resume library)
6. **Minimizes risk** (stress tests, confidence scores, warnings)

**It's production-ready in spirit, build-friendly in design.**