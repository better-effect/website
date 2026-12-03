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
