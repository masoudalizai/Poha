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


class Deployment(unittest.TestCase):
    def setUp(self):
        temp = self.enterContext(tempfile.TemporaryDirectory())
        self.work = Path(temp)
        self.product = self.work / "build/pwhh.app"
        self.product.mkdir(parents=True)
        self.info = self.product / "Info.plist"
        self.bundle = "org.example.poha"
        self.info.write_bytes(plistlib.dumps({"CFBundleIdentifier": self.bundle, "PohaAssetLayout": "v9-staged"}))
        self.enterContext(patch.object(deploy, "PRODUCT", self.product))
        self.enterContext(patch.object(subprocess, "run", side_effect=self.command))
        self.apps = [{"bundleIdentifier": self.bundle}]
        self.enterContext(patch.object(subprocess, "check_output",
                                       side_effect=lambda _: json.dumps({"result": {"apps": self.apps}})))
        self.events = []
        self.failure = None
        self.active = False
        self.staged = False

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
            if source == deploy.ACTIVE + "/ready" and not self.active:
                return subprocess.CompletedProcess(args, 1)
            if source == deploy.STAGED + "/ready" and not self.staged:
                return subprocess.CompletedProcess(args, 1)
            value = "v9-staged" if self.failure != "confirm" else "incomplete"
            Path(args[args.index("--destination") + 1]).write_text(value)
            return subprocess.CompletedProcess(args, 0)
        if args[3:5] == ("copy", "to"):
            destination = args[args.index("--destination") + 1]
            self.assertTrue(destination.startswith(deploy.STAGED))
            if destination == deploy.STAGED + "/ready":
                self.staged = True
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
        deploy.deploy("phone", self.bundle, self.work, Path("model.gguf"))

    def test_wrong_bundle_or_old_layout_stops_before_device_changes(self):
        for info in [{"CFBundleIdentifier": "org.other.app", "PohaAssetLayout": "v9-staged"},
                     {"CFBundleIdentifier": self.bundle}]:
            self.info.write_bytes(plistlib.dumps(info))
            with self.assertRaises(SystemExit):
                self.install()
        self.assertEqual(self.events, [])

    def test_upgrade_stages_before_install_and_uses_snapshot(self):
        self.install()
        self.assertEqual(self.events, [deploy.STAGED, deploy.STAGED + "/model.gguf",
                                       deploy.STAGED + "/ready", "install", "launch"])

    def test_interrupted_upgrade_keeps_current_installation(self):
        self.failure = deploy.STAGED + "/model.gguf"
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
        self.active = True
        self.install()
        self.assertEqual(self.events, ["install", "launch"])

    def test_resume_after_copy_before_first_launch(self):
        self.staged = True
        self.install()
        self.assertEqual(self.events, ["install", "launch"])

    def test_inventory_failure_is_not_a_fresh_install(self):
        self.apps = None
        with self.assertRaises(SystemExit):
            self.install()
        self.assertFalse(self.events)
