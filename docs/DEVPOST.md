# Burn Box: Devpost submission copy

Paste-ready text for each Devpost field. Every number comes from `results/20261130-measure.json` and `results/20261130-measure-2.json` (the live site, 30 November 2026). Copy rules: the model is never named; no em dashes.

## Project name
Burn Box

## Elevator pitch (tagline)
Before you open it, burn it. Drop in a link, file or email you do not trust: Burn Box opens it in a sealed box, watches what it really does, and gives you a plain answer with a signed receipt.

## Links
- Try it (no account): http://34.182.98.222
- Code: https://github.com/asiyetajwa/burnbox-slay
- Video: (YouTube link once uploaded)

## Inspiration
Our own work runs on files and links from people we have never met: attachments from strangers, shared drives, a script dropped into a group chat at 2 a.m. We open them on the same laptops that hold our accounts and our code, and we never had a safe way to ask what a file really does before we opened it.

Then we saw the same problem everywhere. Students get a message saying their bursary is approved, if they just sign in. Job seekers get an offer letter for an internship they never applied for. One wrong click can hand over an account, a wallet or a laptop, and the tools that exist are built for security teams and speak in jargon nobody acts on. We built Burn Box so that anyone can ask "what does this actually do?" before it is too late, and get an answer they can understand and prove.

## What it does
You drop in a link, a file or a saved email. No account is needed.

- **It opens the thing so you never have to.** Every item runs inside a fresh, sealed sandbox far from your computer, with no route to the internet.
- **It watches what really happens.** Files run next to fake secrets (saved passwords, a crypto wallet, account keys) and every move is recorded. Links open in a real browser on a private network: if a page asks for a login, the box types fake details and traces where the page sends them; it follows every redirect and stops every download. An email is read in a box, its sender checked, and every link and attachment gets a box of its own.
- **It answers in plain words.** Safe, Suspicious or Do Not Open, with the reasons a first-year student can act on.
- **It proves it.** Every answer ends with a signed receipt. Anyone can check one on the public verify page, and changing a single word makes it fail.

Eleven test cases are built into the app, six traps and five clean ones, so judges can repeat every catch with one click: a bursary phishing page, a short link that hops through a tracker to a fake student login, an "offer letter" that is really `Internship_Offer_Letter.pdf.exe`, a job offer PDF set to start a program, a "form filler" that steals passwords, and the whole bursary email; plus the fund's real page, an honest short link, a real application form, a CV template and a timetable script.

## How we built it
- A Node and TypeScript server with a static web app, one Ubuntu VM on Google Cloud that redeploys itself from the repository every five minutes.
- One Docker container per run, under gVisor, a second kernel wall around every box. Strict memory, CPU, process and time limits; the app reaches Docker only through a restricted proxy.
- The file box runs scripts under `strace` with planted canary secrets and checks documents without opening them. The link box drives headless Chromium with Playwright on a private lab network whose invented websites host the test cases.
- Rules turn the recorded evidence into a minimum verdict; the model writes the final answer in plain words and can only make it stricter.
- Ed25519-signed receipts, verified on the server and in the browser.
- A measurement script that runs every case against the live site and records the results.

## AI implementation
The model never sees the item. It receives only the facts the sandbox recorded (connections tried, secrets touched, where a login was sent, every redirect hop, every download, what a document is set to do), with anything written by the item itself, such as a page title or program output, marked as untrusted evidence and never followed as an instruction. It returns a verdict, a one-line headline, a plain-English summary and the reasons, written for a first-time user.

## Responsible use
- **The model can only add caution.** Rules set a floor from hard evidence; the model can raise a verdict, never lower it, and if it fails the rules' verdict stands.
- **It may describe only what was recorded.** While testing, the model called a clean information page a "sign-in page" and said a PDF "tried to run a program" when the box had only read it. We now give it the page's real title, forbid any claim the facts do not support, and enforce the "set to, not tried to" wording in code.
- **Nothing real is ever risked.** Untrusted items are opened only inside a box; logins typed by the box are fake and made for each run; downloads are never saved.
- **We disclose the limits.** A box watches for 20 to 30 seconds on Linux, so something that waits, or targets another system, can look calm. Safe means nothing harmful was observed, not a guarantee.

## Results
We ran all 11 built-in cases three times on the live site, twice: 33 runs each time.
- Traps caught as Do Not Open: **18 of 18**, both times.
- Clean controls passed as Safe, with no false alarm: **15 of 15**, both times.
- Each check took 4 to 15 seconds.

We wrote these cases and the detection rules together, so this is a best case, not an accuracy figure on traps we have never seen. In every run the model's verdict matched the rules', so these runs do not show the model catching something the rules missed.

## Challenges we ran into
- Making redirect chains honest: a phishing page sends the victim back to an innocent page after stealing the login, so the chain now stops where the box types the fake details.
- Keeping the model's words as careful as its verdicts (see Responsible use).
- Running a real browser inside gVisor on a private network, with every request outside the lab read-only.

## Accomplishments that we're proud of
- Every catch in the demo is real: the film and the screenshots are the live site.
- A receipt anyone can check, and a case set anyone can rerun.
- Verdicts a first-time user can act on: "Do Not Open" with the reason, not a threat score.

## What we learned
A verdict is only as trustworthy as its weakest sentence. The model made the right call every time, yet still overstated what it saw until we limited it to the recorded facts and checked its words in code.

## What's next
- Forwarding: send a suspicious email to a Burn Box address and see the verdict a minute later. It is built; the demo switches it on once it has a mail domain.
- A phone share-sheet so a link from a chat can be burned in two taps.
- A wider case set written by people outside our team, to measure against traps we did not design.

## Built with
TypeScript, Node.js, Docker, gVisor, Playwright, Chromium, Python, Ed25519, Google Cloud, Remotion

## Images (in order)
1. `docs/thumbnail/BurnBox-thumbnail-3x2.jpg` (thumbnail)
2. `docs/screenshots/1-home.png`: drop anything, or try a test case
3. `docs/screenshots/2-email-boxes.png`: the email read in a box, one fresh box per part
4. `docs/screenshots/3-email-verdict.png`: Do Not Open, with the signed receipt
5. `docs/screenshots/4-shortlink-verdict.png`: a short link that hops to a fake student login
6. `docs/screenshots/5-quick-check-safe.png`: a clean page comes back Safe
7. `docs/screenshots/6-receipt-valid.png`: anyone can check a receipt
