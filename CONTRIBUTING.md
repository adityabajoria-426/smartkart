# Working on SmartKart together

Start with `START_HERE.md`. Each developer uses their own account and local database.
Pick a task from `SOFTWARE_ROADMAP.md`, create an issue, and agree on its acceptance
criteria before changing shared code.

## Branch, change, review

Begin with a clean working tree:

```sh
git switch main
git pull --ff-only origin main
git switch -c feature/aisle-qr
```

Replace the branch name with your task. Use `feature/`, `fix/` or `docs/` prefixes.
If you already have uncommitted work, commit it on its own branch before switching.

Make a small coherent change. Run the relevant checks listed in `README.md`.
Review `git diff` before staging, then:

```sh
git add .
git diff --cached --stat
git commit -m "Add aisle QR position flow"
git push -u origin feature/aisle-qr
```

Open a pull request with **base: main** and **compare: your feature branch**. Fill
in the template and request the other teammate's review. Resolve comments, check
the actual SmartKart CI result, then squash-merge the approved change. Pull `main`
again before beginning the next task. Do not share login credentials or force-push
over your teammate's work.

## Review rules

- Keep normal same-tab navigation and the entrance/exit stations working.
- Server checks must enforce staff permissions and shopping-list ownership.
- Keep catalogue, map and device simulations visibly labelled as demo behaviour.
- Add a new Drizzle migration for schema changes; do not rewrite applied migrations.
- Preserve saved data. Avoid resetting a database to solve a migration problem.
- Include tests for the meaningful failure cases affected by a change.
- Record screenshots and manual results for UI changes, including unverified cases.
- Update the roadmap when a task is actually complete, not merely when its UI exists.

## Files to keep out of commits

The supplied `.gitignore` excludes dependencies, build output, local databases,
environment files and runtime secrets. The `.dev.vars.example` file is deliberately
included as a non-secret local example. Never commit a real `.dev.vars` or `.env`
file, a private key, or production database records.

## Merge conflicts

On your feature branch, save your work, then fetch and merge current main:

```sh
git fetch origin
git merge origin/main
```

Resolve each conflict in your editor, keeping both intended behaviours. Remove the
conflict markers, stage the resolved files, complete the merge commit and rerun
relevant checks before pushing. Ask the other developer about uncertain changes;
do not fix conflicts by blindly keeping every change from one side.

## Deployments

The included GitHub workflow tests code; it has no deployment step or production
credentials. Publishing a separate team version requires its own hosting project,
database and identity configuration. Updating this repository does not modify the
original hosted SmartKart site.
