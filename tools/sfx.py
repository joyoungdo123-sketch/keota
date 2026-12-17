# 커타 효과음·환경음을 ElevenLabs 효과음 생성으로 만든다. 이미 있는 파일은 건너뛴다.
# 사용: python tools/sfx.py            (전부)
#       python tools/sfx.py rain cafe   (이름 골라서)
import json, sys, urllib.request
from pathlib import Path

KEYS = json.load(open(r"C:\Users\user\Documents\colki-secrets\elevenlabs.json", encoding="utf-8"))["accounts"]
KEY = KEYS["apple_새계정"]
OUT = Path(__file__).resolve().parent.parent / "public" / "sfx"

# 이름: (설명, 길이초, 반복여부)
LIST = {
    "rain":   ("steady rain tapping on a large cafe window glass at night, heard from inside, soft distant city traffic hiss, calm and cozy, no thunder", 22, True),
    "cafe":   ("quiet cozy cafe room tone: very soft distant murmur of a few people talking (no clear words), occasional gentle cup and spoon clinks, low hum of fridge, relaxing", 22, True),
    "snow":   ("quiet snowy night outside a traditional wooden house, very soft wind, faint crackle of a wood stove inside, calm silence", 22, True),
    "sea":    ("gentle ocean waves rolling on a sandy beach at sunset heard through an open cafe window, light breeze, distant seagull once", 22, True),
    "grind":  ("cafe espresso machine: short coffee grinder whirr, tamping, then espresso pouring and machine hiss, realistic close-up", 7, False),
    "steam":  ("barista steaming milk with espresso machine steam wand, rising hiss and gentle gurgle, then stops", 5, False),
    "ice":    ("ice cubes dropped into a tall glass and coffee poured over them, crackling ice, realistic", 3, False),
    "pager":  ("a plastic cafe order pager buzzing and vibrating loudly on a wooden table, rattling, with short beeps", 3, False),
    "sip_ice":("one person sipping iced coffee through a plastic straw, ice cubes clink in the glass, close-up, short", 2, False),
    "sip_hot":("one quiet sip of hot coffee from a ceramic mug, soft slurp and a relaxed exhale, close-up, short", 2, False),
    "set":    ("a ceramic coffee mug gently set down on a wooden table, single soft knock", 1, False),
    "chime":  ("small brass bell above a cafe door jingling softly as the door opens", 2, False),
    "pay":    ("contactless card payment terminal: single short confirmation beep", 1, False),
    "coin":   ("a few coins dropping into a tip jar, bright and pleasant, short", 1, False),
}


def gen(name, text, sec, loop):
    body = {"text": text, "duration_seconds": sec, "prompt_influence": 0.45, "model_id": "eleven_text_to_sound_v2"}
    if loop:
        body["loop"] = True
    req = urllib.request.Request("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128",
                                 data=json.dumps(body).encode(), method="POST",
                                 headers={"xi-api-key": KEY, "content-type": "application/json"})
    data = urllib.request.urlopen(req, timeout=120).read()
    (OUT / f"{name}.mp3").write_bytes(data)
    print(name, len(data) // 1024, "KB")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    want = sys.argv[1:] or list(LIST)
    for n in want:
        if (OUT / f"{n}.mp3").exists():
            print(n, "있음"); continue
        try:
            gen(n, *LIST[n])
        except Exception as e:
            print(n, "실패", e)
