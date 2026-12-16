# Poha (پوهه)

The illustrated student app is at `/`. It has English, Dari, and Pashto
onboarding for Grades 7–12. Home and Books use the 67 bundled textbooks.
The standalone iPhone app runs lessons, progress, retrieval and generation locally.
Web and Android previews use the host tutor for chat.

Choose **Settings → Open classic layout**, or open `/classic`, to use the
previous interface. The illustrated app copies existing chats and preferences
on first launch and keeps a separate local record after that. The classic
interface keeps its own saved state.

Run `python scripts/bundle-lessons.py` from this folder to refresh the bundled
lesson content after updating the active vector library.

Poha uses EmbeddingGemma 300M to search the existing 67-book
textbook vector database. It gives the retrieved passages to the answer model,
which writes the answer in the selected language.
The chat shows the passages supplied to the model with their book, section,
and line range in the source text. New chats in the illustrated app search all
grades by default. Tap the grade button to limit a search to your grade, or
use the subject menu to limit it to one subject. Chats opened from a lesson
start with that lesson's grade and subject. The Stop button cancels the current answer.
The existing practice quiz is available from Settings and in the classic layout.

## Install Poha on an iPhone over USB

Use this Mac with Xcode, Homebrew CocoaPods and Ruby, Node, Python 3.11+ and
a Personal Team selected in Xcode. The installer stages source and locked dependencies in
`~/Library/Caches/PohaUSB/project` outside iCloud Drive. Connect a trusted, unlocked iPhone with Developer Mode on. The
native embedding libraries require iOS 17 or newer. Allow at least 7 GB
for the installed files plus free space for iOS to install the app.

    npm run iphone

With multiple phones connected, use `npm run iphone -- DEVICE_UDID`.
Set `POHA_TEAM` to the signing team ID if Xcode has multiple accounts.
The installer uses Expo SDK 58, generates the iOS project, attaches the
Swift packages and native bridge, then signs and installs a Release build.
Allow network access during setup for build dependencies, Apple signing and
first-launch verification. For seven-day Personal Team renewal, reconnect
and run the same command before expiration. Keep the installed app in place
to retain progress and reuse unchanged assets.

The default source folder is `~/Documents/ChatGPT/Dataset for fintuning`.
Set `POHA_DATASET` to override it. The script needs `rag_kaggle_handoff.zip`
and the benchmark GGUF under `kaggle-output/gemma-4-e4b-merge-latest`.
The first run uses the Mac's Hugging Face login or HF_TOKEN to fetch the
pinned google/embeddinggemma-300m snapshot after license acceptance.
The script verifies SHA-256 digests before copying the models and index to
`Library/Application Support/.poha` inside the private app container.
The app excludes that directory from backups when checking the assets.
Reinstalling after deleting the app requires transferring all assets again.

After setup, quit Poha, disconnect USB, enable Airplane Mode and disable Wi-Fi.
Launch Poha and use Settings → Check tutor. Verify 67 books, then try a
Grade 7 physics question in Dari and a Grade 11 Pashto question. Check the
source excerpts, ask a follow-up, stop a new answer and reopen a saved chat.

## Start on Windows

From this app directory, run the local tutor service in one terminal:

    npm run tutor

In another terminal, open the Expo web app:

    npm run web -- --localhost

Choose a grade and language in the app, then open Poha. Use
**Settings → Check connection** to verify the link to the tutor service.
The first question loads both models. Later questions reuse them while
the service stays open. Both models and the database run on the Windows
computer without an internet service.

The launcher uses the adjacent \`my tech/tutor-rag\` service and the existing
\`my tech/vector-pilot\` Python environment. If those folders are moved, set
\`AFGHAN_TUTOR_RAG_HOME\` and \`AFGHAN_TUTOR_PYTHON\` to their new absolute paths,
and update the model and database paths in the service's \`rag_config.json\`.

## Preview on an iPhone with Safari

Connect the phone and PC to the same trusted Wi-Fi network. Run `ipconfig`
and replace `192.168.100.5` below with the IPv4 address under the Wi-Fi adapter.
From this app folder, start the tutor in the first PowerShell window:

```powershell
npm run tutor -- --lan --app-origin http://192.168.100.5:8081
```

In a second PowerShell window, paste the value after `EXPO_PUBLIC_TUTOR_KEY=`
from the first window:

```powershell
$env:EXPO_PUBLIC_TUTOR_URL = "http://192.168.100.5:8879"
$env:EXPO_PUBLIC_TUTOR_KEY = "PASTE_KEY_HERE"
npx expo start --lan --port 8081
```

Open `http://192.168.100.5:8081` in Safari and select **Settings → Check
connection**. Keep both windows open. The tutor issues a fresh key on restart,
so restart the preview with that key too. If the ports are in use, choose
another tutor port with `--port` and update the tutor URL, or choose another
preview port and update the Safari URL and allowed origin together.

Use a compatible native development build to test the iOS app and native
Liquid Glass. Safari runs the web preview.

The phone runs the interface. The Windows service performs both model stages
and must be reachable whenever the chat is used. The local-network mode uses
HTTP and is intended for development on a trusted network.

## Checks

    npm run test:physics
    npx tsc --noEmit
