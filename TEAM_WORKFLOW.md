# Independent SmartKart copies

Share this ZIP with your teammates. Each person can extract it on their PC, open
the source in an editor, and follow `START_HERE.md`. They use their own tools and
accounts. Your ChatGPT login is not required.

Each copy has its own local database. Source edits and data do not synchronize
between PCs, and changes do not affect the original hosted SmartKart site.

## Continue with another account

Upload this ZIP in a coding environment and use this instruction:

> Continue this independent SmartKart v2.2 project. Read START_HERE.md,
> docs/catalogue-and-lists.md and SMARTKART_README.md first. Preserve private
> shopping lists, server-side permissions, editable catalogue and CSV imports,
> 3D/2D navigation, entrance and exit stations, and normal same-tab navigation.
> This is a separate copy. Register a new project and database if publishing;
> do not connect it to the original SmartKart site.

Running and publishing depend on that account's available development tools.
The ZIP does not transfer your chat history, hosted records, credentials or
ownership of the original site.

## Collaborate on a shared private repository

Follow [GITHUB_SETUP.md](GITHUB_SETUP.md) for exact repository creation, upload and
collaborator invitation steps. Then use [CONTRIBUTING.md](CONTRIBUTING.md) for
feature branches, checks, pull requests and reviews. The complete prioritised
backlog is in [SOFTWARE_ROADMAP.md](SOFTWARE_ROADMAP.md).

Git synchronises committed source changes when each developer pushes and pulls;
it does not synchronise local database contents. Keep the supplied `.gitignore`:
it excludes dependencies, local databases, environment files and generated builds.
No repository is created and no invitations are sent by this export.

Publishing your team's version requires its own backend deployment, database,
sign-in configuration and owner allowlist. A static frontend upload alone cannot
serve the D1-backed APIs. The local mock account is for development only.
