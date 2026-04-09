import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), "."))

# Suppress progress bars
os.environ["TQDM_DISABLE"] = "1"

from document_parser import extract_text, detect_sections
from nlp_processor import run_full_analysis, build_faiss_index, reset_rag_index, answer_question

def test():
    with open("rag_results.txt", "w", encoding="utf-8") as out:
        try:
            with open("../sample_doc.txt", "rb") as f:
                file_bytes = f.read()

            filename = "sample_doc.txt"
            
            full_text = extract_text(filename, file_bytes)
            sections = detect_sections(full_text)
            
            reset_rag_index()
            chunk_count = build_faiss_index(full_text, sections=sections)
            out.write(f"Indexed chunks: {chunk_count}\n")
            
            result = run_full_analysis(filename, full_text, sections, "researcher")
            
            questions = [
                "What was the sample size?",
                "What is the conclusion of the study?",
                "Does Drug X reduce myocardial infarction?",
                "What is the capital of France?",
            ]
            
            for q in questions:
                out.write(f"Q: {q}\n")
                ans = answer_question(q)
                out.write(f"A: {ans['answer']} (confidence: {ans['confidence']}, method: {ans['method']})\n\n")
                
        except Exception as e:
            out.write("Error: " + str(e) + "\n")

if __name__ == "__main__":
    test()
