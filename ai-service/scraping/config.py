from __future__ import annotations

INSTITUTION_TYPES = {"IIT", "IIIT", "IISc", "NIT"}

TRACK_KEYWORDS: dict[str, list[str]] = {
    "AI/ML": [
        "artificial intelligence", "machine learning", "deep learning",
        "computer vision", "natural language", "nlp", "reinforcement learning",
        "data science", "llm", "generative", "agentic", "neural",
    ],
    "ECE": [
        "vlsi", "embedded", "signal processing", "communications", "wireless",
        "antenna", "photonics", "semiconductor", "cmos", "rf", "control systems",
        "electrical", "electronics", "microwave", "optical", "radar", "iot",
    ],
    "CSE": [
        "algorithms", "distributed systems", "operating systems", "compilers",
        "databases", "cryptography", "security", "networks", "graphics",
        "computer architecture", "software engineering", "theory",
        "programming languages", "program analysis", "quantum computing",
    ],
}

DEFAULT_USER_AGENT = "EurekaAcademicBot/1.0 (+mailto:contact@eureka-project.edu)"
REQUEST_TIMEOUT_SECONDS = 20
REQUEST_DELAY_SECONDS = 1.0
