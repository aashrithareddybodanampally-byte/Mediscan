from transformers import pipeline

# Load local model once
local_summarizer = pipeline(
    "summarization",
    model="facebook/bart-large-cnn"
)

def generate_summary(text: str, max_length: int = 150, min_length: int = 40) -> str:
    # Use local HuggingFace transformer
    try:
        result = local_summarizer(
            text[:2000],
            max_length=max_length,
            min_length=min_length,
            do_sample=False
        )
        return result[0]["summary_text"]
    except Exception as e:
        return f"Local summarization error: {str(e)}"
