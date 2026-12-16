"""Install a signed Poha build with its matching offline assets."""
import fcntl
import json
import os
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile

LAYOUT = "v9-staged"
ACTIVE = "Library/Application Support/.poha-v9"
STAGED = ACTIVE + ".incoming"
PRODUCT = Path.home() / "Library/Developer/Xcode/DerivedData/PohaUSB/Build/Products/Release-iphoneos/pwhh.app"


def run(*args):
    subprocess.run(args, check=True)


def installed(device, bundle):
    data = subprocess.check_output([
        "xcrun", "devicectl", "device", "info", "apps", "--device", device,
        "--include-default-apps", "--bundle-id", bundle, "--quiet", "--json-output", "-",
    ])
    apps = json.loads(data)["result"]["apps"]
    if not isinstance(apps, list) or any(app["bundleIdentifier"] != bundle for app in apps):
        raise SystemExit("Unexpected device inventory. No app installed.")
    return bool(apps)


def deploy(device, bundle, work, generator):
    # Snapshot the product before checking its identity, including on skipped builds.
    app = work / "pwhh.app"
    run("ditto", PRODUCT, app)
    with (app / "Info.plist").open("rb") as stream:
        info = plistlib.load(stream)
    if info.get("CFBundleIdentifier") != bundle or info.get("PohaAssetLayout") != LAYOUT:
        raise SystemExit("Cached app does not match the requested bundle or asset layout. Rebuild without POHA_SKIP_BUILD.")
    run("codesign", "--verify", "--strict", app)

    ctl = ("xcrun", "devicectl", "device")
    container = ("--device", device, "--domain-type", "appDataContainer", "--domain-identifier", bundle)
    install = (*ctl, "install", "app", "--device", device, app)
    upgrade = installed(device, bundle)
    if not upgrade:
        # First installation creates the container. There is no previous app to preserve.
        run(*install)

    def ready(folder):
        target = work / "readback"
        target.unlink(missing_ok=True)
        result = subprocess.run((*ctl, "copy", "from", *container, "--source", folder + "/ready",
                                 "--destination", target, "--quiet"), stderr=subprocess.PIPE)
        return result.returncode == 0 and target.read_bytes() == LAYOUT.encode()

    # A previous run may have finished copying but stopped before install or first launch.
    if not (upgrade and (ready(ACTIVE) or ready(STAGED))):
        # Only the disposable incoming directory may be replaced on a retry.
        copy = (*ctl, "copy", "to", *container)
        run(*copy, "--source", ".expo/poha", "--destination", STAGED, "--remove-existing-content", "true")
        run(*copy, "--source", generator, "--destination", STAGED + "/" + generator.name)
        marker = work / "ready"
        marker.write_text(LAYOUT)
        run(*copy, "--source", marker, "--destination", STAGED + "/ready")
        if not ready(STAGED):
            raise SystemExit("Asset transfer could not be confirmed. Reconnect and run npm run iphone again.")

    if upgrade:
        run(*install)
    run(*ctl, "process", "launch", "--device", device, bundle)


def main(device):
    # Source staging, asset preparation and DerivedData are shared between installs.
    cache = Path.home() / "Library/Caches/PohaUSB"
    cache.mkdir(parents=True, exist_ok=True)
    with (cache / "install.lock").open("a") as lock, tempfile.TemporaryDirectory() as work:
        fcntl.flock(lock, fcntl.LOCK_EX)
        run(sys.executable, "scripts/prepare-poha.py")
        if os.getenv("POHA_SKIP_BUILD") != "1":
            run("bash", "scripts/build-iphone.sh", device)
        generator = Path(Path(".expo/poha-generator-path").read_text())
        deploy(device, os.environ["POHA_BUNDLE_ID"], Path(work), generator)


if __name__ == "__main__":
    main(sys.argv[1])
