"""Simulate devicectl without changing a connected phone."""
import importlib.util
import json
from pathlib import Path
import plistlib
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("deploy", Path(__file__).parents[1] / "scripts/deploy-iphone.py")
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)
MODEL = deploy.RELEASE["model"]
SIZES = deploy.RELEASE["sizes"]
READY = len(deploy.LAYOUT.encode())


class Deployment(unittest.TestCase):
    def setUp(self):
        temp = self.enterContext(tempfile.TemporaryDirectory())
        self.work = Path(temp)
        self.product = self.work / "build/pwhh.app"
        self.product.mkdir(parents=True)
        self.info = self.product / "Info.plist"
        self.bundle = "org.example.poha"
        self.signed = {"CFBundleIdentifier": self.bundle, "PohaAssetLayout": deploy.LAYOUT,
                       "PohaAssetRelease": json.dumps(deploy.RELEASE)}
        self.info.write_bytes(plistlib.dumps(self.signed))
        self.enterContext(patch.object(deploy, "PRODUCT", self.product))
        self.enterContext(patch.object(subprocess, "run", side_effect=self.command))
        self.apps = [{"bundleIdentifier": self.bundle}]
        self.enterContext(patch.object(subprocess, "check_output", side_effect=self.inventory))
        self.events = []
        self.failure = None
        self.active = {}
        self.staged = {}
        self.reads = []
        self.activate_on_publish = False

    def inventory(self, args):
        if args[3:5] == ["info", "apps"]:
            return json.dumps({"result": {"apps": self.apps}})
        self.assertEqual(args[3:5], ["info", "files"])
        self.assertEqual(args[args.index("--subdirectory") + 1], "Library")
        if self.failure == "inventory":
            raise subprocess.CalledProcessError(1, args)
        files = [{"relativePath": "Application Support", "resources": {"isDirectory": True}}]
        for folder, sizes in [(deploy.ACTIVE, self.active), (deploy.STAGED, self.staged)]:
            for name, size in sizes.items():
                files.append({"relativePath": folder.removeprefix("Library/") + "/" + name,
                              "resources": {"isDirectory": False}, "metadata": {"size": size}})
        return json.dumps({"result": {"files": files}})

    def command(self, args, **kwargs):
        if args[0] == "ditto":
            shutil.copytree(args[1], args[2], dirs_exist_ok=True)
            return
        if args[0] == "codesign":
            self.assertEqual(args[-1], self.work / "pwhh.app")
            # Simulate a second build overwriting the shared DerivedData product.
            self.info.write_bytes(b"replaced")
            return
        if args[3:5] == ("copy", "from"):
            source = args[args.index("--source") + 1]
            self.reads.append(source)
            if self.failure == "read":
                raise subprocess.CalledProcessError(1, args)
            value = deploy.LAYOUT if self.failure != "confirm" else "incomplete"
            Path(args[args.index("--destination") + 1]).write_text(value)
            return subprocess.CompletedProcess(args, 0)
        if args[3:5] == ("copy", "to"):
            destination = args[args.index("--destination") + 1]
            if destination == deploy.STAGED:
                self.assertEqual(args[args.index("--remove-existing-content") + 1], "true")
                self.staged = {name: size for name, size in SIZES.items() if name != MODEL}
            elif destination == deploy.STAGED + "/" + MODEL:
                self.staged[MODEL] = 1 if self.failure == "short" else SIZES[MODEL]
            elif destination == deploy.STAGED + "/ready":
                self.assertEqual(Path(args[args.index("--source") + 1]).read_text(), deploy.LAYOUT)
                self.staged["ready"] = READY
                if self.activate_on_publish:
                    self.active, self.staged = self.staged, self.active
            else:
                raise AssertionError(destination)
            self.events.append(destination)
        elif args[3:5] == ("install", "app"):
            self.assertEqual(args[-1], self.work / "pwhh.app")
            self.assertEqual(plistlib.loads((args[-1] / "Info.plist").read_bytes())["CFBundleIdentifier"], self.bundle)
            self.events.append("install")
        elif args[3:5] == ("process", "launch"):
            self.events.append("launch")
        else:
            raise AssertionError(args)
        if self.failure == self.events[-1]:
            raise subprocess.CalledProcessError(1, args)

    def install(self):
        deploy.deploy("phone", self.bundle, self.work, Path(MODEL))

    def test_wrong_bundle_or_old_layout_stops_before_device_changes(self):
        for info in [{**self.signed, "CFBundleIdentifier": "org.other.app"},
                     {**self.signed, "PohaAssetLayout": "old"},
                     {"CFBundleIdentifier": self.bundle, "PohaAssetLayout": deploy.LAYOUT},
                     {**self.signed, "PohaAssetRelease": json.dumps({**deploy.RELEASE, "sizes": {}})}]:
            self.info.write_bytes(plistlib.dumps(info))
            with self.assertRaises(SystemExit):
                self.install()
        self.assertEqual(self.events, [])

    def test_upgrade_stages_before_install_and_uses_snapshot(self):
        self.install()
        self.assertEqual(self.events, [deploy.STAGED, deploy.STAGED + "/" + MODEL,
                                       deploy.STAGED + "/ready", "install", "launch"])

    def test_interrupted_upgrade_keeps_current_installation(self):
        self.failure = deploy.STAGED + "/" + MODEL
        with self.assertRaises(subprocess.CalledProcessError):
            self.install()
        self.assertEqual(self.events, [deploy.STAGED, self.failure])

    def test_unconfirmed_transfer_prevents_upgrade(self):
        self.failure = "confirm"
        with self.assertRaises(SystemExit):
            self.install()
        self.assertNotIn("install", self.events)

    def test_new_install_creates_container_first(self):
        self.apps.clear()
        self.install()
        self.assertEqual(self.events[0], "install")
        self.assertEqual(self.events[-1], "launch")

    def test_renewal_preserves_active_files(self):
        self.active = {**SIZES, "ready": READY}
        self.install()
        self.assertEqual(self.events, ["install", "launch"])

    def test_resume_after_copy_before_first_launch(self):
        self.staged = {**SIZES, "ready": READY}
        self.install()
        self.assertEqual(self.events, ["install", "launch"])

    def test_missing_active_marker_reuses_verified_incoming(self):
        self.active = dict(SIZES)
        self.staged = {**SIZES, "ready": READY}
        self.install()
        self.assertEqual(self.events, ["install", "launch"])
        self.assertEqual(self.reads, [deploy.STAGED + "/ready"])

    def test_activation_during_usb_confirmation_is_recognized(self):
        self.activate_on_publish = True
        self.install()
        self.assertEqual(self.reads, [deploy.ACTIVE + "/ready"])
        self.assertEqual(self.events[-2:], ["install", "launch"])

    def test_active_wins_when_both_copies_are_complete(self):
        self.active = self.staged = {**SIZES, "ready": READY}
        self.install()
        self.assertEqual(self.events, ["install", "launch"])
        self.assertEqual(self.reads, [deploy.ACTIVE + "/ready"])

    def test_matching_markers_cannot_hide_truncated_files(self):
        self.active = {**SIZES, "ready": READY, MODEL: 1}
        self.staged = {**SIZES, "ready": READY, "embedding/model.safetensors": 1}
        self.install()
        self.assertEqual(self.events[0], deploy.STAGED)
        self.assertEqual(self.events[-2:], ["install", "launch"])
        self.assertEqual(self.active[MODEL], 1)

    def test_short_transfer_never_publishes_ready_or_installs_upgrade(self):
        self.failure = "short"
        with self.assertRaisesRegex(SystemExit, "Incomplete asset"):
            self.install()
        self.assertNotIn("ready", self.staged)
        self.assertNotIn("install", self.events)

    def test_usb_inspection_failure_leaves_staged_data_untouched(self):
        self.staged = {**SIZES, "ready": READY}
        for self.failure in ["inventory", "read"]:
            self.info.write_bytes(plistlib.dumps(self.signed))
            with self.assertRaises(subprocess.CalledProcessError):
                self.install()
            self.assertFalse(self.events)

    def test_inventory_failure_is_not_a_fresh_install(self):
        self.apps = None
        with self.assertRaises(SystemExit):
            self.install()
        self.assertFalse(self.events)
