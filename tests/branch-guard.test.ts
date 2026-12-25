// The pre-commit branch guard (#170), exercised against throwaway repositories.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const installer = fileURLToPath(new URL("../scripts/install-git-hooks.sh", import.meta.url));

// Nothing from the machine's own git setup (or an enclosing hook's GIT_DIR) may leak in.
const env: NodeJS.ProcessEnv = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_") && k !== "SKIP_BRANCH_GUARD"),
  ),
  NODE_ENV: "test",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.invalid",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.invalid",
  GIT_EDITOR: "true",
};

let root: string;
let repo: string;

function run(cwd: string, cmd: string, args: string[], extra: Record<string, string> = {}) {
  const r = spawnSync(cmd, args, { cwd, env: { ...env, ...extra }, encoding: "utf8" });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

function git(args: string, cwd = repo) {
  const r = run(cwd, "git", args.split(" "));
  if (r.status !== 0) throw new Error(`git ${args}: ${r.out}`);
  return r.out.trim();
}

let n = 0;
function stage(cwd = repo, file = `f${++n}.txt`, text = `${n}\n`) {
  writeFileSync(join(cwd, file), text);
  git(`add ${file}`, cwd);
}

function commit(cwd = repo, extra: Record<string, string> = {}, args: string[] = []) {
  return run(cwd, "git", ["commit", "-qm", "change", ...args], extra);
}

function commitOk(cwd = repo) {
  stage(cwd);
  const r = commit(cwd);
  expect(r.out).toBe("");
  expect(r.status).toBe(0);
}

/** A branch with one commit, merged into main the way a GitHub PR merge does it. */
function mergedBranch(name: string) {
  git(`switch -qc ${name} main`);
  commitOk();
  git("switch -q main");
  git(`merge -q --no-ff -m merge ${name}`);
  git("update-ref refs/remotes/origin/main HEAD");
}

function install(cwd = repo) {
  return run(cwd, "sh", [installer]);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "branch-guard-"));
  repo = join(root, "repo");
  git(`init -q -b main ${repo}`, root);
  stage();
  git("commit -qm init");
  git("update-ref refs/remotes/origin/main HEAD");
  const r = install();
  expect(r.status, r.out).toBe(0);
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("merged-branch guard", () => {
  it("blocks a commit on a branch already merged into origin/main", () => {
    mergedBranch("feat/done");
    git("switch -q feat/done");
    stage();
    const r = commit();
    expect(r.status).not.toBe(0);
    expect(r.out).toContain("'feat/done' is already merged into origin/main");
    expect(r.out).toContain("SKIP_BRANCH_GUARD=1");
  });

  it("is skipped with SKIP_BRANCH_GUARD=1", () => {
    mergedBranch("feat/done");
    git("switch -q feat/done");
    stage();
    expect(commit(repo, { SKIP_BRANCH_GUARD: "1" }).status).toBe(0);
  });

  it("allows the first and later commits on a fresh branch", () => {
    git("switch -qc feat/new origin/main");
    commitOk();
    commitOk();
  });

  it("allows a fresh branch that origin/main has since moved past", () => {
    git("branch feat/early main");
    mergedBranch("feat/other");
    git("switch -q feat/early");
    commitOk();
  });

  it("allows commits on main", () => {
    commitOk();
  });

  it("allows amend", () => {
    git("switch -qc feat/new");
    commitOk();
    stage();
    expect(commit(repo, {}, ["--amend"]).status).toBe(0);
  });

  it("allows concluding a conflicted merge", () => {
    git("switch -qc feat/new");
    stage(repo, "same.txt", "ours\n");
    expect(commit().status).toBe(0);
    git("switch -q main");
    stage(repo, "same.txt", "theirs\n");
    expect(commit().status).toBe(0);
    git("switch -q feat/new");
    expect(run(repo, "git", ["merge", "main"]).status).not.toBe(0);
    stage(repo, "same.txt", "both\n");
    expect(commit().status).toBe(0);
  });

  it("allows commits on a detached HEAD while a rebase is stopped", () => {
    mergedBranch("feat/done");
    git("switch -q --detach feat/done");
    commitOk();
  });

  it("allows commits when there is no origin/main", () => {
    mergedBranch("feat/done");
    git("update-ref -d refs/remotes/origin/main");
    git("switch -q feat/done");
    commitOk();
  });
});

describe("intended-branch marker", () => {
  const mark = (name: string, cwd = repo) =>
    writeFileSync(join(git("rev-parse --absolute-git-dir", cwd), "intended-branch"), `${name}\n`);

  it("blocks a commit when HEAD is not the recorded branch", () => {
    git("switch -qc fix/theirs");
    mark("fix/mine");
    stage();
    const r = commit();
    expect(r.status).not.toBe(0);
    expect(r.out).toContain("HEAD is 'fix/theirs' but the intended branch is 'fix/mine'");
  });

  it("allows a commit on the recorded branch", () => {
    git("switch -qc fix/mine");
    mark("fix/mine");
    commitOk();
  });

  it("is per worktree", () => {
    mark("main");
    const wt = join(root, "wt");
    git(`worktree add -q -b feat/wt ${wt}`);
    commitOk(wt);
    mark("feat/elsewhere", wt);
    stage(wt);
    expect(commit(wt).status).not.toBe(0);
    commitOk();
  });
});

describe("installer", () => {
  it("covers linked worktrees, which share the hooks directory", () => {
    mergedBranch("feat/done");
    const wt = join(root, "wt");
    git(`worktree add -q ${wt} feat/done`);
    stage(wt);
    expect(commit(wt).out).toContain("already merged");
  });

  it("can be run again", () => {
    expect(install().status).toBe(0);
  });

  it("leaves a pre-commit hook it did not write alone", () => {
    const hook = join(repo, ".git/hooks/pre-commit");
    writeFileSync(hook, "#!/bin/sh\nexit 0\n");
    const r = install();
    expect(r.status).not.toBe(0);
    expect(readFileSync(hook, "utf8")).toBe("#!/bin/sh\nexit 0\n");
  });

  it("refuses when core.hooksPath would hide the hook", () => {
    rmSync(join(repo, ".git/hooks/pre-commit"));
    appendFileSync(join(repo, ".git/config"), "[core]\n\thooksPath = elsewhere\n");
    const r = install();
    expect(r.status).not.toBe(0);
    expect(r.out).toContain("core.hooksPath");
    expect(existsSync(join(repo, ".git/hooks/pre-commit"))).toBe(false);
  });
});
