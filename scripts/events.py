"""Offline synthetic bulletin replay. No transport or live API."""
import json
import sqlite3
import tempfile
from datetime import datetime, timezone
from email.utils import format_datetime, parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree

OUT = Path("docs/lab/events.json")


def fixtures():
    for i, (key, topic, priority) in enumerate([
        ("N1", "Library", "Info"), ("N2", "Transit", "High"),
        ("N2", "Transit", "High"), ("", "Library", "High"),
        ("N3", "Transit", "High"), ("N4", "Library", "High"),
        ("N5", "Library", "Info"), ("N6", "Transit", "High"),
        ("N7", "Library", "High"), ("N8", "Transit", "Info"),
        ("N8", "Transit", "Info"), ("N9", "Transit", "High"),
    ]):
        t = datetime(2025, 12, 12, 9, i, tzinfo=timezone.utc)
        if i % 2:
            yield "RSS", f"<item><guid>{key.lower()}</guid><category>{topic}</category><priority>{priority}</priority><pubDate>{format_datetime(t)}</pubDate></item>"
        else:
            yield "API", json.dumps(dict(id=key, desk=topic, level=priority, time=t.isoformat()))


def normalize(source, raw):
    if source == "RSS":
        item = ElementTree.fromstring(raw)
        key, desk, level, time = [item.findtext(tag) for tag in ("guid","category","priority","pubDate")]
        at = parsedate_to_datetime(time)
    else:
        obj = json.loads(raw)
        key, desk, level = obj["id"], obj["desk"], obj["level"]
        at = datetime.fromisoformat(obj["time"])
    return key.strip().upper(), desk, level, at.astimezone(timezone.utc)


def replay(path, cooldown):
    trace = []
    db = sqlite3.connect(path)
    try:
        with db:
            db.execute("""CREATE TABLE IF NOT EXISTS history(
              id TEXT PRIMARY KEY, desk TEXT, level TEXT, at INTEGER, decision TEXT)""")
            for source, raw in fixtures():
                key, desk, level, at = normalize(source, raw)
                now = int(at.timestamp())
                if not key:
                    decision = "Missing ID"
                elif db.execute("SELECT 1 FROM history WHERE id=?", (key,)).fetchone():
                    decision = "Duplicate"
                else:
                    last = db.execute("SELECT max(at) FROM history WHERE decision='Preview' AND desk=?", (desk,)).fetchone()[0]
                    if level != "High":
                        decision = "Info only"
                    elif last is not None and now-last < cooldown*60:
                        decision = "Cooldown"
                    else:
                        decision = "Preview"
                    db.execute("INSERT INTO history VALUES(?,?,?,?,?)",(key,desk,level,now,decision))
                trace.append([at.strftime("%H:%M"), source, key, desk, level, decision, raw])
            total = db.execute("SELECT count(*) FROM history").fetchone()[0]
        return dict(trace=trace, stored=total)
    finally:
        db.close()


def build():
    with tempfile.TemporaryDirectory() as folder:
        result = {}
        for minutes in [0,4,10]:
            path = Path(folder)/f"{minutes}.db"
            result[str(minutes)] = [replay(path, minutes), replay(path, minutes)]
        return json.dumps(result,indent=2)+"\n"


if __name__ == "__main__":
    OUT.write_text(build())
