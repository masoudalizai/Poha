"""Run the app's Swift recovery code on real directories, with tiny stand-in files."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

NATIVE = Path(__file__).resolve().parents[1] / "native"
RELEASE = json.loads((NATIVE / "poha-release.json").read_text())


@unittest.skipUnless(sys.platform == "darwin" and shutil.which("swiftc"), "requires the macOS Swift toolchain")
class OfflineAssets(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        build = Path(cls.enterClassContext(tempfile.TemporaryDirectory()))
        cls.program = build / "activate"
        main = build / "main.swift"
        main.write_text("""
import Foundation
do {
    let json = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
    let assets = try JSONDecoder().decode(OfflineAssets.self, from: json)
    let root = try assets.activate(in: URL(fileURLWithPath: CommandLine.arguments[2]))
    print(root.lastPathComponent)
} catch {
    print(error)
    exit(1)
}
""")
        subprocess.run(["swiftc", "-module-cache-path", str(Path(tempfile.gettempdir()) / "poha-swift-cache"),
                        NATIVE / "OfflineAssets.swift", main, "-o", cls.program], check=True)
        cls.release = build / "release.json"
        cls.release.write_text(json.dumps({**RELEASE, "sizes": dict.fromkeys(RELEASE["sizes"], 4)}))

    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.active = self.root / RELEASE["active"]
        self.incoming = self.root / RELEASE["incoming"]
        self.legacy = self.root / ".poha"
        self.legacy.mkdir()
        (self.legacy / "old").write_bytes(b"legacy")

    def populate(self, folder, content):
        for name in RELEASE["sizes"]:
            file = folder / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(content)
        (folder / "ready").write_text(RELEASE["layout"])

    def activate(self, success=True):
        result = subprocess.run([self.program, self.release, self.root], text=True, capture_output=True)
        self.assertEqual(result.returncode, 0 if success else 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.strip(), RELEASE["active"] if success else "incompleteTransfer")
        self.assertEqual((self.legacy / "old").read_bytes(), b"legacy")

    def test_first_activation_and_restart(self):
        self.populate(self.incoming, b"new!")
        self.activate()
        self.assertFalse(self.incoming.exists())
        self.activate()
        self.assertEqual((self.active / RELEASE["model"]).read_bytes(), b"new!")

    def test_missing_active_marker_swaps_only_after_a_complete_retry(self):
        self.populate(self.active, b"old!")
        (self.active / "ready").unlink()
        self.populate(self.incoming, b"new!")
        (self.incoming / "ready").unlink()
        self.activate(success=False)
        self.assertEqual((self.active / RELEASE["model"]).read_bytes(), b"old!")
        (self.incoming / "ready").write_text(RELEASE["layout"])
        self.activate()
        self.assertEqual((self.active / RELEASE["model"]).read_bytes(), b"new!")
        self.assertEqual((self.incoming / RELEASE["model"]).read_bytes(), b"old!")
        self.activate()
        self.assertEqual((self.active / RELEASE["model"]).read_bytes(), b"new!")

    def test_truncated_active_file_with_valid_marker_recovers(self):
        for name in [RELEASE["model"], "vectors.bin", "embedding/model.safetensors"]:
            with self.subTest(name=name):
                self.populate(self.active, b"old!")
                self.populate(self.incoming, b"new!")
                (self.active / name).write_bytes(b"x")
                self.activate()
                self.assertEqual((self.active / name).read_bytes(), b"new!")

    def test_working_active_copy_wins_even_with_valid_or_partial_incoming(self):
        self.populate(self.active, b"old!")
        self.populate(self.incoming, b"new!")
        self.activate()
        self.assertEqual((self.active / RELEASE["model"]).read_bytes(), b"old!")
        (self.incoming / "embedding/config.json").unlink()
        self.activate()
        self.assertEqual((self.active / RELEASE["model"]).read_bytes(), b"old!")

    def test_incomplete_or_wrong_release_never_published(self):
        self.activate(success=False)
        self.populate(self.incoming, b"new!")
        (self.incoming / "ready").write_text("different")
        self.activate(success=False)
        (self.incoming / "ready").write_text(RELEASE["layout"])
        (self.incoming / "embedding/config.json").unlink()
        self.activate(success=False)
        self.assertFalse(self.active.exists())
        self.assertEqual((self.incoming / RELEASE["model"]).read_bytes(), b"new!")
