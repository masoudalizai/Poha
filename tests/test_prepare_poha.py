"""Exercise both installer layouts without credentials, a phone or model downloads."""
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

spec = importlib.util.spec_from_file_location("poha", Path(__file__).parents[1] / "scripts/prepare-poha.py")
poha = importlib.util.module_from_spec(spec)
spec.loader.exec_module(poha)


def sha(data):
    return hashlib.sha256(data).hexdigest()


class AssetPreparation(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)
        self.index = {"metadata.sqlite": b"passages", "vectors.bin": b"vectors"}
        self.manifest = json.dumps({
            "revision": poha.REVISION, "model_id": "google/embeddinggemma-300m",
            "files": [{"path": "tokenizer.json", "sha256": sha(b"tokenizer")}],
        }).encode()
        self.enterContext(patch.multiple(
            poha, ROOT=self.base / "phone", CACHE=self.base / "cache",
            MANIFEST_HASH=sha(self.manifest), INDEX_HASHES={k: sha(v) for k, v in self.index.items()},
            MODEL_HASH=sha(b"version 9"),
            RELEASE={"sizes": {poha.MODEL: 9, "metadata.sqlite": 8, "vectors.bin": 7,
                               "embedding/tokenizer.json": 9}}))
        self.enterContext(patch.dict("os.environ", {"POHA_DATASET": "", "HF_TOKEN": "test-token"}))
        self.enterContext(patch.object(poha.shutil, "which", return_value="kaggle"))
        self.run_cli = self.enterContext(patch.object(poha.subprocess, "run", side_effect=self.command))

    def command(self, args, **kwargs):
        self.assertTrue(kwargs["check"])
        if args[0] == "curl":
            self.assertNotIn("test-token", str(args))
            self.assertIn(poha.REVISION, args[-1])
            Path(args[args.index("-o") + 1]).write_bytes(b"tokenizer")
            return
        self.assertEqual(args[:4], ["kaggle", "datasets", "download", "-d"])
        folder = Path(args[-1])
        if args[4] == "mohammadmasoudalizai/poha-textbook-index/1":
            for name, data in self.index.items():
                (folder / name).write_bytes(data)
            (folder / poha.MANIFEST).write_bytes(self.manifest)
        else:
            self.assertEqual(args[4], "mohammadmasoudalizai/poha-gemma-4-e4b-merge-v9/1")
            (folder / poha.MODEL).write_bytes(b"version 9")

    def test_public_release_and_offline_reuse(self):
        poha.main()
        generator = Path((self.base / "poha-generator-path").read_text())
        self.assertEqual(generator.read_bytes(), b"version 9")
        self.run_cli.reset_mock()
        poha.main()
        self.run_cli.assert_not_called()
        generator.write_bytes(b"benchmark")
        with self.assertRaisesRegex(SystemExit, "SHA-256 mismatch"):
            poha.main()

    def test_release_mismatch_stops_before_publishing_path(self):
        poha.RELEASE["sizes"]["embedding/tokenizer.json"] = 8
        with self.assertRaisesRegex(SystemExit, "asset sizes"):
            poha.main()
        self.assertFalse((self.base / "poha-generator-path").exists())

    def test_modified_manifest_rejected_before_embedding_download(self):
        self.manifest += b" "
        with self.assertRaisesRegex(SystemExit, "manifest SHA-256"):
            poha.main()
        self.assertEqual(self.run_cli.call_count, 1)

    def test_wrong_database_rejected_before_staging(self):
        self.index["vectors.bin"] = b"wrong vectors"
        with self.assertRaisesRegex(SystemExit, "SHA-256 mismatch"):
            poha.main()
        self.assertFalse((poha.ROOT / "vectors.bin").exists())

    def test_local_handoff_requires_same_v9_hash(self):
        with zipfile.ZipFile(self.base / "rag_kaggle_handoff.zip", "w") as archive:
            archive.writestr("rag_kaggle_handoff/provenance/" + poha.MANIFEST, self.manifest)
            for name, data in self.index.items():
                archive.writestr("rag_kaggle_handoff/data/" + name, data)
        model = self.base / poha.MODEL
        model.write_bytes(b"benchmark")
        with patch.dict("os.environ", {"POHA_DATASET": str(self.base)}):
            with self.assertRaisesRegex(SystemExit, "SHA-256 mismatch"):
                poha.main()
            model.write_bytes(b"version 9")
            poha.main()
        self.assertEqual(Path((self.base / "poha-generator-path").read_text()), model.resolve())
        self.assertEqual(self.run_cli.call_count, 1)


if __name__ == "__main__":
    unittest.main()
