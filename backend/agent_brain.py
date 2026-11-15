# agent_brain.py
# Confusion Detector + Prompt Builder.
# Decides whether to take the Full Explain path or the Simplify path.

CONFUSION_PHRASES = [
    # Hindi / Hinglish
    "samajh nahi",
    "phir se",
    "dobara",
    "ek baar aur",
    "samajh nahi aaya",
    "thoda simple batao",
    # English
    "i don't understand",
    "didn't get",
    "explain again",
    "can you repeat",
    # Regional (representative samples)
    "புரியலை",          # Tamil
    "అర్థం కాలేదు",      # Telugu
    "समजले नाही",         # Marathi
    "বুঝলাম না",          # Bengali
    "ನಾನು ಅರ್ಥಮಾಡుకೊಂಡಿಲ್ಲ",  # Kannada
]

# Max confusions per topic before shifting to pure analogy mode.
MAX_CONFUSIONS = 2


def is_confused(transcript: str) -> bool:
    """Return True if the transcript signals the student didn't understand."""
    t = transcript.lower().strip()
    return any(phrase in t for phrase in CONFUSION_PHRASES)


def build_prompt(transcript: str, session) -> dict:
    """
    Build the LLM system + user prompt for a turn.

    Returns {"system": str, "user": str, "mode": "explain"|"simplify"}.

    Routing logic:
      - confused AND we already gave an explanation  -> simplify
      - otherwise                                      -> explain
    """
    confused = is_confused(transcript)

    # After MAX_CONFUSIONS confusions on the same topic, force analogy-only mode.
    force_analogy = session.confusion_count >= MAX_CONFUSIONS and session.last_explanation

    mode = "simplify" if (confused or force_analogy) and session.last_explanation else "explain"

    base_system = f"""You are a warm, encouraging tutor for Indian school students.
Subject: {session.subject}. Grade: {session.grade}.
Respond ONLY in {session.detected_language or 'the same language the student used'}.
Keep the explanation under 180 words.
Use simple words, short sentences, and real-life Indian-context analogies.
For factual curriculum content, prioritize the selected grade's NCERT textbooks and
authoritative Indian education resources such as NCERT, DIKSHA, NIOS, and official
Indian government education sites. Do not invent quotations, page numbers, links, or
claims that you checked a source during this response. If a detail is uncertain, say so.

Write one coherent spoken explanation in complete, connected sentences. Do not use
headings, bullets, markdown, or a preamble.

Return JSON with this exact shape:
{{
  "explanation": "...",
  "segments": [
    {{"type": "analogy", "text": "..."}}
  ]
}}
Use one of these segment types: insight, step, analogy, question, whisper_tip.
Keep segment text in spoken order; joining all segment text with spaces must reproduce
the explanation without adding, omitting, or repeating information.
Only return the JSON object."""

    if mode == "simplify":
        system = base_system.replace("under 180 words", "under 120 words")
        system += "\n\nThe student did not understand the previous explanation. Simplify it " \
                  "further, using a short real-life analogy, shorter sentences, and easier words."
        user = (f"The student said: '{transcript}'\n"
                f"Previous explanation was: '{session.last_explanation}'\n"
                "Simplify it with a real-life analogy.")
    else:
        system = base_system
        user = f"The student asked: '{transcript}'"

    return {"system": system, "user": user, "mode": mode}
