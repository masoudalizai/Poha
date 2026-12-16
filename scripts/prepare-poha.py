"""Download and verify Poha's offline assets before copying them to an iPhone."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import zipfile

MODEL = "gemma-4-E4B-pedagogy1K.Q4_K_M.gguf"
MODEL_DATASET = "mohammadmasoudalizai/poha-gemma-4-e4b-merge-v9/1"
INDEX_DATASET = "mohammadmasoudalizai/poha-textbook-index/1"
V9_HASH = "9e27be3cbb63b3db310e9c5342654d3f367ab885a8cce96b63c77f44bf93013c"
INDEX_HASHES = {
    "metadata.sqlite": "153f6abc5c62c7c30791c6c40fc1322525a93d7ca75b774edcc49d04ed9658a7",
    "vectors.bin": "8bbf968b3247d1cf71e99c6aa451b5fbcd7e5ae9726b49876a3d5b7a5334c4a9",
}
MANIFEST = "embedding-model-files.json"
MANIFEST_HASH = "1f3754e97468ccaa8bd8bb53766f5a5bf8aac0014fa90712e532843c5ab6202d"
REVISION = "57c266a740f537b4dc058e1b0cda161fd15afa75"
ROOT = Path(".expo/poha")
CACHE = Path(".expo/kaggle")


def matches(path, digest):
    if not path.is_file():
        return False
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest() == digest


def verify(path, digest):
    if not matches(path, digest):
        raise SystemExit(f"Missing file or SHA-256 mismatch: {path}. Check the release version and download again.")
    print("Verified", path.name, flush=True)


def download(ref, folder, required):
    if all((folder / name).is_file() for name in required):
        return
    if not shutil.which("kaggle"):
        raise SystemExit("Install the Kaggle CLI and run 'kaggle auth login' first. See README.md.")
    folder.mkdir(parents=True, exist_ok=True)
    subprocess.run(["kaggle", "datasets", "download", "-d", ref, "--unzip", "-p", str(folder)], check=True)


def prepare_index(dataset):
    # An optional local folder can supply the original handoff ZIP alongside the v9 model.
    if dataset:
        with zipfile.ZipFile(dataset / "rag_kaggle_handoff.zip") as archive:
            raw = archive.read("rag_kaggle_handoff/provenance/" + MANIFEST)
            for name, digest in INDEX_HASHES.items():
                if not matches(ROOT / name, digest):
                    with archive.open("rag_kaggle_handoff/data/" + name) as src, (ROOT / name).open("wb") as dst:
                        shutil.copyfileobj(src, dst)
    else:
        folder = CACHE / "index"
        download(INDEX_DATASET, folder, [MANIFEST, *INDEX_HASHES])
        raw = (folder / MANIFEST).read_bytes()
        for name, digest in INDEX_HASHES.items():
            if not matches(ROOT / name, digest):
                verify(folder / name, digest)
                shutil.copyfile(folder / name, ROOT / name)
    for name, digest in INDEX_HASHES.items():
        verify(ROOT / name, digest)
    # Authenticate the file list before using any of its paths, URLs or hashes.
    if hashlib.sha256(raw).hexdigest() != MANIFEST_HASH:
        raise SystemExit("EmbeddingGemma manifest SHA-256 mismatch")
    manifest = json.loads(raw)
    if manifest["revision"] != REVISION or manifest["model_id"] != "google/embeddinggemma-300m":
        raise SystemExit("Unexpected embedding manifest")
    return manifest


def prepare_embedding(manifest):
    folder = ROOT / "embedding"
    for item in manifest["files"]:
        name = item["path"]
        target = folder / name
        if not target.resolve().is_relative_to(folder.resolve()):
            raise SystemExit(f"Invalid embedding path: {name}")
        if matches(target, item["sha256"]):
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        pending = target.with_name(target.name + ".partial")
        if name == "build-revision.json":
            stamp = {"revision": REVISION, "model_id": manifest["model_id"]}
            pending.write_text(json.dumps(stamp, indent=2) + "\n", newline="\r\n")
        else:
            token_path = Path(os.getenv("HF_TOKEN_PATH") or
                              Path(os.getenv("HF_HOME") or Path.home() / ".cache/huggingface") / "token")
            token = os.getenv("HF_TOKEN") or (token_path.read_text().strip() if token_path.is_file() else "")
            if not token:
                raise SystemExit("Accept access at https://huggingface.co/google/embeddinggemma-300m "
                                 "and run 'hf auth login' or set HF_TOKEN.")
            url = f"https://huggingface.co/google/embeddinggemma-300m/resolve/{REVISION}/{name}"
            subprocess.run(["curl", "-fsSL", "--retry", "4", "--header", "@-", "-o", str(pending), url],
                           input=f"Authorization: Bearer {token}\n", text=True, check=True)
        verify(pending, item["sha256"])
        pending.replace(target)
    print("Verified EmbeddingGemma", REVISION, flush=True)


def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    dataset = Path(os.environ["POHA_DATASET"]).expanduser() if os.getenv("POHA_DATASET") else None
    prepare_embedding(prepare_index(dataset))
    if dataset:
        generator = dataset / MODEL
    else:
        folder = CACHE / "v9"
        download(MODEL_DATASET, folder, [MODEL])
        generator = folder / MODEL
    verify(generator, V9_HASH)
    (ROOT.parent / "poha-generator-path").write_text(str(generator.resolve()))


if __name__ == "__main__":
    main()
