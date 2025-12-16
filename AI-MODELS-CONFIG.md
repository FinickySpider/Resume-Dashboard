# AI Models Configuration Reference

**Source:** `assistant-eisen-gm.html` (v3.9.3)  
**API Provider:** OpenAI (exclusive)  
**Last Updated:** Based on codebase inspection

---

## API Endpoints

### Chat Completions
```
POST https://api.openai.com/v1/chat/completions
```
- Used for all chat and reasoning interactions
- Requires: `Authorization: Bearer sk-{key}`
- Parameters documented below

### Embeddings (Text Search)
```
POST https://api.openai.com/v1/embeddings
```
- Used for semantic search and vector storage
- Fixed embedding model: `text-embedding-3-small`
- Hardcoded in 3 locations (lines 8866, 8915, 8956)

---

## Available Models (13 total)

### 💰 Budget-Friendly (Recommended)
| Model ID | Display Name | Input Cost | Output Cost | Use Case |
|----------|--------------|-----------|------------|----------|
| `gpt-4o-mini` | GPT-4o Mini | $0.15/1M | $0.60/1M | Fast, affordable for most tasks |
| `gpt-4.1-nano` | GPT-4.1 Nano | $0.10/1M | $0.40/1M | Fastest, lowest cost GPT-4.1 |
| `gpt-5-nano` | GPT-5 Nano | $0.05/1M | $0.40/1M | Fastest GPT-5, very cheap |

### ⚖️ Balanced
| Model ID | Display Name | Input Cost | Output Cost | Use Case | Reasoning |
|----------|--------------|-----------|------------|----------|-----------|
| `gpt-4o` | GPT-4o | $2.50/1M | $10.00/1M | Flagship general-purpose | ❌ No |
| `gpt-4.1-mini` | GPT-4.1 Mini | $0.40/1M | $1.60/1M | Smaller, faster GPT-4.1 | ❌ No |
| `gpt-5-mini` | GPT-5 Mini | $0.25/1M | $2.00/1M | Balanced cost and quality | ✅ Yes |
| `o4-mini` | o4-mini | $1.10/1M | $4.40/1M | Smaller reasoning model | ✅ Yes |

### ⚠️ Premium (Higher Cost)
| Model ID | Display Name | Input Cost | Output Cost | Use Case | Reasoning |
|----------|--------------|-----------|------------|----------|-----------|
| `gpt-4.1` | GPT-4.1 | $2.00/1M | $8.00/1M | Smartest non-reasoning, 1M context | ❌ No |
| `gpt-5` | GPT-5 | $1.25/1M | $10.00/1M | Previous flagship reasoning | ✅ Yes |
| `gpt-5.1` | GPT-5.1 | $1.25/1M | $10.00/1M | Flagship reasoning/coding | ✅ Yes |
| `o3-mini` | o3-mini | $1.10/1M | $4.40/1M | Smaller reasoning model | ✅ Yes |

### 🔴 Expensive (Use with caution)
| Model ID | Display Name | Input Cost | Output Cost | Use Case | Reasoning |
|----------|--------------|-----------|------------|----------|-----------|
| `o3` | o3 | $2.00/1M | $8.00/1M | Full reasoning, slow but powerful | ✅ Yes |
| `o4-mini-deep-research` | o4-mini Deep Research | $2.00/1M | $8.00/1M | Deep research model | ✅ Yes |

---

## Reasoning Models (Automated Detection)

**Detection Logic** (Line 9744):
```javascript
const isReasoningModel = model.startsWith('o') || model.startsWith('gpt-5');
```

**Reasoning Models in Current Config:**
- All `o*` models: `o3`, `o3-mini`, `o4-mini`, `o4-mini-deep-research`
- All `gpt-5*` models: `gpt-5`, `gpt-5.1`, `gpt-5-mini`, `gpt-5-nano`

**Behavior Differences:**

| Feature | Standard Models | Reasoning Models |
|---------|-----------------|------------------|
| Temperature Parameter | ✅ Supported (0-2 range) | ❌ Removed from request |
| Top-P | ✅ Supported | ❌ Removed from request |
| Frequency Penalty | ✅ Supported | ❌ Removed from request |
| Presence Penalty | ✅ Supported | ❌ Removed from request |
| Max Tokens Parameter | `max_tokens` | `max_completion_tokens` |
| Minimum Max Tokens | Uses user setting | Minimum 4000 tokens |
| Internal Reasoning | N/A | Uses tokens for reasoning steps |

---

## API Request Parameters

### Standard Models Request
```javascript
{
  "model": "gpt-4o",
  "messages": [...],
  "max_tokens": 2000,           // or user setting
  "temperature": 0.7,            // Range: 0-2, default 0.7
  "top_p": 1.0,
  "frequency_penalty": 0,
  "presence_penalty": 0
}
```

### Reasoning Models Request
```javascript
{
  "model": "o3",
  "messages": [...],
  "max_completion_tokens": 4000 // Minimum 4000, or max(userSetting, 4000)
  // NO temperature, top_p, frequency_penalty, or presence_penalty
}
```

---

## Configuration Settings (Lines 9754-9768)

### Temperature
- **Range:** 0 to 2
- **Default:** 0.7
- **Purpose:** Controls randomness/creativity
  - 0 = Deterministic, focused
  - 0.7 = Balanced (default)
  - 2.0 = Maximum creativity
- **Note:** Disabled for reasoning models

### Max Tokens
- **User-Settable:** Yes
- **Reasoning Model Minimum:** 4000 tokens
- **Standard Models:** Uses user-specified value
- **Parameter Name (Reasoning):** `max_completion_tokens`
- **Parameter Name (Standard):** `max_tokens`

### Top-P
- **Supported:** Standard models only
- **Default:** 1.0
- **Purpose:** Nucleus sampling alternative to temperature

### Frequency & Presence Penalties
- **Supported:** Standard models only
- **Purpose:** Control repetition in output
- **Default:** 0 (disabled)

---

## Authentication

### API Key Format
```javascript
// Validation (used in 3+ locations)
apiKey.startsWith('sk-')
```

### Bearer Token Pattern
```
Authorization: Bearer sk-{api_key}
```

### Storage
- **Location:** Browser `localStorage`
- **Key:** Likely `apiKey` or similar
- **Persistence:** Across page reloads
- **Validation Trigger:** API call locations (3 identified)

---

## Embedding Model

### Hardcoded Model
```
text-embedding-3-small
```

### Locations in Code
- Line 8866: Embeddings generation
- Line 8915: Embeddings query
- Line 8956: Additional embedding reference

### Notes
- Fixed (not user-selectable)
- Small variant optimized for speed over quality
- Used for vector search / semantic similarity

---

## Integration Checklist for New Models

To add a new OpenAI model to this system, follow these steps:

### 1. Model Definition
- [ ] Add `<option value="MODEL_ID">Display Name — $price/1M</option>` to both:
  - `modelSelect` (line 2503+) with `data-cost` and `data-desc` attributes
  - `settingsModelSelect` (line 3041+)
- [ ] Group in appropriate category (Budget/Balanced/Premium/Expensive)

### 2. Reasoning Model Support (if applicable)
- [ ] If model starts with `o` or `gpt-5`: Update detection logic (line 9744)
- [ ] Verify minimum token limits (reasoning min: 4000)
- [ ] Test that temperature is NOT sent in request body

### 3. API Compatibility
- [ ] Confirm endpoint: `https://api.openai.com/v1/chat/completions`
- [ ] Verify parameter names (`max_tokens` vs `max_completion_tokens`)
- [ ] Test authentication with existing Bearer token flow
- [ ] Validate cost calculation display

### 4. Testing
- [ ] Send test message with new model
- [ ] Verify reasoning models don't include temperature in request
- [ ] Confirm output is parsed correctly
- [ ] Check cost display matches actual pricing

### 5. Documentation
- [ ] Update this file with new model info
- [ ] Add to appropriate category
- [ ] Note reasoning capability
- [ ] Document any special parameters

---

## Code Locations Reference

| Component | Line(s) | Purpose |
|-----------|---------|---------|
| Model Selector (Main) | 2503-2525 | Dropdown with all models + cost/desc |
| Settings Model Selector | 3041-3065 | Settings panel model picker |
| Reasoning Detection | 9744 | `isReasoningModel` logic |
| Request Builder | 9754-9768 | Creates API request with conditional parameters |
| Embedding Model | 8866, 8915, 8956 | Hard-coded `text-embedding-3-small` |
| API Endpoints | 8859, 8949, 9764 | Three API call locations |
| Temperature Setting | UI: input type="range" | Range 0-2, step 0.1, default 0.7 |

---

## Known Deprecations / Gotchas

### ⚠️ Deprecated Models (Not in Config)
These models are NOT currently supported (verify if removing intentionally):
- `gpt-3.5-turbo`
- `gpt-4` (original)
- `text-embedding-ada-002` (old embedding model)
- Any `legacy` models

### ⚠️ Embedding Model is Fixed
- Cannot be changed via UI
- All vector searches use `text-embedding-3-small`
- Changing would break existing vector indices
- Would need migration strategy if updated

### ⚠️ Reasoning Model Behavior
- Slower response times (internal reasoning overhead)
- Minimum 4000 tokens enforced even if user sets lower
- Cannot adjust reasoning verbosity (fixed by OpenAI)
- Temperature/top_p ignored if sent (API rejects)

### ⚠️ Cost Calculations
- Display pricing is static (hardcoded in `data-cost` attributes)
- Update required if OpenAI changes pricing
- No automatic fetching from OpenAI pricing API
- Calculations at lines 2510-2525 show formatting only

---

## Integration with Other Projects

### To Use This Config in Another Project:
1. Copy model list from this document
2. Implement reasoning model detection: `model.startsWith('o') || model.startsWith('gpt-5')`
3. Conditionally build request body:
   - Reasoning: `max_completion_tokens`, no temperature/penalties
   - Standard: `max_tokens`, include temperature/penalties
4. Use same embedding model: `text-embedding-3-small`
5. Endpoint: `https://api.openai.com/v1/chat/completions`
6. Auth: `Authorization: Bearer sk-{key}`

### Migration Notes:
- This config supports up to 13 simultaneous models
- Adding 14+ models may require UI refactoring
- Pricing is static (not auto-updated from OpenAI)
- No multi-provider abstraction (hardcoded to OpenAI)

---

## Future Enhancement Ideas

1. **Dynamic Model Loading:** Fetch model list from OpenAI API instead of hardcoding
2. **Multi-Provider Support:** Abstract API endpoints and parameters
3. **Auto-Pricing:** Real-time pricing from OpenAI API
4. **Reasoning Complexity Levels:** Allow users to toggle reasoning depth (if OpenAI supports)
5. **Model Capabilities Matrix:** UI showing input types, context windows, special features per model
6. **Cost Tracking:** Per-model cost aggregation across sessions
7. **Token Streaming:** Implement `stream: true` for real-time response display

---

**Generated from:** `assistant-eisen-gm.html` (11,880 lines)  
**For Project:** Rogue Adventure Data Mining / Eisen GM Assistant  
**Intended Use:** Cross-project AI integration reference
