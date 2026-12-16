"""Bundle indexed textbook sections for the offline lesson reader."""
from collections import defaultdict
import json
from pathlib import Path
import re

app = Path(__file__).resolve().parents[1]
library = app.parent / "my tech" / "vector-library"
output = app / "assets" / "lessons"
config = json.loads((library / "config.json").read_text(encoding="utf-8-sig"))
chunks = defaultdict(list)
with (library / "data" / "chunks.jsonl").open(encoding="utf-8") as stream:
    for line in stream:
        chunk = json.loads(line)
        chunks[chunk["book_id"]].append(chunk)

catalog = []
bodies = defaultdict(dict)
for book in config["books"]:
    book_id = book["book_id"]
    sections = []
    start = end = 0
    identity = None
    parts = []

    def add_section():
        chapter, title = identity
        lines = "".join(parts).strip().splitlines()
        if lines and re.match(r"^\s{0,3}#{1,6}\s+", lines[0]):
            lines = lines[1:]
        body = "\n".join(lines).strip()
        if body:
            lesson_id = f"{book_id}:{start}"
            sections.append({"id": lesson_id, "title": title or book["title"], "chapter": chapter})
            bodies[book["grade"]][lesson_id] = body

    for chunk in chunks[book_id]:
        a, b = chunk["start_char"], chunk["end_char"]
        heading = chunk["chapter"] or "", chunk["lesson"] or chunk["heading"] or ""
        if heading != identity:
            if identity is not None:
                add_section()
            identity = heading
            start = a
            end = a
            parts = []
        if b > end:
            if a > end:
                parts.append("\n\n")
            parts.append(chunk["text"][max(0, end - a):])
            end = b
    if identity is not None:
        add_section()
    if not sections:
        raise ValueError(f"No readable lessons for {book_id}")
    catalog.append({
        "id": book_id, "grade": book["grade"], "subject": book["subject"],
        "language": book["language"], "title": book["title"], "lessons": sections,
    })

output.mkdir(parents=True, exist_ok=True)
total = 0
for filename, data in [("catalog.json", catalog), *((f"grade-{n}.json", v) for n, v in bodies.items())]:
    encoded = (json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
    (output / filename).write_bytes(encoded)
    total += len(encoded)
(output / "size.json").write_text(json.dumps({"bytes": total}) + "\n", encoding="utf-8")
print(f"Bundled {len(catalog)} books and {sum(len(book['lessons']) for book in catalog)} sections.")
