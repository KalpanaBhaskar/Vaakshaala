# session.py
# SessionManager dataclass — holds per-session state for the VaakShaala tutor.
# Fields: subject, grade, voice_embedding, detected_language, last_explanation,
#         turn_count, confusion_count.

import json
from dataclasses import dataclass, field
from pathlib import Path


@dataclass
class SessionManager:
    subject: str
    grade: int
    voice_embedding: dict | None = None
    detected_language: str = "hi-IN"
    last_explanation: str = ""
    turn_count: int = 0
    confusion_count: int = 0

    def get_keyterms(self) -> list[str]:
        """Load subject-specific vocabulary hints from data/keyterms.json."""
        keyterms_path = Path(__file__).resolve().parent / "data" / "keyterms.json"
        data = json.loads(keyterms_path.read_text(encoding="utf-8"))
        key = f"{self.subject.lower()}_{self.grade}"
        return data.get(key, [])

    def increment_turn(self) -> None:
        self.turn_count += 1

    def increment_confusion(self) -> None:
        self.confusion_count += 1
