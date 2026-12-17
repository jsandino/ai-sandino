# 0022 — A bot account that opens PRs but can't merge, on a personal repo

- **Date:** 2026-12-16
- **Status:** Current
- **Question:** On a user-owned (non-org) public repo, which token can a bot account use, and what stops it merging its own PRs server-side while the maintainer can still merge his?

---

**Bottom line:** On a user-owned repo every collaborator has write access, and write access includes merging approved PRs. So a collaborator bot plus a required-approval ruleset can't stop the bot merging once the maintainer approves. Only the fork model, where the bot has no access to upstream at all, enforces "open but never merge" server-side.

**Recommendation:** Use the fork model.
1. Create the bot account and keep it off the collaborator list.
2. The bot forks the repo, pushes branches to its fork and runs `gh pr create --repo <owner>/<repo> --head <bot>:<branch>`.
3. Give the bot a classic PAT with only `public_repo`, since the repo is public. Don't grant `workflow`, `repo` or `admin:*`. With no upstream access, the token has nothing to merge with.
4. Keep `protect-main` as it is: PR required, 0 approvals, no bypass. The maintainer merges his own PRs as before, and no approval rule is needed.
5. Set Settings → Actions → "Approval for running fork pull request workflows" to **Require approval for all external contributors**. Every bot PR then needs a human click before CI runs, and its code never runs unreviewed. The default ("first-time contributors") stops asking after the bot's first merged PR, which is convenient but weaker.
6. Don't sync the fork's `main`. The bot fetches `upstream` and branches from `upstream/main`. If a sync is ever needed, use `gh repo sync <bot>/<repo>` or the `merge-upstream` API.
7. Keep the deny rules from [`0020`](0020-claude-code-permission-rules.md) (`gh pr merge`, `gh api`) as a second layer, not the guarantee.
8. Use the collaborator model only if the maintainer accepts never approving a bot PR he doesn't mean to merge at once. It isn't a hard guarantee.

**Key findings:**

*Token type*
- A fine-grained PAT is "limited to access resources owned by a single user or organization". The docs list contributing "to repositories where the user is an outside or repository collaborator" as something fine-grained tokens can't do. (source: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens, confidence: high)
- So a bot collaborator on another user's repo can't use a fine-grained PAT for it. The resource owner can only be the bot itself or an org it belongs to. (source: community reports, e.g. https://github.com/maka-raka/air/issues/91, confidence: medium; no official statement on this exact case)
- That leaves a classic PAT or a GitHub App:
  - A classic PAT for a write collaborator needs `repo` (or `public_repo` on public repos). That scope allows both merging and pushing, and nothing narrower exists. `workflow` is a separate scope, needed to push changes under `.github/workflows`.
  - A GitHub App installation is scoped per repo, but pushing and merging both need Contents: write, so an App doesn't separate them either. (source: https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens, confidence: high)
- Fine-grained permissions: merging needs Contents: write, creating a PR needs Pull requests: write, and writing rulesets needs Administration: write. (same source, confidence: high)

*Collaborator roles on a personal repo*
- A personal repo has only two levels, owner and collaborator, and every collaborator gets the same write access. For finer roles the docs recommend moving the repo into an organization. (source: https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account/managing-personal-account-settings/permission-levels-for-a-personal-account-repository, confidence: high)
- A collaborator can push branches, create and merge PRs, enable auto-merge, submit reviews that count towards mergeability, and fork. Settings, webhooks, deploy keys, deleting the repo and changing visibility are owner-only. Only the owner can merge into a protected branch without approving reviews. (same source, confidence: high)
- Editing rulesets needs admin, so a write collaborator can't edit or disable them. (source: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets, confidence: medium-high)

*Option A: collaborator plus 1 required approval*
- Bypass actor types are RepositoryRole, Team, User, Integration and DeployKey. OrganizationAdmin doesn't apply to personal repos. The bypass modes are `always`, `pull_request` and `exempt`. "For pull requests only" in the UI gives the maintainer a bypass but still makes him open a PR. (sources: https://docs.github.com/en/rest/repos/rules, https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository, confidence: medium-high)
- **The gap:** the ruleset requires approvals "from people with write permissions". Once the maintainer approves, the requirement is met and any write collaborator, the bot included, can merge. Nothing ties merge rights to the PR author, and a ruleset can't limit the merge action to one user. The bot could also merge in the window between the maintainer's approval and his own merge click. (sources: the ruleset and permission-level pages above, confidence: high)

*Option B: fork model*
- For public repos, fork-PR workflow approval has three settings: first-time contributors who are new to GitHub; first-time contributors; all external contributors. Under the first two, anyone with a previously merged commit or PR skips approval. (source: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository, confidence: high)
- Maintainers approve a run with the PR's "Awaiting approval" button, and unapproved runs expire after 30 days. (source: https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/approving-workflow-runs-from-public-forks, confidence: high)
- Fork `pull_request` runs get a read-only `GITHUB_TOKEN` and no secrets. `pull_request_target` always runs in the base branch's context. Workflow files changed in a fork PR do run, but only with that read-only token, and only after approval under the strict setting. (source: the Actions settings page above, confidence: medium-high)
- `gh pr create --repo <upstream> --head <bot>:<branch>` should work with a classic `public_repo` PAT. A fine-grained PAT can't open a PR on a repo the bot doesn't own. (confidence: medium, untested)

*Other mechanisms*
- Required reviewers by team: not available, because user-owned repos have no teams. (source: the available-rules page, confidence: high)
- CODEOWNERS review is satisfied by any one code owner. It stops the bot approving its own PR, but once the maintainer approves, the bot can still merge, so the gap in option A remains. (same source, confidence: high)
- Merge queue on personal repos: not covered in the pages fetched, and nothing suggests it limits who can enqueue.

*Can the bot change the rulesets or workflows?*
- **Fork model: no.** With no upstream access, ruleset API calls return 403 or 404. It can change workflow files only in its own fork or PR branch, can't push them at all without the `workflow` scope, and any such PR still needs the maintainer's review and merge.
- **Collaborator model:** it can't edit rulesets or Actions settings, which are admin-only. It can push branches that change workflows if its token has `workflow` or `repo`. (confidence: medium)

**Caveats:**
- No official sentence says a collaborator can't pick another user's personal repo as a fine-grained PAT's resource owner. That conclusion rests on the documented gap plus community reports.
- Unverified in the UI: whether a user-owned repo's bypass list offers the Repository admin and User actors in `pull_request` mode.
- The cross-fork `gh pr create` flow is untested. Check it with a throwaway branch before relying on it.
- The fork model assumes a public upstream. A classic PAT has no per-repo scope, so a `public_repo` token could push to any public repo where the bot is a collaborator. Keep the bot a collaborator nowhere.
- The token still sits in the agent's environment, but against the bot's own fork that is harmless to upstream.
- **Correction to [`0020`](0020-claude-code-permission-rules.md):** it said the bot would have read or triage access on upstream. A personal repo has no such roles (collaborators always get write, apart from read on private repos). 0020's fork suggestion stands, but the bot should have no upstream access at all.
