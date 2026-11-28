#!/usr/bin/env python3
"""Narrator auditions: list candidate voices, and record one short passage per voice with word times.

    python3 audition.py list [--shared "<search words>"] [--gender female|male] [--age young|middle_aged|old]
                             [--accent british|american|...]          # writes the listing to stdout (no key)
    python3 audition.py say <voice_id> <short-name> [--model eleven_multilingual_v2|eleven_v3]
                            [--stability 0.6] [--similarity 0.75] [--style 0.0] [--speed 0.9] [--cue "calm, warm"]
                            [--out DIR]

WHY (round 12): Destin, after round 11: "i still think her voice just doesn't fit... maybe we need to
try completely different narrators whose tone/frequency or whatever better matches the underlying
music?" and "should experiment a bit with a different narrator". Each candidate reads the SAME short
passage, exactly the script's words, so their pitch, pace and pauses can be measured side by side
(measure_voice.py) and handed to the composer.

Privacy and spend: the key is read from ~/.config/youcoded-campaign/elevenlabs.key inside this script
only (never argv, env, stdout or a log). The service is sent the passage, the voice settings and,
for `list --shared`, generic search words: nothing about the project or the person. Every `say`
prints the number of characters it sent, so the total spend can be reported.
"""
import argparse, base64, json, os, sys, urllib.parse, urllib.request, urllib.error

# The storybook passage, word for word as the film's script has it (takes.md, Take 1; the recording
# in the film reads these words), from "However, recently..." through "...artificial intelligence."
# WHY fixed here, not typed per call: every voice must read identical words, or the pace and pause
# readings would not be comparable; and the script's words are not ours to change.
PASSAGE = ("However, recently... something truly wonderful happened. Blinded by their own hubris, "
           "these corporations created a new kind of technology: artificial intelligence.")
API = "https://api.elevenlabs.io"
OUT = os.path.expanduser("~/Documents/youcoded-campaign/round12/voices")


def key():
    return open(os.path.expanduser("~/.config/youcoded-campaign/elevenlabs.key")).read().strip()


def call(path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"xi-api-key": key(), "Content-Type": "application/json"})
    try:
        return json.load(urllib.request.urlopen(req, timeout=300))
    except urllib.error.HTTPError as e:
        # WHY only the status and the service's message: the request headers (the key) never reach output
        sys.exit(f"HTTP {e.code}: {e.read().decode()[:400]}")


def cmd_list(a):
    if a.shared is not None:
        q = {"page_size": 40, "search": a.shared, "category": "professional"}
        for k in ("gender", "age", "accent"):
            if getattr(a, k):
                q[k] = getattr(a, k)
        r = call("/v1/shared-voices?" + urllib.parse.urlencode(q))
        rows = [dict(voice_id=v.get("voice_id"), name=v.get("name"), gender=v.get("gender"), age=v.get("age"),
                     accent=v.get("accent"), use_case=v.get("use_case"), descriptive=v.get("descriptive"),
                     description=(v.get("description") or "")[:200], public_owner_id=v.get("public_owner_id"))
                for v in r.get("voices", [])]
    else:
        r = call("/v2/voices?page_size=100")
        rows = [dict(voice_id=v.get("voice_id"), name=v.get("name"), category=v.get("category"),
                     labels=v.get("labels"), description=(v.get("description") or "")[:200]) for v in r.get("voices", [])]
    print(json.dumps(rows, indent=1))


def words_from(al):
    chars, starts, ends = al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]
    words, cur, depth = [], None, 0
    for c, s, e in zip(chars, starts, ends):
        if c == "[":
            depth += 1
        if depth == 0 and not c.isspace() and c != "]":
            cur = cur or {"w": "", "start": s}
            cur["w"] += c
            cur["end"] = e
        elif cur and (c.isspace() or c == "["):
            words.append(cur)
            cur = None
        if c == "]":
            depth = max(0, depth - 1)
    if cur:
        words.append(cur)
    return words


def cmd_say(a):
    text = (f"[{a.cue}] " if a.cue else "") + PASSAGE
    settings = {"stability": a.stability, "similarity_boost": a.similarity, "style": a.style, "speed": a.speed}
    if a.model == "eleven_v3":
        # WHY: v3 accepts only stability (0, 0.5 or 1) and reads acting cues; it ignores the rest
        settings = {"stability": a.stability}
    body = {"text": text, "model_id": a.model, "voice_settings": settings}
    if a.public_owner_id:
        # A library voice has to be in the account before it can speak; adding it sends only its ids
        call(f"/v1/voices/add/{a.public_owner_id}/{a.voice_id}", {"new_name": a.name})
    r = call(f"/v1/text-to-speech/{a.voice_id}/with-timestamps?output_format=mp3_44100_128", body)
    os.makedirs(a.out, exist_ok=True)
    mp3 = os.path.join(a.out, f"{a.name}.mp3")
    open(mp3, "wb").write(base64.b64decode(r["audio_base64"]))
    al = r.get("alignment") or r.get("normalized_alignment")
    json.dump(words_from(al), open(os.path.join(a.out, f"{a.name}.words.json"), "w"), indent=0)
    json.dump(dict(voice_id=a.voice_id, model=a.model, settings=settings, text_sent=text, characters=len(text)),
              open(os.path.join(a.out, f"{a.name}.take.json"), "w"), indent=1)
    print(f"{mp3}  {round(al['character_end_times_seconds'][-1], 2)} s  characters sent: {len(text)}")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    l = sub.add_parser("list")
    l.add_argument("--shared")
    l.add_argument("--gender")
    l.add_argument("--age")
    l.add_argument("--accent")
    s = sub.add_parser("say")
    s.add_argument("voice_id")
    s.add_argument("name")
    s.add_argument("--model", default="eleven_multilingual_v2")
    s.add_argument("--stability", type=float, default=0.6)
    s.add_argument("--similarity", type=float, default=0.75)
    s.add_argument("--style", type=float, default=0.0)
    s.add_argument("--speed", type=float, default=0.9)
    s.add_argument("--cue")
    s.add_argument("--public-owner-id", dest="public_owner_id")
    s.add_argument("--out", default=OUT)
    a = ap.parse_args()
    cmd_list(a) if a.cmd == "list" else cmd_say(a)


if __name__ == "__main__":
    main()
