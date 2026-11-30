# Burn Box — Build Spec (SLAY HACKS 2026)

## The entry
- Event: SLAY HACKS 2026 (Devpost, slayy-hacks.devpost.com). Registered solo as inc-dribble on 2026-11-30.
- Deadline: December 7, 2026, 5:00 PM EST (December 8, 01:00 EAT). Judging Dec 8-14, winners Dec 16.
- Prizes: Grand $2,000, Runner-Up $1,200, 3rd $800.
- Judging criteria: Innovation and Originality 25%, Technical Implementation 25%, Real World Impact 20%, AI Integration and Responsible Use 15%, User Experience and Presentation 15%. Named judge: Dr Aliza Bano, researcher and educator.
- Rules checked 2026-11-30: development period began November 7, 2026; entries must be original work; third-party APIs, models and datasets allowed; no prior-work declaration required.
- Repo: github.com/asiyetajwa/burnbox-slay (public, MIT). This is the project's only repo for this entry.

## The problem (narrative, married form)
Micro: our own work runs on links and files from strangers: prospect attachments, shared drives, files that arrive mid-hackathon. We open them on the same machines that hold our accounts and our code, and we have no safe way to ask "what does this actually do?" before it is too late.
Macro: everyone lives like this now. Students get phishing links dressed as bursary and internship offers; job seekers open poisoned PDFs; one wrong click hands over an account, a wallet, or a laptop. The tools that exist are built for security teams and speak in jargon nobody acts on.
Marriage line: same failure, two scales, same fix: detonate the thing somewhere safe first, and get a verdict in plain English that you can prove.

## The product
Burn Box: before you open it, burn it.

1. Drop: the user submits a link, a file, or a pasted message they do not trust. No account needed for a quick check.
2. Detonate: the item is opened inside an isolated detonation chamber, never on the user's machine. What it does there is observed: redirects, downloads, scripts, requests, the content it renders.
3. Verdict: the model reads the observed behaviour and writes a plain-English verdict: Safe, Suspicious, or Do Not Open, with the reasons in everyday language and the evidence behind them.
4. Receipt: every verdict is sealed with an Ed25519-signed receipt. Anyone can verify a receipt on the public verify page and confirm the verdict was issued by Burn Box and has not been altered.

Magic standard: one drop, no instructions, no jargon. The showpiece is the catch: a friendly-looking link that behaves badly in the chamber, caught and stamped Do Not Open while it still looks harmless. Calm surface (verdict plus reasons), full evidence one click behind.

## What the build includes
- Quick check flow: link or file in, verdict out, receipt issued.
- Detonation chamber: sandboxed opening and behaviour observation for submitted links and files.
- Verdict engine: the model reads chamber observations and writes the plain-English verdict with reasons.
- Receipts: Ed25519 signing at issue, public verify page.
- Sample case set (see below) wired into the demo so judges can repeat the catch.

## The quantified result
- A built-in case set: planted malicious cases (phishing page, malicious download, deceptive redirect chain) and clean controls (ordinary safe pages and files). The README and Devpost copy report the measured results: cases run, malicious caught, clean controls passed with no false alarm. Measure during the build and publish the real numbers, whatever they are.

## Judging map
- Innovation 25: a detonation chamber with a signed verdict receipt, aimed at ordinary people, not security teams.
- Technical 25: sandbox isolation, behaviour observation, model verdict over evidence, cryptographic receipts with verification.
- Impact 20: phishing and malicious files are a daily, costly problem for students and job seekers first, everyone second.
- AI and Responsible Use 15: the model judges observed behaviour, never guesses from appearance; untrusted content is only ever opened inside the chamber; limitations disclosed in the submission.
- UX 15: one drop to a plain-English verdict; the film shows the catch in the first minute.

## Copy rules (hard)
- The inference model is never named in the README, Devpost copy, film or app UI. Say "the model".
- No em dashes in any public copy. Use commas, colons or parentheses.
- The entry is presented as what it is: a new project built for SLAY HACKS 2026. Nothing about any other event, version or history.

## Build plan (EAT)
- Nov 30: spec, fresh repo, handover.
- Dec 1-2: build out (interface pass, audience pass, case set), deploy, measured demo numbers.
- Dec 5: demo video (2 to 4 minutes) and screenshots. Film follows the married narrative above; narration per scene, final render listened end to end, zero stutters, or it does not ship.
- Dec 6: Devpost submission filed, one day of buffer before the Dec 7 deadline.

## Submission package
- Devpost: project overview, problem and solution, AI implementation details, working demo link, screenshots, repo link, video.
- Demo must be live and judge-accessible with no login for the quick check.
- Hosting: Google Cloud, project dribble360, credits only, $0 cash.
