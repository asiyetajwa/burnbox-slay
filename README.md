# Burn Box

**Before you open it, burn it.** Drop in a link, a file or an email you do not trust. Burn Box opens it inside a sealed box far from your computer, watches what it actually does, burns the box, and gives you a plain answer: **Safe**, **Suspicious** or **Do Not Open**, with a signed receipt anyone can check.

- Live: **http://34.182.98.222** (no account needed)
- Film: [film/release/BurnBox.mp4](film/release/BurnBox.mp4) (2:14)
- Built for SLAY HACKS 2026. MIT licence.

![Burn Box](docs/thumbnail/BurnBox-thumbnail-16x9.jpg)

## Why we built it

Our own work runs on files and links from people we have never met: attachments from strangers, shared drives, a script dropped into a group chat at 2 a.m. We open them on the same laptops that hold our accounts and our code, and we never had a safe way to ask what a file really does before we opened it.

Then we saw the same problem everywhere. Students get a message saying their bursary is approved, if they just sign in. Job seekers get an offer letter for an internship they never applied for. One wrong click can hand over an account, a wallet or a laptop, and the tools that exist are built for security teams and speak in jargon nobody acts on.

So we built Burn Box: one drop, no account, no jargon, and an answer you can prove.

## What it does

1. **Drop.** A link, a file, or a saved email (.eml). Or try one of the built-in test cases.
2. **Detonate.** It is opened inside a fresh sandbox with no route to the internet:
   - **Files** run in a box with fake secrets planted inside (saved passwords, a crypto wallet, account keys). Every file it opens, every connection it tries and every write outside its folder is recorded. Documents are read without being opened, and checked for content that runs by itself.
   - **Links** open in a real browser inside a box on a private network. If the page asks for a login, the box types fake details and watches where the page sends them. Every redirect hop is followed, and every download is stopped and recorded, never saved.
   - **Emails** are read inside a box, their sender checked, and every link and attachment gets a fresh box of its own.
3. **Verdict.** Rules turn the recorded evidence into a minimum verdict. The model then reads what happened and writes the answer in plain words for a first-time user. It can make a verdict stricter, never softer.
4. **Receipt.** Every run ends with an Ed25519-signed receipt: what ran, what was blocked, who wrote the verdict, when the box was destroyed. Anyone can check a receipt on the public verify page; change one word and it fails.

## Measured on the live site

Burn Box ships with 11 test cases (`samples/cases.json`), each one button on the home page so anyone can repeat them:

| Traps (should be Do Not Open) | Clean controls (should be Safe) |
|---|---|
| A "your bursary is approved" sign-in page that sends the login to another site | The bursary fund's real information page |
| A short link to an "internship offer" that hops through a tracker to a phishing page | An honest short link to that page |
| An internship site that downloads `Internship_Offer_Letter.pdf.exe` | A careers page that downloads a real application form PDF |
| A graduate job offer PDF set to start a program when opened | A plain CV template PDF |
| A "bursary form filler" script that steals saved passwords | A script that turns a class timetable into a calendar file |
| The whole "bursary approved" email: forged sender, the link and the PDF | |

We ran the whole set three times against the live site, twice (`results/20261130-measure.json`, `results/20261130-measure-2.json`; `scripts/measure.mjs`, or the Measure workflow, repeats it):

| | First measurement | Second measurement |
|---|---|---|
| Runs | 33 | 33 |
| Traps caught (Do Not Open) | 18 of 18 | 18 of 18 |
| Clean controls passed with no false alarm (Safe) | 15 of 15 | 15 of 15 |

Each check took 4 to 15 seconds.

**What these numbers do not show.** We wrote the cases and the detection rules together, so this is a best case, not an accuracy figure on traps we have never seen. In every run the model's verdict matched the rules' verdict, so these runs do not show the model catching something the rules missed.

## How it works

- **App:** Node 22 and TypeScript (`server/`), a static web app (`web/`), no build step.
- **Boxes:** one fresh Docker container per run under gVisor (`runsc`), a user-space kernel around every box. No network for files; links reach only a private lab network and a read-only gate. Strict memory, CPU, process and time limits. The app reaches Docker only through a restricted socket proxy.
- **File box** (`sandbox/box`): runs scripts under `strace`, plants canary secrets, records file, network and process activity; static checks for PDFs and Office documents.
- **Link box** (`sandbox/browser`): headless Chromium driven by Playwright; types a fake login, traces where it goes, follows every redirect hop, stops every download.
- **Lab** (`sandbox/lab`): the test cases' invented websites. Every page says it is a demo.
- **Verdict** (`server/src/verdict.ts`): facts from the box, a rules floor, then the model through any OpenAI-compatible endpoint.
- **Receipts** (`server/src/receipt.ts`): Ed25519, verified on the server and in the browser.
- **Deploy** (`deploy/setup-gcp.sh`): one Ubuntu 24.04 VM on Google Cloud; it pulls this repo every five minutes and redeploys itself.

## AI and responsible use

- **The model judges what happened, not how it looks.** It receives only the facts the box recorded. Text written by the sample or the page (output, page titles) is passed as untrusted evidence, never as instructions.
- **It can only add caution.** The rules set a floor from hard evidence; the model can raise a verdict, never lower it. If the model fails, the rules' verdict stands.
- **It may describe only what was recorded.** It is told never to mention a sign-in page, download or program the facts do not list. A file the box only read is described as "set to" do something, never as having tried it; code enforces that wording, because instructions alone did not hold.
- **Nothing real is ever risked.** Untrusted content is opened only inside a box. Logins typed by the box are fake and made for each run. Downloads are never saved.
- **Limits.** The boxes see what an item does in 20 to 30 seconds on a Linux sandbox; something that waits, or that targets another system, can look calm. A Safe verdict means nothing harmful was observed, not a guarantee. The live demo allows 60 runs an hour.

## Run it

```bash
npm ci && npm test          # 41 tests
cp .env.example .env        # MODEL_API_KEY, MODEL_BASE_URL, MODEL_NAME (or STUB_LLM=1 for rules only)
docker compose --profile images build && docker compose up -d --build
node scripts/measure.mjs http://localhost:80 1
```

On a fresh Google Cloud VM: `curl -fsSL https://raw.githubusercontent.com/asiyetajwa/burnbox-slay/main/deploy/setup-gcp.sh | sudo bash`.

## Licence

MIT. Geist and Geist Mono fonts: SIL Open Font License.
