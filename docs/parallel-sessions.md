# Parallel sessions

Several sessions (people or agents) work this repo at once. A working directory has
one HEAD, so if two sessions share one, a branch switch by either moves the other's
next commit onto the wrong branch (#170).

## Convention

1. **One session, one worktree.** Never do work in the main checkout while another
   session may be active.

   ```sh
   git fetch origin
   git worktree add .claude/worktrees/<name> -b feat/<name> origin/main
   ```

2. **Leave the main checkout on `main`.** A branch left checked out there is what the
   next session commits onto by accident.
3. **One branch, one PR.** After a PR merges, start the next change on a new branch
   from `origin/main`.

## The guard

Install once per clone, from inside it:

```sh
sh scripts/install-git-hooks.sh
```

The pre-commit hook lands in the shared git directory, so it covers the main checkout
and every linked worktree. It is a copy: run the installer again after
`scripts/git-hooks/pre-commit` changes.

It refuses a commit when:

- the current branch is already merged into `origin/main` (as of the last fetch), or
- an `intended-branch` file exists for this worktree and names a different branch.

It stays out of the way on new branches, on `main`, with a detached HEAD (including a
stopped rebase), and when there is no `origin/main`.

Recording the intended branch is optional. It catches a switch between two unmerged
branches, which the merged check cannot:

```sh
git symbolic-ref --short HEAD > "$(git rev-parse --git-dir)/intended-branch"
```

Delete that file when you move on to another branch.

To commit anyway:

```sh
SKIP_BRANCH_GUARD=1 git commit
```

## Limits

- A branch merged by squash or rebase, or fast-forwarded into `main`, is not detected.
  PRs here use merge commits.
- A new branch cut from another merged branch's tip is refused until it starts from
  `origin/main`.
- `git commit --no-verify` and commands that do not run `pre-commit` (cherry-pick,
  `git rebase --continue`, a merge without conflicts) are not checked.
