"""Assemble the verified iPhone assets locally, outside the app bundle."""
import hashlib
import json
import os
import shutil
import subprocess
import zipfile
from pathlib import Path

dataset = Path(os.environ.get("POHA_DATASET", Path.home() / "Documents/ChatGPT/Dataset for fintuning"))
root = Path(".expo/poha")
root.mkdir(parents=True, exist_ok=True)
model = "gemma-4-E4B-pedagogy1K.Q4_K_M.gguf"
generator = dataset / "kaggle-output/gemma-4-e4b-merge-latest/gemma4-e4b-pedagogy1k-final-gguf/gguf" / model
revision = "57c266a740f537b4dc058e1b0cda161fd15afa75"


def verify(path, digest):
    with path.open("rb") as stream:
        actual = hashlib.file_digest(stream, "sha256").hexdigest()
    if actual != digest:
        raise ValueError(f"SHA-256 mismatch for {path}")
    print("Verified", path.name, flush=True)


with zipfile.ZipFile(dataset / "rag_kaggle_handoff.zip") as archive:
    manifest = json.loads(archive.read("rag_kaggle_handoff/provenance/embedding-model-files.json"))
    if manifest["revision"] != revision or manifest["model_id"] != "google/embeddinggemma-300m":
        raise ValueError("Unexpected embedding manifest")
    for item in manifest["files"]:
        name = item["path"]
        target = root / "embedding" / name
        if not target.resolve().is_relative_to((root / "embedding").resolve()):
            raise ValueError(name)
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.is_file() and target.stat().st_size == item["bytes"]:
            try:
                verify(target, item["sha256"])
                continue
            except ValueError:
                print("Replacing damaged", name)
        if name == "build-revision.json":
            stamp = {"revision": revision, "model_id": "google/embeddinggemma-300m"}
            target.write_text(json.dumps(stamp, indent=2) + "\n", newline="\r\n")
        else:
            token = os.getenv("HF_TOKEN") or (Path.home()/".cache/huggingface/token").read_text().strip()
            url = f"https://huggingface.co/google/embeddinggemma-300m/resolve/{revision}/{name}"
            subprocess.run(["curl", "-fsSL", "--retry", "4", "--header", "@-", "-o", str(target), url],
                           input=f"Authorization: Bearer {token}\n", text=True, check=True)
        verify(target, item["sha256"])
    for name, digest in {
        "metadata.sqlite": "153f6abc5c62c7c30791c6c40fc1322525a93d7ca75b774edcc49d04ed9658a7",
        "vectors.bin": "8bbf968b3247d1cf71e99c6aa451b5fbcd7e5ae9726b49876a3d5b7a5334c4a9",
    }.items():
        if (root/name).is_file():
            try:
                verify(root/name, digest)
                continue
            except ValueError:
                print("Replacing damaged", name)
        with archive.open("rag_kaggle_handoff/data/" + name) as source, (root/name).open("wb") as out:
            shutil.copyfileobj(source, out)
        verify(root/name, digest)
verify(generator, "ee085380c9a3877b376e09b9f8d605e7a286ed9bbf46226bf86f8e74f293369c")
(root.parent / "poha-generator-path").write_text(str(generator))
