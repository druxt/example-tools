# Agent instructions

`@druxt/example-tools`: the parts that the Druxt example sites share, as a Nuxt
2 module.

## Rules

- **This repository is public.** Nothing that resolves only on a private
  network may reach a tracked file: no internal URLs, hostnames, repository
  names or issue links, in any file, comments and lock files included.
  `npm run lint:private` enforces the URL-shaped half and runs in the pipeline.
  It cannot catch an internal name written as prose, so that part is on you.
- **Conventional Commits**, and the same for pull request and merge request
  titles. This repository squash-merges, so the title becomes the commit
  subject, and a prose title breaks the next push to the target branch. Keep a
  title near 60 characters, because GitHub adds the number to it.
- **The coverage floor in `jest.config.js` goes up, never down.** If a change
  drops coverage, the change needs a test.
- **No AI tool is credited.** No co-author trailer naming an assistant, no
  generated-with footer, no session link, in commits, descriptions or tracked
  files. The work is the author's. The commit-msg hook rejects it locally, and
  the pipeline checks the rest.
- **Prose is linted with Vale.** It covers the markdown a change touches, its
  commit messages and the description. Run `npm run lint:prose:install` once,
  then `npm run lint:prose`.
- **Never point an `exports` entry outside `dist/`,** except for
  `./package.json`. The entry names where siroc writes, so one aimed at a file
  in the repository overwrites that file.
- **A change to the package needs a changeset.** `npm run changeset` writes one,
  and `RELEASING.md` has what happens to it. Never publish by hand, and never
  delete `.changeset/pre.json` or a changeset it lists.
- **Never make a visual baseline locally.** Use the manual `visual:update` job on
  GitLab. Chromium draws differently on ARM, so a baseline from there fails for
  everyone else.
- **Both pipelines run the same checks.** A job added to
  `.github/workflows/ci.yml` goes in `.gitlab-ci.yml` too, and the other way.
  The visual comparison is the exception: it runs on GitLab only, because its
  baselines come from that runner and GitHub's draws differently.

## Druxt docs

Read the Druxt docs rather than relying on memory. The MCP server at
`https://druxtjs.org/mcp` is configured here for Claude Code, VS Code, Cursor
and OpenCode. Where a tool has no MCP support, use
`https://druxtjs.org/llms.txt`.

## Layout

| Path                  | Purpose                                                              |
| --------------------- | -------------------------------------------------------------------- |
| `src/index.js`        | The Nuxt module                                                      |
| `src/components/`     | What an example puts in its pages, as Druxt modules                  |
| `src/runtime/`        | The tools in the page, with their words and the request log          |
| `src/runtime/layer/`  | What is drawn when a visitor asks for it, loaded then                |
| `src/assets/`         | The stylesheet                                                       |
| `src/server/`         | What the module uses while Nuxt starts, builds and serves            |
| `src/start/`          | What an example's `npm run dev` runs. Plain Node, copied to `dist/`  |
| `templates/`          | The Nuxt plugin, which Nuxt fills in                                 |
| `loader.js`           | The webpack loader that gives a component the name of its file       |
| `docs/`               | The documentation, a page for each part                              |
| `docs-site/`          | The site that draws the README and `docs/` for GitHub Pages          |
| `test/`               | Unit tests, in the layout of `src/`                                  |
| `test/e2e/`           | Playwright, on the example. `npm test` doesn't run it                |
| `example/`            | A Drupal 11 on SQLite, and a Nuxt application that loads the package |
| `.devcontainer/`      | A container with the example set up                                  |
| `test/pack-check.cjs` | Loads the package from its tarball, in the build jobs                |
| `.changeset/`         | Changes that no stable release has yet, and the changelog's format   |
| `scripts/`            | Repository tooling, which the package doesn't have                   |
| `.githooks/`          | Committed hooks, enabled by `npm install`                            |
| `.gitlab/scripts/`    | Checks that both pipelines run                                       |

## Commands

```bash
npm install          # dependencies, and enables the git hooks
npm run build        # siroc, and a copy of the styles and src/start, to dist/
npm test             # jest, coverage floor enforced
npm run lint         # every linter except prose
npm run lint:prose   # Vale, after `npm run lint:prose:install`
npm run changeset    # records a change for the changelog and the version
npm run example:setup  # the example's Drupal backend, then its dependencies
npm run example:dev    # the example on http://localhost:3000
npm run test:e2e       # Playwright against the example, with its backend up
```

## Toolchain

Pinned in `.mise.toml`. Node is held at 16.20.1, the oldest version the package
supports, and the lint tooling at versions that still run there. A bump to
either is a planned change, so Renovate doesn't offer it. The unit tests run on
Node 22 as well, and on the first Druxt version of each part of the peer range.
