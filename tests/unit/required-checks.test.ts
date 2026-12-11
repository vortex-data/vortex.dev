/**
 * Every required check is a literal job name.
 *
 * The `main` ruleset waits for a fixed list of check names. A GitHub Actions
 * job reports its check under its `name`, or its id when it has none. GitHub
 * evaluates an expression in `name` only when the job runs: a job whose `if`
 * is false reports its check under the unevaluated text instead. A required
 * check named by an expression therefore never reports on a pull request
 * that skips the job, and the ruleset waits forever. The first fork PR
 * (vortex-data/vortex.dev#243) stalled that way on "Lighthouse and axe".
 *
 * These tests read the workflows and check that each name the ruleset
 * requires of a workflow is a job's literal name. The list here mirrors the
 * ruleset; change both together. The other required checks, `DCO` and
 * `Vercel`, come from apps, not workflows.
 */

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const WORKFLOWS = ".github/workflows";

// The required status checks of the `main` ruleset that workflows report.
const REQUIRED = [
  "Lint, build, verify",
  "dependency-review",
  "secret-scan",
  "REUSE compliance",
  "Submit bun.lock",
  "Lighthouse and axe"
];

// The start of the `jobs:` block, a job's id (two spaces in), and a job's
// `name:` (four spaces in). A step's `name:` sits deeper.
const JOBS = /^jobs:[ \t]*$/;
const JOB_ID = /^ {2}([A-Za-z_][\w-]*):[ \t]*$/;
const JOB_NAME = /^ {4}name:[ \t]*(.*?)[ \t]*$/;

/** The check name each job in a workflow reports under. */
function checkNames(source: string): string[] {
  const names: string[] = [];
  let inJobs = false;
  let id: string | null = null;
  let named = false;
  const close = () => {
    if (id !== null && !named) names.push(id);
  };
  for (const line of source.split("\n")) {
    if (!inJobs) {
      inJobs = JOBS.test(line);
      continue;
    }
    const job = JOB_ID.exec(line);
    if (job) {
      close();
      id = job[1] ?? null;
      named = false;
      continue;
    }
    const name = JOB_NAME.exec(line);
    if (name && id !== null) {
      names.push(unquote(name[1] ?? ""));
      named = true;
    }
  }
  close();
  return names;
}

function unquote(value: string): string {
  const quoted = /^(["'])(.*)\1$/.exec(value);
  return quoted ? (quoted[2] ?? "") : value;
}

describe("the required checks", () => {
  const names = readdirSync(WORKFLOWS)
    .filter((file) => file.endsWith(".yml"))
    .flatMap((file) => checkNames(readFileSync(join(WORKFLOWS, file), "utf8")));

  it("are found in the workflows", () => {
    assert.ok(names.length > 0, "no jobs found under .github/workflows");
  });

  for (const context of REQUIRED) {
    it(`"${context}" is a literal job name`, () => {
      assert.ok(
        names.includes(context),
        `No job is named "${context}". A name built from an expression is not evaluated when the job is skipped, so the ruleset would wait for it forever.`
      );
    });
  }

  it("are not named inside an expression", () => {
    const dynamic = names.filter((name) => name.includes("${{"));
    for (const context of REQUIRED) {
      const hit = dynamic.find((name) => name.includes(context));
      assert.equal(
        hit,
        undefined,
        `A job name expression contains the required check "${context}": ${hit}`
      );
    }
  });
});
