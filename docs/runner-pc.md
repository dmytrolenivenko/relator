# The data job runs on the owner's PC

Since about 18 Dec 2026 parlamento.pt answers **403** to GitHub's machines (every daily run: Informação Base, Iniciativas, Atividade, OE,
glossary…). From the owner's PC it answers normally. So job **2 · Data** of `deploy-prod.yml` runs on a self-hosted runner on that PC for
the daily (schedule) and manual (workflow_dispatch) runs. A push to `release` keeps GitHub's machine, so a code release never waits for the PC:
its data step keeps the published data and the run turns red, which is true.

## The runner

| What | Where |
|---|---|
| Runner | `C:\Users\dmytro.lenivenko\actions-runner-relator` (name `relator-pc`, label `relator-data`) |
| Starts | at sign-in, hidden: Startup folder shortcut «Relator GitHub runner» (no admin needed). Log: `_diag\startup.log` |
| Shell | Git Bash (`.path` puts `…\Programs\Git\bin` first): the workflow says `shell: bash` |
| Certificates | the office network (Netskope) re-signs some sites (relator.pt, R2, cne.pt). `.env` sets `NODE_EXTRA_CA_CERTS=netskope-ca.pem`, exported from the Windows store |

The PC must be on and signed in at **08:17 UTC**. If it is off, the run waits in the queue (up to 24 h) and runs when the PC comes on.

The repo is public: GitHub is set to ask the owner's approval before any workflow of an outside contributor's pull request runs
(Settings → Actions → «Require approval for all external contributors»), so a stranger's PR cannot run code on the PC.

## Red when the data is stale

Job **5 · Report** turns the run red in two independent ways:
1. the data job's notes (`data-skipped.md`) list a step that kept yesterday's data;
2. `tools/live-age.mjs` reads the live site's `activity.json` and `resumos.json`: a `generatedAt` older than 2 days is red.

From 9 to 28 Dec 2026 only (1) existed and its notes were deleted by the job's own checkout before the check read them, so every run was
green while the site kept 17 Dec's data.

## Fix-ups

- Runner offline: sign in, or run `run.cmd` in the runner folder. Re-register: Settings → Actions → Runners, or `config.cmd` with a new token.
- Netskope certificate renewed: export it again (PowerShell, `Cert:\LocalMachine\Root` + `Cert:\LocalMachine\CA`, subjects matching `goskope`) into `netskope-ca.pem`.
- Back to GitHub's machines (parlamento.pt lifts the block): set the data job's `runs-on` to `ubuntu-latest`.

## The home PC: Relator Runner app (tools/runner-app)

A tray app, one self-contained `RelatorRunner.exe` (build: `dotnet publish tools/runner-app -c Release -o out`). On the home PC:

1. Run `RelatorRunner.exe` from anywhere (Downloads, a USB stick): it copies itself to `%LOCALAPPDATA%\RelatorRunner\` and runs from there.
2. If the PC has `GH_TOKEN` set, steps 2–3 happen by themselves (one admin prompt). Else paste either a GitHub personal token (`ghp_…` / `github_pat_…`, Administration: write on relator: the app asks GitHub for the
   one-hour registration token itself) or that registration token (Settings → Actions → Runners → New self-hosted runner, after `--token`).
3. Leave **Run as a Windows service** ticked and press **Install**; allow the Windows admin prompt. It downloads GitHub's runner (checked
   against GitHub's SHA-256), installs Git for all users with winget if needed, puts Git Bash on the machine PATH, registers the PC as
   `relator-<pc name>` (label `relator-data`) as a service that starts with Windows before anyone signs in, restarts on failure,
   sets the PC never to sleep on mains power, and tests parlamento.pt.
4. Done. The tray light (green waiting, blue working, red offline; a balloon when a job fails) starts at sign-in and only watches the
   service. Files: `%LOCALAPPDATA%\RelatorRunner\` (the app, runner/, app.log).

Unticked, the runner runs inside the app instead (only while someone is signed in). Several PCs can carry the label: GitHub gives the
job to whichever is online.
