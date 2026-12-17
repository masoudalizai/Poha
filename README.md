# Poha (پوهه)

Poha is an offline iPhone tutor for students in grades 7–12. Read 67 Afghan
textbooks, ask questions in Dari, Pashto or English, and check the passages
used to answer. Poha also saves reading progress and chat history and offers
physics practice quizzes.

After setup, the iPhone searches the textbooks and generates answers locally.
You can disconnect the Mac, turn off Wi-Fi and use the app without Expo Go,
a running development server or a cloud API.

[Download the model](https://www.kaggle.com/datasets/mohammadmasoudalizai/poha-gemma-4-e4b-merge-v9) ·
[Download the textbook index](https://www.kaggle.com/datasets/mohammadmasoudalizai/poha-textbook-index) ·
[Get EmbeddingGemma access](https://huggingface.co/google/embeddinggemma-300m)

## Install on iPhone

### 1. Prepare the Mac and phone

- Use a Mac with full Xcode installed. Open Xcode once to finish setup and
  sign in to your Apple Account under Settings → Accounts. Select your team
  and create an Apple Development certificate in Manage Certificates if needed.
- Install Homebrew, Node.js 24.3+ on the 24.x line, npm, Python 3.11 or newer,
  Ruby and CocoaPods. The scripts use Homebrew's Ruby and CocoaPods.
- Use an iPhone with iOS 17 or later. Allow at least 7 GB of free phone storage
  plus space for installation. The Mac needs room for both the compressed
  and extracted model, Xcode builds and dependencies.
- Connect the unlocked iPhone by USB, trust the Mac, pair it in Xcode and
  enable **Settings → Privacy & Security → Developer Mode** on the phone.
  Follow the restart prompt if shown.

```bash
brew install node@24 python@3.14 ruby cocoapods
export PATH="$(brew --prefix node@24)/bin:$PATH"
git clone https://github.com/masoudalizai/Poha.git
cd Poha
python3.14 -m venv .expo/tools
source .expo/tools/bin/activate
python -m pip install "kaggle==2.2.5" six huggingface_hub
```

### 2. Download and verify the model and database

Sign in to Kaggle. On Hugging Face, open
[google/embeddinggemma-300m](https://huggingface.co/google/embeddinggemma-300m),
accept Google's terms and use a read token from the same account. Keep your
credentials out of Git. The installer also accepts `HF_TOKEN`.

```bash
kaggle auth login
hf auth login
npm run assets
```

The command runs the Kaggle CLI, fetches the pinned EmbeddingGemma files
from Hugging Face, then checks SHA-256 hashes on the Mac. Run it before
connecting the iPhone if you want to finish the large downloads first.
The USB installer repeats verification and reuses cached files.

| Asset | What Poha uses |
| --- | --- |
| [Gemma 4 E4B Merge V9](https://www.kaggle.com/datasets/mohammadmasoudalizai/poha-gemma-4-e4b-merge-v9/versions/1) | Standalone text-only Pedagogy-1K Q4_K_M GGUF, 5,331,575,232 bytes. No separate adapter required. |
| [Poha Textbook Index](https://www.kaggle.com/datasets/mohammadmasoudalizai/poha-textbook-index/versions/1) | The iPhone files from the TestingData RAG handoff. `metadata.sqlite` stores 19,404 passages. `vectors.bin` contains their matching 256-dimensional embeddings. |
| [EmbeddingGemma 300M](https://huggingface.co/google/embeddinggemma-300m/tree/57c266a740f537b4dc058e1b0cda161fd15afa75) | The Kaggle index includes the revision and file hashes in `embedding-model-files.json`. The weights come from Hugging Face at this exact revision. |

**Version numbering** — the model comes from version **9** of the merge
notebook. The dedicated Kaggle dataset starts at release **1**, which is
why the CLI paths end in `/1`. Merge version 10 is excluded.

<details>
<summary>Run the Kaggle commands manually or inspect the checksums</summary>

From the repository root, these commands populate the same cache as the installer.

```bash
kaggle datasets download -d mohammadmasoudalizai/poha-textbook-index/1 --unzip -p .expo/kaggle/index
kaggle datasets download -d mohammadmasoudalizai/poha-gemma-4-e4b-merge-v9/1 --unzip -p .expo/kaggle/v9
npm run assets
```

The expected SHA-256 of `gemma-4-E4B-pedagogy1K.Q4_K_M.gguf` is
`9e27be3cbb63b3db310e9c5342654d3f367ab885a8cce96b63c77f44bf93013c`.
[The release description](native/poha-release.json) pins the model, index
and embedding manifest hashes. A checksum failure stops installation.
Move the affected cache file aside, download the matching dataset again
and rerun the checks. Keep the database and vectors from the same release.

For a local install, set `POHA_DATASET` to a folder containing the original
`rag_kaggle_handoff.zip` and the **version 9** GGUF directly inside it.
The same hashes are required in both modes. Run `unset POHA_DATASET` to use
the public Kaggle downloads. Earlier iPhone 17 measurements used a different
model hash and do not establish version 9 performance.

</details>

### 3. Sign and install over USB

Use a unique bundle identifier for your Apple team. Replace the example
below and keep the same value for future installs on that phone. Existing
Poha installations should keep their original identifier to retain history.

```bash
export POHA_BUNDLE_ID="com.yourname.poha"
npm run iphone
```

The script selects the first Apple Development signing identity. If you have
several teams, set `export POHA_TEAM="YOURTEAMID"` before running it. With
multiple devices connected, copy the iPhone's Identifier from Xcode →
Devices and Simulators and run `npm run iphone -- DEVICE_UDID`.

The installer builds an Expo SDK 58 Release app in a shared Mac cache.
It checks the signed app's bundle identifier and asset layout before changing
the phone. If the cached build fails these checks, unset `POHA_SKIP_BUILD`
and rerun `npm run iphone`. Leave the phone unlocked until Poha launches.
Trust the developer profile on the phone if prompted.

On a first install, Poha needs an app container before files can transfer.
On upgrades, the installer checks the existing files before installing the
new app. Both the installer and the iPhone check the release marker and
the exact size of every required file. The Mac also verifies SHA-256 hashes
before transfer.

Poha keeps a complete `Library/Application Support/.poha-v9` folder in use.
If that folder is missing or incomplete, Poha activates a complete
`.poha-v9.incoming` folder at startup or on **Settings → Check tutor**.
When both copies are incomplete, reconnect and rerun `npm run iphone` with
the same bundle identifier. Only the incoming folder is restaged. Do not
delete the app.

Allow about 7 GB of extra space for a replacement. When replacing a damaged
folder, Poha swaps the two folders in one operation. The displaced files
remain in the incoming folder until the next transfer. The older `.poha`
folder stays available for rollback.

For another iPhone, repeat the USB step with that phone. With a free
[Apple Personal Team](https://developer.apple.com/support/compare-memberships/),
rebuild and reinstall every seven days. In a new terminal, reactivate
`source .expo/tools/bin/activate` and restore the same Node path, team and
bundle identifier. Keep the app installed during renewal. Deleting it
removes on-device history, progress and model files.

## Use Poha

1. Choose a language and grade. Open **Settings → Check tutor** and confirm
   that Poha reports 67 books.
2. Open **Books**, choose a subject and lesson, then ask the tutor about it.
   A lesson chat starts with that book's grade and subject. A new chat from
   **Home** searches all grades until you select filters.
3. Try “How do we measure mass?” Open the source excerpts under the reply
   to check the textbook, section and lines. Models can give incorrect
   answers, and some extracted textbook passages contain transcription errors.
4. Tap **Stop** to interrupt generation. Reopen saved conversations from
   **History**. Use **Settings** for quizzes, appearance and the classic layout.
   The illustrated and classic layouts keep separate saved state.

To verify offline operation, disconnect USB, enable Airplane Mode, switch
off Wi-Fi, reopen Poha and ask a new question. Initial setup still needs
internet access for downloads, signing and device verification.

## Developer previews

Web and Android previews use a separate host service for chat. These
optional instructions assume you already have the external tutor service
and its Python environment. They are unnecessary for the standalone iPhone app.

### Windows

From this app directory, run the local tutor service in one terminal:

    npm run tutor

In another terminal, open the Expo web app:

    npm run web -- --localhost

Choose a grade and language in the app, then open Poha. Use
**Settings → Check tutor** to verify the link to the tutor service.
The first question loads both models. Later questions reuse them while
the service stays open. Both models and the database run on the Windows
computer without an internet service.

The launcher uses the adjacent `my tech/tutor-rag` service and the existing
`my tech/vector-pilot` Python environment. If those folders are moved, set
`AFGHAN_TUTOR_RAG_HOME` and `AFGHAN_TUTOR_PYTHON` to their new absolute paths,
and update the model and database paths in the service's `rag_config.json`.

### Safari on iPhone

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

Open `http://192.168.100.5:8081` in Safari and select **Settings → Check tutor**. Keep both windows open. The tutor issues a fresh key on restart,
so restart the preview with that key too. If the ports are in use, choose
another tutor port with `--port` and update the tutor URL, or choose another
preview port and update the Safari URL and allowed origin together.

Use a compatible native development build to test the iOS app and native
Liquid Glass. Safari runs the web preview.

The phone runs the interface. The Windows service performs both model stages
and must be reachable whenever the chat is used. The local-network mode uses
HTTP and is intended for development on a trusted network.

## Development checks

```bash
npm ci
npx tsc --noEmit
node --test tests/*.test.cjs
npm run test:physics
node scripts/test-lesson-questions.cjs
node scripts/test-chat-math.cjs
python3 -B -m unittest discover -s tests
```

The illustrated layout lives at `/` and the classic layout at `/classic`.

For an optional Codex architecture review, follow the
[companion skill setup](.agents/skills/README.md).

### Rebuild lessons from the original vector library

This optional step regenerates the reader content in `assets/lessons/`.
The checked-in lessons already work with the public Kaggle index.

Place the external library at `../my tech/vector-library/` relative to the
repository root. The script reads both of these files:

- `../my tech/vector-library/config.json` lists the books and their metadata.
- `../my tech/vector-library/data/chunks.jsonl` supplies the ordered textbook
  passages, headings and character offsets.

From the repository root, run `python3 scripts/bundle-lessons.py`.
