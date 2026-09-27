# Put SmartKart on GitHub and work together

This guide uploads the extracted v2.2 project to a new **private** repository
owned by your personal GitHub account. It does not create a repository, send an
invitation or deploy a website automatically. Instructions checked 27 September 2026.

## 1. Prepare your computer

1. Create or sign in to your account at <https://github.com>.
2. Install Git from <https://git-scm.com/downloads> and Node.js **24.x** from
   <https://nodejs.org/en/download>. VS Code is an optional editor.
3. Extract the ZIP. Open the inner **SmartKart** folder containing `package.json`
   in your editor, then open a terminal in that folder.
4. Run `git --version` and `node --version` to check installation. Reopen your
   terminal after installing these tools if commands are not recognised.

Upload the extracted source with Git. Uploading only the ZIP prevents GitHub from
showing the README, tracking individual source changes and running the workflow.

## 2. Create an empty private repository

Open <https://github.com/new?name=smartkart&visibility=private> and use:

| Field | Value |
| --- | --- |
| Owner | Your personal GitHub account |
| Repository name | `smartkart` (or another available name) |
| Description | `Supermarket navigation and trolley operations demo with a 3D store map, private shopping lists and retailer dashboard.` |
| Visibility | **Private** |
| Add README | Off; this package already supplies it |
| Add .gitignore | None; this package already supplies it |
| Choose a license | None for now; no project-wide licence has been selected |

Click **Create repository**. Keep the empty repository page open and copy its
HTTPS URL. It will look like `https://github.com/YOUR_USERNAME/smartkart.git`.
Replace `YOUR_USERNAME` with your actual GitHub username, not your display name.

## 3. Upload the project

In the terminal inside the extracted SmartKart folder, run these commands. Replace
the name, email and repository URL before running them. Use your GitHub-verified
email or the exact no-reply address shown in GitHub **Settings → Emails**.

```sh
git init -b main
git config user.name "YOUR_NAME"
git config user.email "YOUR_GITHUB_EMAIL"
git add .
git status --short
git commit -m "Initial SmartKart v2.2 with roadmap and team setup"
git remote add origin https://github.com/YOUR_USERNAME/smartkart.git
git push -u origin main
```

Review the file list before committing. The supplied `.gitignore` excludes local
secrets, dependencies, database state and generated builds. The included
`.dev.vars.example` contains development example settings only.

Complete the GitHub authentication prompt if one appears. GitHub account passwords
are not accepted for HTTPS Git authentication; use the browser sign-in offered by
Git Credential Manager or a suitably scoped personal access token when required.
Never paste a token into project files or into the repository URL.

Refresh the repository page. You should see the SmartKart README, preview image,
roadmap, source folders and `.github` directory. The repository should display
**Private** beside its name. Open **Actions → SmartKart CI** and check the first
run. The workflow is configured, but has not yet been run on your GitHub account.

If the push is rejected because the remote already contains commits, do not force
push. For an existing repository, clone it into another folder, copy these source
files into that checkout, review changes, commit and push normally. Do not copy
another checkout's `.git` directory.

## 4. Invite your teammate

1. Ask your teammate for their exact GitHub username and confirm their profile.
2. Open your repository → **Settings**.
3. Under **Access**, choose **Collaborators**.
4. Select **Add people**, search their username and select the correct account.
5. Click **Add NAME to REPOSITORY**.
6. Ask them to accept the invitation while signed in to that account.

GitHub Free supports collaborators on private repositories. Your teammate receives
access to the code repository after accepting. This does not grant access to the
original hosted SmartKart site or its database.

## 5. Your teammate downloads and runs it

After accepting the invitation, your teammate runs:

```sh
git clone https://github.com/YOUR_USERNAME/smartkart.git
cd smartkart
git config user.name "TEAMMATE_NAME"
git config user.email "TEAMMATE_GITHUB_EMAIL"
npx --yes pnpm@11.25.0 install --frozen-lockfile
node scripts/setup-local.mjs
npm run dev
```

Both of you use your own GitHub accounts and separate local databases. Open the
local URL printed by the server. [START_HERE.md](START_HERE.md) explains local
sign-in, Windows command alternatives and troubleshooting.

## 6. Use branches and pull requests

At the start of a task, with a clean working tree:

```sh
git switch main
git pull --ff-only
git switch -c feature/your-task-name
```

Make changes and run the relevant checks in [CONTRIBUTING.md](CONTRIBUTING.md).
Then:

```sh
git add .
git commit -m "Describe the change"
git push -u origin feature/your-task-name
```

On GitHub, select **Compare & pull request**, use `main` as the base, complete the
template and request the other person's review. Review the changes, wait for CI,
then use **Squash and merge** and delete the feature branch. Both developers
return to `main` and run `git pull --ff-only` before starting their next task.
Commit or stash unfinished work before switching branches. Never force-push `main`.

Choose one roadmap task per branch and use its ID in the issue or PR title, such
as `QA-01: verify account isolation`. Avoid assigning the same file-heavy task to
both people at once. Each PR should say what changed and how it was checked.

## 7. Finish the repository presentation

- On the repository home page, edit **About** with the description from step 2.
  Suggested topics: `typescript`, `react`, `threejs`, `cloudflare-workers`,
  `cloudflare-d1`, `smart-shopping`, `store-navigation`, `retail-tech`.
- Keep the included README as the landing page. It already has branding, an
  authentic dashboard design preview, feature tables, setup and roadmap links.
- Create issues from [SOFTWARE_ROADMAP.md](SOFTWARE_ROADMAP.md), assign an owner,
  and group them by milestone. Start with release verification.
- Optionally create a **private** GitHub Project with **Backlog → Ready → In
  progress → Review → Done**. Check the Project's visibility independently.
- In repository **Settings → General → Pull Requests**, enable squash merging
  and automatic deletion of head branches to keep completed work tidy.
- Add a CI status badge only after your actual repository URL exists and the
  workflow has run. No fake passing badge is included in this package.

## 8. Protect main if your plan supports it

Enforced protection for a **private** repository requires a supported paid plan,
such as GitHub Pro for a personal repository. On GitHub Free you can still use the
branch, review and CI workflow by agreement.

If available, go to **Settings → Branches → Add classic branch protection rule**,
match `main`, and enable pull requests with one approval, required status checks
and conversation resolution. Select the **Verify SmartKart** check after the
workflow has run. Keep force pushes and branch deletions disabled; apply the
requirements to administrators too if you want both people to follow them.

## What is already prepared

| File | Purpose |
| --- | --- |
| `README.md` and `docs/images/dashboard-preview.jpg` | Repository presentation |
| `SOFTWARE_ROADMAP.md` | Milestones, priorities, acceptance criteria and release gates |
| `START_HERE.md` | Local setup and source guide |
| `CONTRIBUTING.md` | Branches, reviews, checks and migration conventions |
| `.github/workflows/ci.yml` | Type, route, account, catalogue, build and API checks |
| `.github/ISSUE_TEMPLATE/` | Bug and roadmap task templates |
| `.github/pull_request_template.md` | Consistent change and verification notes |
| `.gitignore`, `.gitattributes`, `.editorconfig`, `.nvmrc` | Clean commits and consistent local tooling |
| `THIRD_PARTY_NOTICES.md` | Dataset and dependency attribution |

CI does not deploy. Publishing a shared team version needs its own backend,
database, identity configuration and deployment process. See
[TEAM_WORKFLOW.md](TEAM_WORKFLOW.md). Application performance has not been changed
by this repository preparation.

## Official references

- [Create a repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository)
- [Upload existing local code](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)
- [Invite a collaborator](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/inviting-collaborators-to-a-personal-repository)
- [Protected branches and plan availability](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [GitHub HTTPS authentication](https://docs.github.com/en/get-started/git-basics/about-remote-repositories)
