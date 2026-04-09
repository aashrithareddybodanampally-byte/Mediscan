"""
main.py — MediScan FastAPI Backend
"""
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Form, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("MediScan backend starting up...")
    yield
    logger.info("MediScan backend shutting down.")


app = FastAPI(
    title="MediScan API",
    description="AI-Powered Medical Research Paper Analyzer",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class QuestionRequest(BaseModel):
    question: str


@app.get("/health")
def health():
    return {"status": "ok", "service": "MediScan API"}


@app.post("/analyze")
async def analyze_document(
    file: UploadFile = File(...),
    role: str = Form(default="researcher"),
):
    allowed_types = {".pdf", ".docx", ".txt"}
    filename = file.filename or "document"
    ext = os.path.splitext(filename)[1].lower()

    if ext not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: PDF, DOCX, TXT",
        )

    file_bytes = await file.read()
    if len(file_bytes) > 50 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large (max 50MB)")

    try:
        from document_parser import extract_text, detect_sections
        from nlp_processor import run_full_analysis, build_faiss_index, reset_rag_index

        logger.info(f"Extracting text from {filename}...")
        full_text = extract_text(filename, file_bytes)

        if len(full_text.strip()) < 100:
            raise HTTPException(
                status_code=422,
                detail="Document appears empty or text could not be extracted.",
            )

        logger.info("Detecting sections...")
        sections = detect_sections(full_text)

        logger.info("Building semantic search index...")
        reset_rag_index()
        chunk_count = build_faiss_index(full_text, sections=sections)

        logger.info(f"Running NLP pipeline (role={role})...")
        result = run_full_analysis(filename, full_text, sections, role)
        result["sections_detected"] = list(sections.keys())
        result["qa_chunks_indexed"] = chunk_count

        logger.info("Analysis complete.")
        return result

    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"Analysis failed: {e}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")


@app.post("/qa")
async def question_answer(req: QuestionRequest):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    try:
        from nlp_processor import answer_question
        result = answer_question(req.question)
        return result
    except Exception as e:
        logger.exception(f"Q&A failed: {e}")
        raise HTTPException(status_code=500, detail=f"Q&A failed: {str(e)}")


@app.get("/models/status")
def model_status():
    from nlp_processor import (
        _summarizer, _embedder, _qa_model, _faiss_chunks, 
        _np_embeddings, load_rag_index, _last_analysis_results
    )
    if not _faiss_chunks:
        load_rag_index()
    return {
        "summarizer_loaded": _summarizer is not None,
        "qa_ready": bool(_faiss_chunks),
        "indexed_chunks": len(_faiss_chunks),
        "last_results": _last_analysis_results,
    }