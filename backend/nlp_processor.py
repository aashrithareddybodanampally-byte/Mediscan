"""
nlp_processor.py — Core NLP pipeline for MediScan.

Uses:
  - sshleifer/distilbart-cnn-12-6       (summarization)
  - all-MiniLM-L6-v2                    (sentence embeddings for FAISS retrieval)
  - deepset/roberta-base-squad2         (extractive QA)
  - NLTK + heuristics                   (insight extraction, evidence strength)

RAG Pipeline:
  Question → Intent Router → Section Lookup → RoBERTa QA → Heuristic fallback
"""

import re
import math
import logging
import os
import pickle
import numpy as np

logger = logging.getLogger(__name__)

# ─── Lazy-loaded globals ──────────────────────────────────────────────────────
_summarizer = None
_embedder = None
_qa_model = None
_faiss_index = None
_faiss_chunks = []
_doc_full_text = ""
_doc_sections: dict = {}
_np_embeddings = None
_last_analysis_results = None

INDEX_CACHE_FILE = os.path.join(os.path.dirname(__file__), "data", "index_cache.pkl")

SUMMARIZER_MODEL = "sshleifer/distilbart-cnn-12-6"
EMBEDDER_MODEL = "all-MiniLM-L6-v2"
QA_MODEL = "deepset/roberta-base-squad2"


def save_rag_index():
    global _faiss_index, _faiss_chunks, _doc_full_text, _np_embeddings, _doc_sections, _last_analysis_results
    try:
        os.makedirs(os.path.dirname(INDEX_CACHE_FILE), exist_ok=True)
        with open(INDEX_CACHE_FILE, "wb") as f:
            data = {
                "chunks": _faiss_chunks,
                "full_text": _doc_full_text,
                "sections": _doc_sections,
                "embeddings": _np_embeddings,
                "last_results": _last_analysis_results,
            }
            pickle.dump(data, f)
        logger.info("RAG index saved to cache.")
    except Exception as e:
        logger.warning(f"Could not save RAG index to cache: {e}")


def load_rag_index():
    global _faiss_index, _faiss_chunks, _doc_full_text, _np_embeddings, _doc_sections
    if _faiss_chunks: return True # Already loaded
    
    if not os.path.exists(INDEX_CACHE_FILE):
        return False
        
    try:
        with open(INDEX_CACHE_FILE, "rb") as f:
            data = pickle.load(f)
            _faiss_chunks = data.get("chunks", [])
            _doc_full_text = data.get("full_text", "")
            _doc_sections = data.get("sections", {})
            _np_embeddings = data.get("embeddings")
            _last_analysis_results = data.get("last_results")
            
            if _np_embeddings is not None:
                try:
                    import faiss
                    dim = _np_embeddings.shape[1]
                    _faiss_index = faiss.IndexFlatIP(dim)
                    _faiss_index.add(_np_embeddings)
                    logger.info("FAISS index restored from cache.")
                except Exception as e:
                    logger.warning(f"FAISS restoration failed: {e}")
            return True
    except Exception as e:
        logger.warning(f"Could not load RAG index from cache: {e}")
        return False


def reset_rag_index():
    global _faiss_index, _faiss_chunks, _doc_full_text, _np_embeddings, _doc_sections, _last_analysis_results
    _faiss_index = None
    _faiss_chunks = []
    _doc_full_text = ""
    _doc_sections = {}
    _np_embeddings = None
    _last_analysis_results = None
    if os.path.exists(INDEX_CACHE_FILE):
        try:
            os.remove(INDEX_CACHE_FILE)
        except:
            pass


def get_summarizer():
    global _summarizer
    if _summarizer is None:
        try:
            import torch
            from transformers import pipeline
            logger.info("Loading summarization model...")
            _summarizer = pipeline("summarization", model=SUMMARIZER_MODEL, device=-1, truncation=True)
            logger.info("Summarization model loaded.")
        except Exception as e:
            logger.warning(f"Neural summarizer unavailable ({e}). Using extractive fallback.")
            _summarizer = "EXTRACTIVE_FALLBACK"
    return _summarizer


def get_embedder():
    global _embedder
    if _embedder is None:
        try:
            from sentence_transformers import SentenceTransformer
            logger.info("Loading embedding model...")
            _embedder = SentenceTransformer(EMBEDDER_MODEL)
            logger.info("Embedding model loaded.")
        except Exception as e:
            logger.warning(f"Embedding model unavailable ({e}). Using keyword fallback.")
            _embedder = "UNAVAILABLE"
    return _embedder


def get_qa_model():
    global _qa_model
    if _qa_model is None:
        try:
            import torch
            from transformers import pipeline
            logger.info(f"Loading QA model: {QA_MODEL}...")
            _qa_model = pipeline("question-answering", model=QA_MODEL, device=-1, handle_impossible_answer=True)
            logger.info("QA model loaded.")
        except Exception as e:
            logger.warning(f"QA model unavailable ({e}). Using heuristic fallback.")
            _qa_model = "UNAVAILABLE"
    return _qa_model


# ─── Pure-Python Extractive Summarizer (zero torch required) ─────────────────

def _extractive_summarize(text: str, num_sentences: int = 5) -> str:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if len(s.split()) >= 6]
    if not sentences:
        return text[:500]
    if len(sentences) <= num_sentences:
        return " ".join(sentences)

    STOPWORDS = {
        "the","a","an","and","or","but","in","on","at","to","for","of","with",
        "is","are","was","were","be","been","being","have","has","had","do","does",
        "did","will","would","could","should","may","might","this","that","these",
        "those","it","its","we","our","they","their","he","she","his","her","as",
        "by","from","into","through","during","including","until","against",
        "between","among","also","such","than","then","both","each",
    }

    def tokenize(s):
        return [w for w in re.sub(r"[^\w]", " ", s.lower()).split()
                if w not in STOPWORDS and len(w) > 2]

    doc_tokens = [tokenize(s) for s in sentences]
    N = len(sentences)
    all_words = set(w for tokens in doc_tokens for w in tokens)
    idf = {}
    for w in all_words:
        df = sum(1 for tokens in doc_tokens if w in tokens)
        idf[w] = math.log((N + 1) / (df + 1)) + 1.0

    scores = []
    for tokens in doc_tokens:
        if not tokens:
            scores.append(0.0)
            continue
        freq = {}
        for t in tokens:
            freq[t] = freq.get(t, 0) + 1
        total = len(tokens)
        score = sum((freq[w] / total) * idf.get(w, 0) for w in freq) / len(freq)
        scores.append(score)

    for i in range(min(3, len(scores))):
        scores[i] *= 1.35

    top_idx = sorted(
        sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)[:num_sentences]
    )
    summary = " ".join(sentences[i] for i in top_idx)
    
    # Clean up citations like [1], [2-4], (Author, 2020)
    summary = re.sub(r"\[\d+(?:[–-]\d+)?(?:,\s*\d+)*\]", "", summary)
    summary = re.sub(r"\s+", " ", summary).strip()
    
    # Ensure readability
    if summary and summary[0].islower():
        summary = summary[0].upper() + summary[1:]
    if summary and summary[-1] not in ".!?":
        summary += "."
        
    return summary


# ─── Helpers ──────────────────────────────────────────────────────────────────

def chunk_text(text: str, max_chars: int = 900) -> list:
    sentences = re.split(r"(?<=[.!?])\s+", text)
    chunks, current = [], ""
    for s in sentences:
        if len(current) + len(s) < max_chars:
            current += " " + s
        else:
            if current.strip():
                chunks.append(current.strip())
            current = s
    if current.strip():
        chunks.append(current.strip())
    return chunks or [text[:max_chars]]


def safe_summarize(text: str, max_length: int = 180, min_length: int = 50) -> str:
    text = text.strip()
    if not text or len(text.split()) < 20:
        return text
    text = text[:3500]
    pipe = get_summarizer()
    if pipe not in (None, "EXTRACTIVE_FALLBACK"):
        try:
            result = pipe(text, max_length=max_length,
                          min_length=min(min_length, max(10, len(text.split()) // 3)),
                          do_sample=False)
            return result[0]["summary_text"]
        except Exception as e:
            logger.warning(f"Neural summarization failed ({e}), using extractive fallback.")
    num_sents = max(3, max_length // 30)
    return _extractive_summarize(text, num_sentences=num_sents)


# ─── Role-specific vocabulary simplification ──────────────────────────────────

ROLE_PROMPTS = {
    "general": "layman",
    "undergraduate": "basic",
    "postgraduate": "intermediate",
    "researcher": "advanced",
    "healthcare": "clinical",
}

MEDICAL_TERMS = {
    "myocardial infarction": {
        "layman": "a heart attack — when a blocked artery cuts off blood to the heart muscle and it starts to die",
        "basic": "heart attack",
        "intermediate": "heart muscle cell death due to blocked blood supply",
        "advanced": "ischemic necrosis of myocardial tissue",
        "clinical": "ST-elevation or NSTEMI myocardial infarction",
    },
    "hypertension": {
        "layman": "high blood pressure — like water pressure too high in a pipe, silently straining your heart over time",
        "basic": "high blood pressure",
        "intermediate": "chronically elevated blood pressure (>=140/90 mmHg)",
        "advanced": "primary or secondary hypertension",
        "clinical": "systemic arterial hypertension",
    },
    "randomized controlled trial": {
        "layman": "a fair experiment where people are randomly split into groups — like flipping a coin to decide who gets the real treatment vs a dummy one",
        "basic": "a study where participants are randomly assigned to groups",
        "intermediate": "gold-standard experimental design with random allocation",
        "advanced": "RCT with blinding and allocation concealment",
        "clinical": "phase III/IV RCT per CONSORT guidelines",
    },
    "p-value": {
        "layman": "a score that tells you if a result is real or just a fluke — below 0.05 usually means it is probably real and not due to chance",
        "basic": "a number showing if results are likely due to chance (lower = stronger)",
        "intermediate": "probability of observing results if null hypothesis is true",
        "advanced": "statistical significance threshold (typically p<0.05)",
        "clinical": "alpha-level threshold for rejecting null hypothesis",
    },
    "cohort study": {
        "layman": "researchers follow a group of real people for years watching what happens — like tracking 1,000 smokers vs non-smokers over 20 years",
        "basic": "a study that follows a group of people over time",
        "intermediate": "observational study tracking exposures and outcomes",
        "advanced": "prospective or retrospective cohort design",
        "clinical": "longitudinal cohort with defined exposure and outcome criteria",
    },
    "meta-analysis": {
        "layman": "a super-study that combines dozens of smaller studies to get a much stronger, more reliable answer than any single study could",
        "basic": "a study combining results from many other studies",
        "intermediate": "statistical pooling of results from multiple studies",
        "advanced": "systematic quantitative synthesis with heterogeneity assessment",
        "clinical": "level I evidence via pooled effect estimates",
    },
    "placebo": {
        "layman": "a sugar pill or fake treatment — used so researchers can prove the real drug works better than doing nothing",
        "basic": "a fake treatment used for comparison",
        "intermediate": "inactive control treatment to test real effect",
        "advanced": "inert comparator controlling for placebo effect",
        "clinical": "double-blind placebo comparator arm",
    },
    "confidence interval": {
        "layman": "a range of values the true answer likely falls within — like saying the temperature tomorrow will probably be between 25-30 degrees",
        "basic": "a range showing where the true value probably lies",
        "intermediate": "statistical range capturing true parameter with 95% probability",
        "advanced": "95% CI reflecting sampling variability of the estimate",
        "clinical": "CI used to assess precision and clinical significance of estimates",
    },
    "statistical significance": {
        "layman": "a way of saying the result is very unlikely to be a lucky coincidence — it probably reflects something real happening",
        "basic": "a result unlikely to happen by chance",
        "intermediate": "result with p-value below the threshold (usually 0.05)",
        "advanced": "rejection of null hypothesis at predetermined alpha level",
        "clinical": "threshold for concluding observed effect is not due to chance",
    },
    "immune response": {
        "layman": "your body's defense system switching on — like your own internal army mobilizing to fight off something harmful",
        "basic": "how the body fights off infections or foreign substances",
        "intermediate": "activation of innate and adaptive immune cells",
        "advanced": "cellular and humoral immunity cascade activation",
        "clinical": "innate/adaptive immunological response to antigen",
    },
}


def simplify_terminology(text: str, role: str) -> list:
    level = ROLE_PROMPTS.get(role, "layman" if role == "general" else "intermediate")
    found = []
    text_lower = text.lower()
    for term, definitions in MEDICAL_TERMS.items():
        if term in text_lower:
            found.append({
                "term": term,
                "explanation": definitions.get(level, definitions.get("basic", "")),
                "level": level,
            })
    return found


# ─── Key Insight Extraction ───────────────────────────────────────────────────

def extract_key_insights(sections: dict, full_text: str) -> dict:
    text = full_text.lower()

    sample_match = re.search(
        r"(?:n\s*=\s*|sample\s+(?:size\s+)?(?:of\s+)?|(?:total\s+of\s+)|(\d+)\s+participants?)(\d[\d,]*)",
        text,
    )
    sample_size = "Not specified"
    if sample_match:
        raw = sample_match.group(2) or sample_match.group(1) or ""
        sample_size = raw.replace(",", "") if raw else "Not specified"

    study_types = {
        "randomized controlled trial": "Randomized Controlled Trial (RCT)",
        " rct ": "Randomized Controlled Trial (RCT)",
        "cohort study": "Cohort Study",
        "case-control": "Case-Control Study",
        "cross-sectional": "Cross-Sectional Study",
        "systematic review": "Systematic Review",
        "meta-analysis": "Meta-Analysis",
        "case report": "Case Report",
        "observational": "Observational Study",
        "longitudinal": "Longitudinal Study",
        "clinical trial": "Clinical Trial",
    }
    study_type = "Not specified"
    for key, label in study_types.items():
        if key in text:
            study_type = label
            break

    objective = "Not explicitly stated"
    obj_patterns = [
        r"(?:this study|the study|we)\s+(?:aimed?|sought|investigated?|examined?|evaluated?|explored?)\s+(?:to\s+)?(.{30,200}?)[.!]",
        r"(?:the\s+)?(?:aim|purpose|objective)\s+of\s+this\s+(?:study|research|paper)\s+(?:was|is)\s+to\s+(.{20,200}?)[.!]",
        r"we\s+(?:hypothesize[d]?|propose[d]?)\s+that\s+(.{20,200}?)[.!]",
    ]
    for pat in obj_patterns:
        m = re.search(pat, text)
        if m:
            objective = m.group(1).strip()
            if not objective.endswith('.'): objective += '.'
            objective = objective.capitalize()
            break
    
    # Clean up citations
    objective = re.sub(r"\[\d+(?:[–-]\d+)?(?:,\s*\d+)*\]", "", objective).strip()

    limitations = []
    lim_section = sections.get("discussion", "") + " " + sections.get("conclusion", "")
    lim_patterns = [
        r"(?:limitation[s]?\s+(?:of\s+)?(?:this\s+)?(?:study|research|work)\s+include[s]?\s*)(.{20,300}?)[.!]",
        r"(?:this\s+study\s+(?:has|is)\s+(?:several\s+)?limitations?[:\s]*)(.{20,300}?)[.!]",
        r"(?:however[,\s]+(?:we\s+)?(?:acknowledge[d]?|note[d]?))\s+(.{20,200}?)[.!]",
    ]
    for pat in lim_patterns:
        matches = re.findall(pat, lim_section.lower())
        limitations.extend([m.strip().capitalize() for m in matches[:3]])
    limitations = list(set(limitations))[:3] or ["Not explicitly stated in text"]

    results_text = sections.get("results", full_text[:2000])
    result_sentences = re.split(r"(?<=[.!?])\s+", results_text)
    key_result_sentences = [
        s for s in result_sentences
        if any(kw in s.lower() for kw in [
            "significant", "found", "showed", "demonstrat", "indicat",
            "increas", "decreas", "reduc", "improv", "associat", "result"
        ])
    ][:4]
    main_results = " ".join(key_result_sentences) or "Data results were not found in a specific section; see paper for details."
    main_results = re.sub(r"\[\d+(?:[–-]\d+)?(?:,\s*\d+)*\]", "", main_results).strip()
    if main_results and not main_results.endswith('.'): main_results += '.'

    conclusion_text = sections.get("conclusion", "")
    conclusion_summary = conclusion_text[:500].strip() or "No explicit conclusion section was detected."
    conclusion_summary = re.sub(r"\[\d+(?:[–-]\d+)?(?:,\s*\d+)*\]", "", conclusion_summary).strip()
    if conclusion_summary and not conclusion_summary.endswith('.'): conclusion_summary += '.'

    return {
        "research_objective": objective,
        "sample_size": sample_size,
        "study_type": study_type,
        "main_results": main_results[:600],
        "limitations": limitations,
        "conclusion_summary": conclusion_summary,
    }


# ─── Evidence Strength ────────────────────────────────────────────────────────

def estimate_evidence_strength(insights: dict, sections: dict, full_text: str) -> dict:
    score = 0
    reasons = []

    study_type = insights.get("study_type", "").lower()
    type_scores = {
        "meta-analysis": 30, "systematic review": 28,
        "randomized controlled trial": 25, "rct": 25,
        "cohort": 15, "case-control": 12, "cross-sectional": 10,
        "observational": 8, "case report": 4,
    }
    for key, pts in type_scores.items():
        if key in study_type:
            score += pts
            # Use the capitalized key or a mapping for the label
            label = key.title()
            reasons.append(f"This is a {label} — one of the more reliable types of research. (+{pts})")
            break
    else:
        score += 5
        reasons.append("The specific study type wasn't clearly flagged, using a baseline score. (+5)")

    sample_str = insights.get("sample_size", "")
    try:
        n = int(re.sub(r"[^\d]", "", sample_str))
        pts = 25 if n > 10000 else 20 if n > 1000 else 12 if n > 100 else 7 if n > 30 else 3
        score += pts
        reasons.append(f"Large sample size (n={n}) increases the reliability of findings. (+{pts})")
    except Exception:
        score += 5
        reasons.append("The number of participants wasn't clearly identified. (+5)")

    lims = insights.get("limitations", [])
    if lims and lims[0] != "Not explicitly stated in text":
        score += 10
        reasons.append("Study limitations were transparently disclosed by the authors. (+10)")
    else:
        reasons.append("Caution: No specific study limitations were mentioned.")

    text_lower = full_text.lower()
    stat_terms = ["confidence interval", "p-value", "p <", "p=", "odds ratio",
                  "hazard ratio", "relative risk", "95% ci", "regression"]
    stat_count = sum(1 for t in stat_terms if t in text_lower)
    stat_pts = min(15, stat_count * 3)
    score += stat_pts
    if stat_count > 3:
        reasons.append(f"Scientific rigor: Found {stat_count} statistical indicators (p-values, CIs, etc). (+{stat_pts})")

    score = max(0, min(100, score))
    level = "High" if score >= 70 else "Moderate" if score >= 40 else "Low"
    color = "green" if score >= 70 else "amber" if score >= 40 else "red"

    return {"score": score, "level": level, "color": color, "reasons": reasons}


# ─── Internal Consistency Verification ───────────────────────────────────────

def verify_internal_consistency(sections: dict) -> dict:
    conclusion_text = sections.get("conclusion", "")
    results_text = sections.get("results", "")
    discussion_text = sections.get("discussion", "")
    evidence_text = results_text + " " + discussion_text

    if not conclusion_text.strip():
        return {"verdict": "Unable to verify", "explanation": "No conclusion section detected.",
                "similarity_score": None, "flags": []}

    claim_sentences = re.split(r"(?<=[.!?])\s+", conclusion_text.strip())
    claim_sentences = [s for s in claim_sentences if len(s.split()) > 6][:5]

    if not claim_sentences or not evidence_text.strip():
        return {"verdict": "Unable to verify", "explanation": "Insufficient text for comparison.",
                "similarity_score": None, "flags": []}

    try:
        embedder = get_embedder()
        if embedder in (None, "UNAVAILABLE"):
            raise RuntimeError("Embedder not available")
        import numpy as np

        evidence_chunks = chunk_text(evidence_text[:3000], 500)[:10]
        claim_embeddings    = embedder.encode(claim_sentences, convert_to_numpy=True)
        evidence_embeddings = embedder.encode(evidence_chunks, convert_to_numpy=True)

        from sklearn.metrics.pairwise import cosine_similarity
        sim_matrix = cosine_similarity(claim_embeddings, evidence_embeddings)
        avg_similarity = float(np.mean(sim_matrix.max(axis=1)))

    except Exception as e:
        logger.warning(f"Embedding failed ({e}); using keyword overlap fallback.")
        conclusion_words = set(re.sub(r"[^\w]", " ", conclusion_text.lower()).split())
        evidence_words   = set(re.sub(r"[^\w]", " ", evidence_text[:3000].lower()).split())
        overlap = len(conclusion_words & evidence_words) / max(1, len(conclusion_words))
        avg_similarity = min(0.9, overlap * 1.6)

    flags = []
    for phrase in ["all patients", "always", "never", "universally", "definitively proves",
                   "completely eliminates", "the cure", "100%", "no side effects"]:
        if phrase in conclusion_text.lower():
            flags.append(f'Potential overgeneralization: "{phrase}" found in conclusion')

    if avg_similarity >= 0.45:
        verdict = "Strongly supported by results"
        explanation = "The conclusion is well-grounded. It directly matches the data and evidence presented in the results section."
    elif avg_similarity >= 0.25:
        verdict = "Partially supported"
        explanation = "The conclusion is mostly consistent, though some specific claims might not be directly mentioned in the results."
    else:
        verdict = "Weakly supported or potentially overstated"
        explanation = "Caution: The final conclusion seems much broader than what the actual results data shows."

    if flags:
        explanation += " Warning: overgeneralization language detected."

    return {"verdict": verdict, "explanation": explanation,
            "similarity_score": round(avg_similarity, 3), "flags": flags}


# ─── Full Pipeline ────────────────────────────────────────────────────────────

def run_full_analysis(filename: str, full_text: str, sections: dict, role: str) -> dict:
    import time
    t0 = time.time()
    from document_parser import estimate_reading_time, extract_metadata

    metadata = extract_metadata(full_text, filename)
    reading  = estimate_reading_time(full_text)

    SKIP_SECTIONS = {"references", "acknowledgements", "funding", "conflicts"}
    summaries = {}
    for sec_name, sec_text in sections.items():
        if sec_name in SKIP_SECTIONS or not sec_text.strip():
            continue
        summaries[sec_name] = _extractive_summarize(sec_text, num_sentences=4)

    insights     = extract_key_insights(sections, full_text)
    evidence     = estimate_evidence_strength(insights, sections, full_text)
    terms        = simplify_terminology(full_text[:3000], role)
    
    # Elaborate summary based on role designation
    level = ROLE_PROMPTS.get(role, "layman" if role == "general" else "intermediate")

    abstract_text = (sections.get("abstract") or "").strip()
    intro_text = (sections.get("introduction") or "").strip()
    methods_text = (sections.get("methods") or "").strip()
    results_text = (sections.get("results") or "").strip()
    conclusion_text = (sections.get("conclusion") or "").strip()
    discussion_text = (sections.get("discussion") or "").strip()

    # Build role-specific input text for summarization
    if level in ["layman", "basic"]:
        # Focus on background and high-level takeaways
        source_text = abstract_text + " " + intro_text[:1000] + " " + conclusion_text[:1000]
        max_len, min_len, num_sents = 250, 100, 5
    elif level == "clinical":
        # Focus on outcomes and implications for practice
        source_text = abstract_text + " " + results_text[:1500] + " " + discussion_text[:1000]
        max_len, min_len, num_sents = 350, 150, 8
    elif level == "advanced": # researcher
        # Focus on methodology and detailed results
        source_text = abstract_text + " " + methods_text[:1500] + " " + results_text[:1500]
        max_len, min_len, num_sents = 450, 200, 10
    else: # intermediate (postgrad)
        # Focus on results and conclusions
        source_text = abstract_text + " " + results_text[:1000] + " " + conclusion_text[:1000]
        max_len, min_len, num_sents = 300, 120, 7
        
    source_text = source_text.strip()
    if not source_text:
        source_text = full_text[:3000]

    from ai.summarizer import generate_summary
    overall_summary = generate_summary(source_text, max_length=max_len, min_length=min_len)
    
    elaborated_summary = overall_summary
    # Inject term definitions seamlessly into the summary for lower access levels
    if level in ["layman", "basic", "intermediate"]:
        for t in terms:
            term_str = t["term"]
            explanation = t["explanation"]
            pattern = re.compile(r'\b(' + re.escape(term_str) + r')\b', re.IGNORECASE)
            match = pattern.search(elaborated_summary)
            if match and explanation:
                elaborated_summary = elaborated_summary[:match.end()] + f" [{explanation}]" + elaborated_summary[match.end():]

    # Add role-specific framing and conclusion tie-in
    if level == "layman":
        intro = "Here is a simplified, easy-to-understand overview designed for general readers.\n\n"
        outro = f"\n\nIn plain terms, this study is a {insights['study_type']} involving {insights['sample_size']} participants showing that: {insights['main_results'].lower()}"
    elif level == "basic":
        intro = "Undergraduate Overview: This summary highlights the core concepts of the research.\n\n"
        outro = f"\n\nKey Takeaway: The study ({insights['study_type']}) utilized a sample of {insights['sample_size']} to demonstrate that {insights['main_results'].lower()}"
    elif level == "intermediate":
        intro = "Postgraduate Summary: An overview of the rationale and primary outcomes.\n\n"
        outro = f"\n\nClinical/Research Context: This {insights['study_type']} (n={insights['sample_size']}) found: {insights['main_results']} Note the limitations: {', '.join(insights['limitations'])}."
    elif level == "advanced":
        intro = "Researcher Abstract: Technical summary of the methodology and findings.\n\n"
        outro = f"\n\nMethodological Note: {insights['study_type']} with n={insights['sample_size']}. Significant results: {insights['main_results']} Key limitations: {', '.join(insights['limitations'])}."
    elif level == "clinical":
        intro = "Healthcare Professional Clinical Summary: Focus on evidence and actionable findings.\n\n"
        outro = f"\n\nEvidence Summary ({evidence['level']} Quality): A {insights['study_type']} (n={insights['sample_size']}) indicating {insights['main_results']} Practitioners should weigh the limitations: {', '.join(insights['limitations'])}."
    else:
        intro = ""
        outro = ""

    overall_summary = intro + elaborated_summary + outro

    verification = verify_internal_consistency(sections)

    logger.info(f"[timing] TOTAL analysis: {time.time()-t0:.1f}s")

    global _last_analysis_results
    _last_analysis_results = {
        "metadata": metadata,
        "reading_time": reading,
        "overall_summary": overall_summary,
        "section_summaries": summaries,
        "key_insights": insights,
        "evidence_strength": evidence,
        "terminology": terms,
        "verification": verification,
        "role": role,
    }
    save_rag_index()
    return _last_analysis_results


# ─── RAG: FAISS Indexing ─────────────────────────────────────────────────────

_np_embeddings = None


def build_faiss_index(full_text: str, sections: dict = None):
    global _faiss_index, _faiss_chunks, _doc_full_text, _np_embeddings, _doc_sections
    _doc_full_text = full_text
    if sections:
        _doc_sections = sections

    chunks = _sliding_window_chunks(full_text, size=400, overlap=80)
    if not chunks:
        return 0

    embedder = get_embedder()
    if embedder in (None, "UNAVAILABLE"):
        logger.warning("Embedder unavailable; storing chunks for keyword-only Q&A.")
        _faiss_chunks = chunks
        _np_embeddings = None
        _faiss_index = None
        return len(chunks)

    if len(chunks) > 200:
        step = len(chunks) // 200
        chunks = chunks[::step][:200]

    logger.info(f"Encoding {len(chunks)} chunks for semantic index...")
    import numpy as np
    embeddings = embedder.encode(chunks, convert_to_numpy=True,
                                 show_progress_bar=False, batch_size=32).astype("float32")

    norms = np.linalg.norm(embeddings, axis=1, keepdims=True)
    norms = np.where(norms == 0, 1, norms)
    embeddings = embeddings / norms

    _faiss_chunks = chunks
    _np_embeddings = embeddings

    try:
        import faiss
        dim = embeddings.shape[1]
        index = faiss.IndexFlatIP(dim)
        index.add(embeddings)
        _faiss_index = index
        logger.info(f"FAISS index built: {len(chunks)} chunks.")
    except Exception as e:
        _faiss_index = None
        logger.warning(f"FAISS unavailable ({e}). Using numpy fallback.")

    save_rag_index()
    return len(chunks)


def _sliding_window_chunks(text: str, size: int = 400, overlap: int = 80) -> list:
    sentences = re.split(r"(?<=[.!?])\s+", text)
    chunks, current = [], ""
    for sent in sentences:
        if len(current) + len(sent) <= size:
            current = (current + " " + sent).strip()
        else:
            if current:
                chunks.append(current)
            current = (current[-overlap:] + " " + sent).strip() if current else sent
    if current:
        chunks.append(current)
    return [c for c in chunks if len(c.split()) >= 5]


# ─── Question-Intent Routing ─────────────────────────────────────────────────

QUESTION_ROUTES = [
    {
        "intents": ["main finding", "key finding", "primary finding", "main result",
                    "key result", "what did", "what does", "what was found",
                    "what did the study find", "what were the findings"],
        "sections": ["results", "conclusion", "abstract"],
        "signals": ["found", "showed", "demonstrated", "revealed", "identified",
                    "associated", "significant", "suggests", "indicate", "observed"],
        "anti_signals": ["peer review", "acknowledge", "thank", "reviewer", "editor",
                         "correspond", "author contribution", "funding", "competing"],
    },
    {
        "intents": ["limitation", "weakness", "drawback", "shortcoming"],
        "sections": ["discussion", "conclusion"],
        "signals": ["limitation", "limited", "small sample", "cannot", "further research",
                    "future", "however", "caveat", "bias", "generalizab"],
        "anti_signals": [],
    },
    {
        "intents": ["methodology", "method", "approach", "design", "how was",
                    "how did they", "how were", "technique", "protocol", "procedure"],
        "sections": ["methods", "introduction"],
        "signals": ["used", "performed", "conducted", "recruited", "enrolled",
                    "measured", "assessed", "analyzed", "sequenced", "collected"],
        "anti_signals": [],
    },
    {
        "intents": ["sample size", "participants", "patients", "cohort", "population",
                    "how many", "number of"],
        "sections": ["methods", "results", "abstract"],
        "signals": ["participants", "patients", "n =", "sample", "enrolled",
                    "cohort", "subjects", "individuals"],
        "anti_signals": [],
    },
    {
        "intents": ["conclusion", "conclude", "recommend", "implication", "suggest"],
        "sections": ["conclusion", "discussion"],
        "signals": ["conclude", "suggest", "recommend", "implication", "therefore",
                    "overall", "in summary", "in conclusion", "taken together"],
        "anti_signals": [],
    },
    {
        "intents": ["objective", "aim", "purpose", "goal", "hypothesis", "research question"],
        "sections": ["abstract", "introduction"],
        "signals": ["aim", "objective", "purpose", "investigate", "examine",
                    "explore", "hypothesize", "sought", "we aimed"],
        "anti_signals": [],
    },
]


def _detect_question_intent(question: str):
    q = question.lower()
    for route in QUESTION_ROUTES:
        if any(intent in q for intent in route["intents"]):
            return route
    return None


def _score_sentence(sent: str, route: dict, q_words: set) -> float:
    s = sent.lower()
    for anti in route.get("anti_signals", []):
        if anti in s:
            return -1.0
    words = sent.split()
    if len(words) < 6 or len(words) > 60:
        return 0.0
    signal_score = min(0.6, sum(0.2 for sig in route.get("signals", []) if sig in s))
    s_words = set(re.sub(r"[^\w]", " ", s).split())
    overlap = len(q_words & s_words) / max(1, len(q_words))
    length_bonus = 0.1 if 10 <= len(words) <= 40 else 0.0
    return signal_score + overlap * 0.5 + length_bonus


def _extract_best_sentence(text: str, route: dict, q_words: set):
    sentences = re.split(r"(?<=[.!?])\s+", text)
    best_sent, best_score = "", 0.0
    for sent in sentences:
        sent = sent.strip()
        score = _score_sentence(sent, route, q_words)
        if score > best_score:
            best_score = score
            best_sent = sent
    return best_sent, best_score


def _heuristic_answer(question: str, scored_chunks: list):
    STOPWORDS = {
        "what", "which", "who", "when", "where", "how", "why", "is", "are",
        "was", "were", "the", "a", "an", "did", "do", "does", "this", "that",
        "study", "paper", "research", "article", "of", "in", "to", "for", "with", "and",
    }
    q_words = set(re.sub(r"[^\w]", " ", question.lower()).split()) - STOPWORDS
    route = _detect_question_intent(question)

    if route and _doc_sections:
        for sec_name in route["sections"]:
            sec_text = _doc_sections.get(sec_name, "")
            if not sec_text.strip():
                continue
            best_sent, best_score = _extract_best_sentence(sec_text, route, q_words)
            if best_sent and best_score > 0.15:
                return best_sent, round(min(best_score, 0.92), 3)

    if route:
        all_sentences = []
        for chunk_data in scored_chunks[:5]:
            for sent in re.split(r"(?<=[.!?])\s+", chunk_data["text"]):
                sent = sent.strip()
                score = _score_sentence(sent, route, q_words)
                if score > 0:
                    all_sentences.append((sent, score * (1 + chunk_data["score"])))
        if all_sentences:
            all_sentences.sort(key=lambda x: x[1], reverse=True)
            return all_sentences[0][0], round(min(all_sentences[0][1], 0.85), 3)

    best_sent, best_score = "", 0.0
    for chunk_data in scored_chunks[:3]:
        for sent in re.split(r"(?<=[.!?])\s+", chunk_data["text"]):
            sent = sent.strip()
            words = sent.split()
            if len(words) < 6 or len(words) > 60:
                continue
            s_words = set(re.sub(r"[^\w]", " ", sent.lower()).split())
            score = len(q_words & s_words) / max(1, len(q_words))
            if score > best_score:
                best_score, best_sent = score, sent

    return (best_sent or "This information is not included in the research paper."), round(best_score, 3)


def _keyword_chunk_search(question: str, chunks: list, k: int = 5) -> list:
    STOPWORDS = {
        "what","which","who","when","where","how","why","is","are","was","were",
        "the","a","an","and","or","but","in","on","at","to","for","of","with",
        "this","that","it","its","we","they","he","she","did","do","does","be",
    }
    q_words = set(re.sub(r"[^\w]", " ", question.lower()).split()) - STOPWORDS
    route = _detect_question_intent(question)
    signal_words = set(route["signals"]) if route else set()
    anti_words = set(route.get("anti_signals", [])) if route else set()

    scored = []
    for chunk in chunks:
        c_lower = chunk.lower()
        if sum(1 for a in anti_words if a in c_lower) >= 2:
            continue
        c_words = set(re.sub(r"[^\w]", " ", c_lower).split())
        overlap = len(q_words & c_words) / max(1, len(q_words))
        signal_bonus = sum(0.1 for s in signal_words if s in c_lower)
        scored.append({"text": chunk, "score": min(1.0, overlap + signal_bonus)})

    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored[:k]


# ─── RAG: Answer Generation ──────────────────────────────────────────────────

def answer_question(question: str) -> dict:
    global _faiss_index, _faiss_chunks, _np_embeddings, _doc_full_text, _doc_sections

    # Attempt to load from cache if memory is empty
    if not _faiss_chunks:
        load_rag_index()

    if not _faiss_chunks:
        return {
            "answer": "No document is currently loaded. Please upload and analyze a paper first so I can assist you!",
            "source_chunks": [], "confidence": 0.0, "method": "none",
        }

    embedder = get_embedder()
    q_emb = None
    if embedder not in (None, "UNAVAILABLE"):
        try:
            q_emb = embedder.encode([question], convert_to_numpy=True).astype("float32")
            q_norm = np.linalg.norm(q_emb)
            if q_norm > 0:
                q_emb = q_emb / q_norm
        except Exception as e:
            logger.warning(f"Question embedding failed ({e}); using keyword fallback.")
            q_emb = None

    k = min(5, len(_faiss_chunks))
    scored_chunks = []

    if q_emb is not None and _faiss_index is not None:
        try:
            import faiss
            distances, indices = _faiss_index.search(q_emb, k)
            scored_chunks = [
                {"text": _faiss_chunks[idx], "score": float(distances[0][rank])}
                for rank, idx in enumerate(indices[0]) if idx < len(_faiss_chunks)
            ]
        except Exception as e:
            logger.warning(f"FAISS search failed ({e}), falling back to numpy.")

    if not scored_chunks and q_emb is not None and _np_embeddings is not None:
        sims = (_np_embeddings @ q_emb.T).flatten()
        top_idx = np.argsort(sims)[::-1][:k]
        scored_chunks = [{"text": _faiss_chunks[i], "score": float(sims[i])} for i in top_idx]

    if not scored_chunks:
        scored_chunks = _keyword_chunk_search(question, _faiss_chunks, k=5)

    if not scored_chunks:
        return {
            "answer": "This information is not included in the research paper.",
            "source_chunks": [], "confidence": 0.0, "method": "none",
        }

    STOPWORDS = {
        "what","which","who","when","where","how","why","is","are","was","were",
        "the","a","an","did","do","does","this","that","study","paper","research",
        "of","in","to","for","with","and",
    }
    q_words = set(re.sub(r"[^\w]", " ", question.lower()).split()) - STOPWORDS
    route = _detect_question_intent(question)
    answer_text = ""
    confidence = 0.0
    method = "heuristic_fallback"
    top_chunks = scored_chunks[:2]

    # Layer 1: Section-routed extraction
    if route and _doc_sections:
        for sec_name in route["sections"]:
            sec_text = _doc_sections.get(sec_name, "")
            if not sec_text.strip():
                continue
            best_sent, best_score = _extract_best_sentence(sec_text, route, q_words)
            if best_sent and best_score > 0.2:
                answer_text = best_sent
                confidence = round(min(best_score, 0.92), 3)
                method = "section_routed"
                break

    # Layer 2: RoBERTa QA on retrieved chunks
    if not answer_text or confidence < 0.25:
        top_chunks = scored_chunks[:3]
        context = " ".join(c["text"] for c in top_chunks)[:2500]
        try:
            qa_pipe = get_qa_model()
            if qa_pipe in (None, "UNAVAILABLE"):
                raise RuntimeError("QA model not available")
            qa_result = qa_pipe(question=question, context=context,
                                max_answer_len=120, handle_impossible_answer=True)
            raw_answer = (qa_result.get("answer") or "").strip()
            raw_conf   = float(qa_result.get("score", 0.0))
            if raw_answer and len(raw_answer.split()) >= 4 and raw_conf > 0.05:
                answer_text = raw_answer
                confidence  = round(raw_conf, 3)
                method      = "extractive_rag"
        except Exception as e:
            logger.warning(f"QA model inference failed ({e}); using heuristic.")

    # Layer 3: Heuristic fallback
    if not answer_text or confidence < 0.15:
        heuristic_ans, heuristic_conf = _heuristic_answer(question, scored_chunks)
        
        # Heavily discount heuristic confidence for very short queries (e.g. 1-2 keywords)
        if len(q_words) < 3:
            heuristic_conf *= 0.1
            
        # If the heuristic is better than the low-confidence RAG, use it
        if heuristic_conf > max(confidence, 0.3):
            answer_text = heuristic_ans
            confidence = heuristic_conf
            method = "heuristic_fallback"

    answer_text = re.sub(r"\s*\[\d+(?:[–-]\d+)?(?:,\s*\d+)*\]\s*$", "", answer_text).strip()
    answer_text = re.sub(r"\[\d+(?:[–-]\d+)?(?:,\s*\d+)*\]", "", answer_text).strip()
    
    if answer_text and answer_text[-1] not in ".!?":
        answer_text += "."
        
    if confidence < 0.12 or answer_text in ["the data is not in the research paper", "this is not in the research paper", "This information is not included in the research paper.", "This information is not included in the research paper"]:
        answer_text = "This information is not included in the research paper."
    else:
        # Simplify / Polish
        if method == "heuristic_fallback":
            answer_text = "Based on my scan of the paper: " + answer_text
        elif method == "section_routed" and len(answer_text.split()) < 10:
            # If very short, try to capitalize
            answer_text = answer_text[0].upper() + answer_text[1:] if answer_text else answer_text

    return {
        "answer": answer_text,
        "source_chunks": [
            {"text": re.sub(r"\[\d+\]", "", c["text"][:300]), "relevance": round(c["score"], 3)}
            for c in top_chunks[:2]
        ],
        "confidence": confidence,
        "method": method,
    }