"""Install a signed Poha build with its matching offline assets."""
import fcntl
import json
import os
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile

RELEASE = json.loads((Path(__file__).resolve().parents[1] / "native/poha-release.json").read_text())
LAYOUT = RELEASE["layout"]
ACTIVE = "Library/Application Support/" + RELEASE["active"]
STAGED = "Library/Application Support/" + RELEASE["incoming"]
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


def file_sizes(container):
    # List a common parent so a missing asset directory is distinct from a failed USB query.
    data = subprocess.check_output([
        "xcrun", "devicectl", "device", "info", "files", *container,
        "--subdirectory", "Library", "--recurse", "--quiet", "--json-output", "-",
    ])
    files = json.loads(data)["result"]["files"]
    if not isinstance(files, list):
        raise SystemExit("Unexpected device file inventory. Reconnect and retry.")
    sizes = {}
    for item in files:
        relative = item["relativePath"].removeprefix("./").lstrip("/")
        path = "Library/" + relative.removeprefix("Library/")
        if not path.startswith((ACTIVE + "/", STAGED + "/")) or item["resources"]["isDirectory"]:
            continue
        if item["resources"].get("isSymbolicLink"):
            continue
        size = item["metadata"]["size"]
        if type(size) is not int or size < 0 or path in sizes:
            raise SystemExit("Unexpected device file metadata. Reconnect and retry.")
        sizes[path] = size
    return sizes


def complete(sizes, folder):
    return all(sizes.get(folder + "/" + name) == size for name, size in RELEASE["sizes"].items())


def deploy(device, bundle, work, generator):
    # The incoming destination is the only path cleared by devicectl.
    if (RELEASE["incoming"] != RELEASE["active"] + ".incoming"
            or "/" in RELEASE["incoming"] or RELEASE["active"] in ("", ".", "..")):
        raise SystemExit("Invalid asset directories in native/poha-release.json")
    # Snapshot the product before checking its identity, including on skipped builds.
    app = work / "pwhh.app"
    run("ditto", PRODUCT, app)
    with (app / "Info.plist").open("rb") as stream:
        info = plistlib.load(stream)
    try:
        release = json.loads(info.get("PohaAssetRelease", "null"))
    except (TypeError, ValueError):
        release = None
    if (info.get("CFBundleIdentifier") != bundle or info.get("PohaAssetLayout") != LAYOUT
            or release != RELEASE):
        raise SystemExit("Cached app does not match the requested bundle or asset layout. Rebuild without POHA_SKIP_BUILD.")
    run("codesign", "--verify", "--strict", app)

    ctl = ("xcrun", "devicectl", "device")
    container = ("--device", device, "--domain-type", "appDataContainer", "--domain-identifier", bundle)
    install = (*ctl, "install", "app", "--device", device, app)
    upgrade = installed(device, bundle)
    if not upgrade:
        # First installation creates the container. There is no previous app to preserve.
        run(*install)

    def ready(sizes, folder):
        if not complete(sizes, folder) or sizes.get(folder + "/ready") != len(LAYOUT.encode()):
            return False
        target = work / "readback"
        target.unlink(missing_ok=True)
        run(*ctl, "copy", "from", *container, "--source", folder + "/ready",
            "--destination", target, "--quiet")
        return target.read_bytes() == LAYOUT.encode()

    def usable_copy():
        sizes = file_sizes(container)
        return ready(sizes, ACTIVE) or ready(sizes, STAGED)

    # A previous run may have finished copying but stopped before install or first launch.
    if not (upgrade and usable_copy()):
        # Only the disposable incoming directory may be replaced on a retry.
        copy = (*ctl, "copy", "to", *container)
        run(*copy, "--source", ".expo/poha", "--destination", STAGED, "--remove-existing-content", "true")
        run(*copy, "--source", generator, "--destination", STAGED + "/" + RELEASE["model"])
        if not complete(file_sizes(container), STAGED):
            raise SystemExit("Incomplete asset transfer. Reconnect and run npm run iphone again.")
        marker = work / "ready"
        marker.write_text(LAYOUT)
        run(*copy, "--source", marker, "--destination", STAGED + "/ready")
        # The running app may already have activated the incoming copy.
        if not usable_copy():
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
