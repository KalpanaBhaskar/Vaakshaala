# tag_injector.py
# Converts LLM JSON segments into Timbre v3.0 tagged text string.

TAG_MAP = {
    "insight":     "<excited>",
    "step":        "<slow>",
    "question":    "<pauses>",
    "whisper_tip": "<whispers>",
    "analogy":     "",   # neutral — conversational tone, no tag
}


def segments_match_explanation(segments: list[dict], explanation: str) -> bool:
    segment_text = " ".join(segment["text"].strip() for segment in segments)
    return " ".join(segment_text.split()) == " ".join(explanation.split())


def inject_tags(segments: list[dict]) -> str:
    """
    Map LLM JSON segments to Timbre v3.0 inline audio tags.

    Input:
      [{"type": "insight", "text": "Yahi trick hai!"},
       {"type": "step",    "text": "Pehle light absorb hoti hai."}]

    Output:
      "<excited>Yahi trick hai! <slow>Pehle light absorb hoti hai."
    """
    parts = []
    for seg in segments:
        tag = TAG_MAP.get(seg["type"], "")
        text = seg["text"].strip()
        parts.append(f"{tag}{text}" if tag else text)
    return " ".join(parts)
