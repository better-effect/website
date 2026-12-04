/*
```gherkin
@DL-175 @DL-186 @Q106
Feature: website bootstrap (better-effect/website)
  As a maintainer,
  I want the site project, its rules and its CI in place,
  so that every later website PR runs the same gate.
  The cases read the files of the repository and build the site with the build() function of Astro.
  This is repository tooling with no upstream behaviour (ST-46), so no scenario has a @B- or
  @upstream tag.

  Scenario: [WS-01] the site config names the domain and mounts Starlight (valid)
    Given the TypeScript config astro.config.ts in the repository root
    When its default export is imported
    Then "site" is exactly "https://better-effect.website"
    And "integrations" holds one integration named "@astrojs/starlight"

  Scenario: [WS-02] the site builds a home page, a 404 page and a sitemap (valid)
    Given the repository root and a new output directory under .tmp/
    When the site is built into that directory with the log level "error"
    Then index.html exists there and its <title> contains "better-effect"
    And 404.html and sitemap-index.xml exist there

  Scenario: [WS-03] a page without a title fails the build (exceptional)
    Given a copy under .tmp/ of astro.config.ts, tsconfig.json, src/ and package.json
    And one extra page src/content/docs/broken.md in the copy, whose frontmatter has no "title"
    When the copy is built
    Then the build rejects with an error whose message names "broken" and "title"

  Scenario: [WS-04] the manifest pins the toolchain and defines the preflight (valid)
    Given package.json
    When its fields are read
    Then "private" is true and "type" is "module"
    And "packageManager" is "pnpm@12.6.0" and "engines.node" is ">=24"
    And "scripts" has "format-check", "lint", "typecheck", "build" and "test"
    And "scripts.check" is exactly
      "pnpm format-check && pnpm lint && pnpm typecheck && pnpm build && pnpm test"
    And "devDependencies" is not empty, and every version in it is an exact "x.y.z" version

  Scenario: [WS-05] the rules file names the process, the preflight and the content rules (valid)
    Given AGENTS.md and CLAUDE.md in the repository root
    When they are read
    Then AGENTS.md links "https://github.com/better-effect/effect/blob/main/docs/process.md"
    And it links
      "https://github.com/better-effect/effect/blob/main/docs/architecture/arc42/G8-platform-conventions.md"
    And one paragraph or list item holds "`pnpm check`" and the word "preflight"
    And it holds the exact note "Example from effect.website (MIT), © Effect contributors"
    And it says "no operator name or address", where "postal" may stand before "address"
    And one paragraph or list item says that a "PR body" starts with
      "Closes better-effect/effect#<n>"
    And it has fewer than 200 lines
    And CLAUDE.md is exactly "@AGENTS.md" followed by one newline

  @DL-199
  Scenario: [WS-06] the CI workflow always runs the preflight with a read-only token (valid)
    Given .github/workflows/ci.yml, written in YAML block form and read by indentation,
      with comment lines and blank lines dropped
    When its problems are listed
    Then there are none, where each failed check below gives one problem, in this order,
      that starts with its check id and a colon:
      | check id         | the check                                                             |
      | triggers         | "on" has exactly the keys "pull_request" and "push", and each of them |
      |                  | has exactly one key, "branches", with the value [main]                |
      | permissions      | the top-level "permissions" has exactly one key, "contents", "read"   |
      | job-permissions  | no job has its own "permissions" key                                  |
      | forbidden        | no "pull_request_target" key appears anywhere, and no line that is    |
      |                  | not a comment holds "secrets."                                        |
      | uses-empty       | the list of "uses" values is not empty                                |
      |                  | a "uses" value is a direct "uses" key of a job or of a step           |
      | required-actions | it includes "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1" |
      |                  | and "actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1"     |
      | pinned           | every "uses" value ends in "@" and 40 lowercase hex characters        |
      | gate             | there is exactly one job, and it has no "needs", "if" or              |
      |                  | "continue-on-error"; in it a step whose "run" is exactly              |
      |                  | "pnpm install --frozen-lockfile" comes before a step whose "run" is   |
      |                  | exactly "pnpm check", and neither step has "if" or "continue-on-error" |

  @DL-199
  Scenario Outline: [WS-07] a broken workflow is refused (invalid)
    Given a copy of .github/workflows/ci.yml with one change: <change>
    And the copy differs from the original
    When its problems are listed
    Then their check ids are exactly <ids>, in this order

    Examples:
      | change                                                          | ids                          |
      | the "contents: read" line turned into a comment                 | permissions                  |
      | the job gets "permissions: write-all"                           | job-permissions              |
      | the "branches" of "push" changed from [main] to ['**']          | triggers                     |
      | a "pull_request_target" trigger added under "on"                | triggers, forbidden          |
      | an "env" that reads "secrets.T" added to the job                | forbidden                    |
      | the checkout commit replaced by the tag "v7"                    | required-actions, pinned     |
      | the "pnpm install --frozen-lockfile" step moved after the check | gate                         |
      | the "pnpm check" step given "if: false"                         | gate                         |
      | the gate job given "if: false", so the job is skipped           | gate                         |
      | the "pnpm check" step given "continue-on-error: true"           | gate                         |
      | the gate job given "continue-on-error: true"                    | gate                         |
      | the "push" event given a "paths" filter                         | triggers                     |
      | the "pull_request" event given a "paths-ignore" filter          | triggers                     |
      | the gate job given "needs", so a skipped job could skip it      | gate                         |
      | a second job added next to the gate job                         | gate                         |
      | each "uses" line moved into a "run" heredoc that only prints it | uses-empty, required-actions |
```

Unit tests are generated from this BDD description.
*/

import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from '@rstest/core';

const ROOT = path.resolve(import.meta.dirname, '..');
const TMP = path.join(ROOT, '.tmp');
// Typed as `string`, so the file compiles and runs before the project exists.
const ASTRO: string = 'astro';
const CONFIG: string = '../astro.config.ts';
const SITE = 'https://better-effect.website';
const STARLIGHT = '@astrojs/starlight';
const PROJECT_ENTRIES: readonly string[] = [
  'astro.config.ts',
  'tsconfig.json',
  'src',
  'package.json',
];
const BROKEN_PAGE = '---\ndescription: A page whose frontmatter lacks its heading.\n---\n\nText.\n';
const GATE_SCRIPTS: readonly string[] = ['format-check', 'lint', 'typecheck', 'build', 'test'];
const EXACT_VERSION = /^\d+\.\d+\.\d+$/;
const RULE_LINKS: readonly string[] = [
  'https://github.com/better-effect/effect/blob/main/docs/process.md',
  'https://github.com/better-effect/effect/blob/main/docs/architecture/arc42/G8-platform-conventions.md',
];
const EFFECT_NOTE = 'Example from effect.website (MIT), © Effect contributors';
const NO_OPERATOR = /no operator name or (?:postal )?address/i;
const PR_START = 'Closes better-effect/effect#<n>';
const MARKDOWN_BREAK = /\n\s*\n|\n(?=\s*(?:[-*]|\d+\.|#+)\s)/;
const MAX_RULE_LINES = 200;
const WORKFLOW_FILE = '.github/workflows/ci.yml';
const EVENTS: readonly string[] = ['pull_request', 'push'];
const CONDITIONS: readonly string[] = ['if', 'continue-on-error'];
const JOB_BLOCKERS: readonly string[] = ['needs', ...CONDITIONS];
const INSTALL = 'pnpm install --frozen-lockfile';
const PREFLIGHT = 'pnpm check';
const REQUIRED_ACTIONS: readonly string[] = [
  'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
  'actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1',
];
const PINNED = /@[0-9a-f]{40}$/;
const TARGET_TRIGGER = /(?:^|[\s{,])['"]?pull_request_target['"]?\s*:/;

type Build = (config: {
  readonly root: string;
  readonly outDir: string;
  readonly logLevel: 'error';
}) => Promise<unknown>;

const created: string[] = [];

function readText(relative: string): string {
  return readFileSync(path.join(ROOT, relative), 'utf8');
}

/** A new directory under the repository, so that Node resolves `astro` from its node_modules. */
function tempDir(): string {
  mkdirSync(TMP, { recursive: true });
  const directory = mkdtempSync(path.join(TMP, 'ws-'));
  created.push(directory);
  return directory;
}

function copyProject(to: string): void {
  for (const name of PROJECT_ENTRIES) {
    cpSync(path.join(ROOT, name), path.join(to, name), { recursive: true });
  }
}

function isRecord(value: unknown): value is object {
  return typeof value === 'object' && value !== null;
}

function property(value: unknown, key: string): unknown {
  return isRecord(value) ? Reflect.get(value, key) : undefined;
}

function isBuild(value: unknown): value is Build {
  return typeof value === 'function';
}

async function buildSite(root: string, outDir: string): Promise<void> {
  const astro: unknown = await import(ASTRO);
  const build = property(astro, 'build');
  if (!isBuild(build)) throw new Error('astro exports no build function');
  await build({ root, outDir, logLevel: 'error' });
}

async function buildFailure(root: string, outDir: string): Promise<string> {
  try {
    await buildSite(root, outDir);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return '';
}

/** The paragraphs, headings and list items of a Markdown text, each on one line. */
function markdownBlocks(text: string): readonly string[] {
  return text.split(MARKDOWN_BREAK).map((block) => block.replace(/\s+/g, ' '));
}

function lineCount(text: string): number {
  return text.replace(/\n$/, '').split('\n').length;
}

// The repository has no YAML parser (EA-01), so the workflow is read by indentation.
interface Entry {
  readonly key: string;
  readonly value: string;
  readonly nested: readonly string[];
}

function yamlLines(text: string): readonly string[] {
  return text.split('\n').filter((line) => line.trim() !== '' && !line.trim().startsWith('#'));
}

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

/** A scalar without its quotes or its trailing comment. */
function scalar(raw: string): string {
  const text = raw.trim();
  const quoted = /^(['"])(.*)\1(?:\s+#.*)?$/.exec(text);
  return quoted?.[2] ?? text.replace(/\s+#.*$/, '');
}

/** The keys at the shallowest depth of a section, each with the lines nested under it. */
function entries(lines: readonly string[]): readonly Entry[] {
  const depth = Math.min(...lines.map(indentOf));
  const starts = lines.flatMap((line, index) => (indentOf(line) === depth ? [index] : []));
  return starts.map((start, position) => {
    const [key = '', ...rest] = (lines[start] ?? '').trim().split(':');
    return {
      key: scalar(key),
      value: rest.join(':').trim(),
      nested: lines.slice(start + 1, starts[position + 1]),
    };
  });
}

function entry(lines: readonly string[], key: string): Entry | undefined {
  return entries(lines).find((found) => found.key === key);
}

function under(lines: readonly string[], key: string): readonly string[] {
  return entry(lines, key)?.nested ?? [];
}

function valueOf(lines: readonly string[], key: string): string {
  return scalar(entry(lines, key)?.value ?? '');
}

function keysOf(lines: readonly string[]): readonly string[] {
  return entries(lines).map((found) => found.key);
}

function hasOnlyKeys(lines: readonly string[], expected: readonly string[]): boolean {
  return [...keysOf(lines)].sort().join() === [...expected].sort().join();
}

/** The script of a step: the inline value, or the lines of a literal or folded block. */
function runOf(step: readonly string[]): string {
  const found = entry(step, 'run');
  if (found === undefined) return '';
  if (!/^[|>]/.test(found.value)) return scalar(found.value);
  const separator = found.value.startsWith('>') ? ' ' : '\n';
  return found.nested.map((line) => line.trim()).join(separator);
}

function stepChunks(lines: readonly string[]): readonly (readonly string[])[] {
  const depth = Math.min(...lines.map(indentOf));
  const chunks: string[][] = [];
  for (const line of lines) {
    if (indentOf(line) === depth && line.trim().startsWith('- ')) {
      chunks.push([line.replace('- ', '  ')]);
    } else {
      chunks.at(-1)?.push(line);
    }
  }
  return chunks;
}

function isUnconditional(step: readonly string[]): boolean {
  return keysOf(step).every((key) => !CONDITIONS.includes(key));
}

/** The values of the direct `uses` keys of the jobs and their steps; script text does not count. */
function usesOf(jobs: readonly Entry[]): readonly string[] {
  return jobs
    .flatMap((job) => [job.nested, ...stepChunks(under(job.nested, 'steps'))])
    .flatMap((section) => entries(section))
    .filter((found) => found.key === 'uses')
    .map((found) => scalar(found.value));
}

function hasExactTriggers(lines: readonly string[]): boolean {
  const on = under(lines, 'on');
  return (
    hasOnlyKeys(on, EVENTS) &&
    EVENTS.every((event) => {
      const filters = under(on, event);
      return hasOnlyKeys(filters, ['branches']) && valueOf(filters, 'branches') === '[main]';
    })
  );
}

function isReadOnly(lines: readonly string[]): boolean {
  const permissions = under(lines, 'permissions');
  return hasOnlyKeys(permissions, ['contents']) && valueOf(permissions, 'contents') === 'read';
}

/** One job that nothing can skip or ignore, which installs and then runs the preflight. */
function hasGate(jobs: readonly Entry[]): boolean {
  const [job] = jobs;
  if (job === undefined || jobs.length !== 1) return false;
  if (keysOf(job.nested).some((key) => JOB_BLOCKERS.includes(key))) return false;
  const runs = stepChunks(under(job.nested, 'steps')).filter(isUnconditional).map(runOf);
  const install = runs.indexOf(INSTALL);
  return install !== -1 && runs.indexOf(PREFLIGHT, install + 1) !== -1;
}

/** One problem for each failed check, in a fixed order, as `<check id>: <message>`. */
function workflowProblems(text: string): readonly string[] {
  const lines = yamlLines(text);
  const jobs = entries(under(lines, 'jobs'));
  const uses = usesOf(jobs);
  const overriding = jobs.filter((job) => keysOf(job.nested).includes('permissions'));
  const forbidden = lines.filter((line) => TARGET_TRIGGER.test(line) || line.includes('secrets.'));
  const missing = REQUIRED_ACTIONS.filter((action) => !uses.includes(action));
  const unpinned = uses.filter((value) => !PINNED.test(value));
  const checks: readonly (readonly [string, boolean, string])[] = [
    ['triggers', hasExactTriggers(lines), '"on" must be pull_request and push, branches: [main]'],
    ['permissions', isReadOnly(lines), '"permissions" must be exactly "contents: read"'],
    [
      'job-permissions',
      overriding.length === 0,
      `"permissions" set by job ${overriding.map((job) => job.key).join(', ')}`,
    ],
    ['forbidden', forbidden.length === 0, `forbidden line ${forbidden.join(' | ').trim()}`],
    ['uses-empty', uses.length > 0, 'no "uses" value'],
    ['required-actions', missing.length === 0, `missing ${missing.join(', ')}`],
    ['pinned', unpinned.length === 0, `not pinned to a commit: ${unpinned.join(', ')}`],
    ['gate', hasGate(jobs), `one unconditional job must run "${INSTALL}", then "${PREFLIGHT}"`],
  ];
  return checks.filter(([, holds]) => !holds).map(([id, , message]) => `${id}: ${message}`);
}

/** The first `runs-on` key: a line added before it becomes a key of the gate job. */
const GATE_JOB = /^( *)runs-on:/m;
/** The whole step, from its dash, whose script is the preflight. */
const CHECK_STEP = /^( *)- ((?:.*\n(?!\1- ))*?.*run: pnpm check)$/m;

interface Change {
  readonly change: string;
  readonly from: RegExp;
  readonly to: string;
  readonly ids: readonly string[];
}

const BROKEN_WORKFLOWS: Change[] = [
  {
    change: 'the "contents: read" line turned into a comment',
    from: /^( *)contents: read/m,
    to: '$1# contents: read',
    ids: ['permissions'],
  },
  {
    change: 'the job gets "permissions: write-all"',
    from: GATE_JOB,
    to: '$1permissions: write-all\n$1runs-on:',
    ids: ['job-permissions'],
  },
  {
    change: 'the "branches" of "push" changed from [main] to [\'**\']',
    from: /^( *push:\n *branches: )\[main\]/m,
    to: "$1['**']",
    ids: ['triggers'],
  },
  {
    change: 'a "pull_request_target" trigger added under "on"',
    from: /^on:\n( +)/m,
    to: 'on:\n$1pull_request_target:\n$1  branches: [main]\n$1',
    ids: ['triggers', 'forbidden'],
  },
  {
    change: 'an "env" that reads "secrets.T" added to the job',
    from: GATE_JOB,
    to: '$1env: { T: "${{ secrets.T }}" }\n$1runs-on:',
    ids: ['forbidden'],
  },
  {
    change: 'the checkout commit replaced by the tag "v7"',
    from: /uses: actions\/checkout@[0-9a-f]{40}/,
    to: 'uses: actions/checkout@v7',
    ids: ['required-actions', 'pinned'],
  },
  {
    change: 'the "pnpm install --frozen-lockfile" step moved after the check',
    from: /(run: )pnpm install --frozen-lockfile$([\s\S]*?run: )pnpm check$/m,
    to: '$1pnpm check$2pnpm install --frozen-lockfile',
    ids: ['gate'],
  },
  {
    change: 'the "pnpm check" step given "if: false"',
    from: CHECK_STEP,
    to: '$1- if: false\n$1  $2',
    ids: ['gate'],
  },
  {
    change: 'the gate job given "if: false", so the job is skipped',
    from: GATE_JOB,
    to: '$1if: false\n$1runs-on:',
    ids: ['gate'],
  },
  {
    change: 'the "pnpm check" step given "continue-on-error: true"',
    from: CHECK_STEP,
    to: '$1- continue-on-error: true\n$1  $2',
    ids: ['gate'],
  },
  {
    change: 'the gate job given "continue-on-error: true"',
    from: GATE_JOB,
    to: '$1continue-on-error: true\n$1runs-on:',
    ids: ['gate'],
  },
  {
    change: 'the "push" event given a "paths" filter',
    from: /^( *push:\n)( *)branches:/m,
    to: "$1$2paths: ['docs/**']\n$2branches:",
    ids: ['triggers'],
  },
  {
    change: 'the "pull_request" event given a "paths-ignore" filter',
    from: /^( *pull_request:\n)( *)branches:/m,
    to: "$1$2paths-ignore: ['**.md']\n$2branches:",
    ids: ['triggers'],
  },
  {
    change: 'the gate job given "needs", so a skipped job could skip it',
    from: GATE_JOB,
    to: '$1needs: setup\n$1runs-on:',
    ids: ['gate'],
  },
  {
    change: 'a second job added next to the gate job',
    from: /^jobs:\n( +)/m,
    to: 'jobs:\n$1second:\n$1  runs-on: ubuntu-24.04\n$1  steps:\n$1    - run: echo second\n$1',
    ids: ['gate'],
  },
  {
    change: 'each "uses" line moved into a "run" heredoc that only prints it',
    from: /^( *)(- )?uses: *(.*)$/gm,
    to: '$1$2run: |\n$1    cat <<EOF\n$1    uses: $3\n$1    EOF',
    ids: ['uses-empty', 'required-actions'],
  },
];

afterAll(() => {
  for (const directory of created) rmSync(directory, { recursive: true, force: true });
});

describe('website bootstrap', () => {
  it('[WS-01] the site config names the domain and mounts Starlight (valid)', async () => {
    const loaded: unknown = await import(CONFIG);
    const config = property(loaded, 'default');
    const integrations = property(config, 'integrations');
    const names = Array.isArray(integrations)
      ? integrations.map((integration: unknown) => property(integration, 'name'))
      : [];
    expect(property(config, 'site')).toBe(SITE);
    expect(names.filter((name) => name === STARLIGHT)).toHaveLength(1);
  });

  it('[WS-02] the site builds a home page, a 404 page and a sitemap (valid)', async () => {
    const outDir = tempDir();
    await buildSite(ROOT, outDir);
    const home = readFileSync(path.join(outDir, 'index.html'), 'utf8');
    expect(/<title>([^<]*)<\/title>/.exec(home)?.[1]).toContain('better-effect');
    expect(existsSync(path.join(outDir, '404.html'))).toBe(true);
    expect(existsSync(path.join(outDir, 'sitemap-index.xml'))).toBe(true);
  });

  it('[WS-03] a page without a title fails the build (exceptional)', async () => {
    const copy = tempDir();
    copyProject(copy);
    writeFileSync(path.join(copy, 'src/content/docs/broken.md'), BROKEN_PAGE);
    const message = await buildFailure(copy, path.join(copy, 'dist'));
    expect(message).toContain('broken');
    expect(message).toContain('title');
  });

  it('[WS-04] the manifest pins the toolchain and defines the preflight (valid)', () => {
    const manifest: unknown = JSON.parse(readText('package.json'));
    const scripts = property(manifest, 'scripts');
    const dependencies = property(manifest, 'devDependencies');
    const versions: [string, unknown][] = isRecord(dependencies)
      ? Object.entries(dependencies)
      : [];
    expect(property(manifest, 'private')).toBe(true);
    expect(property(manifest, 'type')).toBe('module');
    expect(property(manifest, 'packageManager')).toBe('pnpm@12.6.0');
    expect(property(property(manifest, 'engines'), 'node')).toBe('>=24');
    expect(GATE_SCRIPTS.filter((name) => typeof property(scripts, name) !== 'string')).toEqual([]);
    expect(property(scripts, 'check')).toBe(
      GATE_SCRIPTS.map((name) => `pnpm ${name}`).join(' && '),
    );
    expect(versions.length).toBeGreaterThan(0);
    expect(
      versions.filter(([, version]) => typeof version !== 'string' || !EXACT_VERSION.test(version)),
    ).toEqual([]);
  });

  it('[WS-05] the rules file names the process, the preflight and the content rules (valid)', () => {
    const rules = readText('AGENTS.md');
    const blocks = markdownBlocks(rules);
    for (const link of RULE_LINKS) expect(rules).toContain(link);
    expect(
      blocks.some((block) => block.includes(`\`${PREFLIGHT}\``) && /preflight/i.test(block)),
    ).toBe(true);
    expect(rules).toContain(EFFECT_NOTE);
    expect(rules.replace(/\s+/g, ' ')).toMatch(NO_OPERATOR);
    expect(
      blocks.some(
        (block) => block.includes(PR_START) && /PR body/i.test(block) && /start/i.test(block),
      ),
    ).toBe(true);
    expect(lineCount(rules)).toBeLessThan(MAX_RULE_LINES);
    expect(readText('CLAUDE.md')).toBe('@AGENTS.md\n');
  });

  it('[WS-06] the CI workflow always runs the preflight with a read-only token (valid)', () => {
    expect(workflowProblems(readText(WORKFLOW_FILE))).toEqual([]);
  });

  it.each(BROKEN_WORKFLOWS)(
    '[WS-07] a broken workflow is refused (invalid): $change',
    ({ from, to, ids }) => {
      const original = readText(WORKFLOW_FILE);
      const mutated = original.replace(from, to);
      expect(mutated).not.toBe(original);
      expect(workflowProblems(mutated).map((problem) => problem.split(':')[0])).toEqual(ids);
    },
  );
});
