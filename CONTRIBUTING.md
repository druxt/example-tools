# Contributing

Thanks for helping. Every Druxt example site has this package around it, so a
change here shows on all of them.

## Getting set up

```bash
npm install
```

That installs dependencies and enables the git hooks. It leaves hooks you already
have alone, and says so. In that case, or if you skipped install scripts, run
`npm run hooks:install` by hand, or the hooks stay on disk doing nothing.

The toolchain is pinned in `.mise.toml`. With [mise](https://mise.jdx.dev)
installed, `mise install` gives you the same Node the pipeline uses.

## Branches

Each release line has a branch, such as `1.0.x`, which is the current one. There
is no `main`. Branch from the release branch and open your pull request against
it.

## Before you push

```bash
npm run lint     # every check except prose, which needs Vale installed
npm test         # jest, with the coverage floor enforced
npm run build    # siroc, to dist/
```

The pre-commit hook runs the first two. Prose is separate:

```bash
npm run lint:prose:install   # once
npm run lint:prose
```

The browser tests need the example set up. [example/README.md](example/README.md)
has how to run it. Its backend needs PHP 8.3 or later, and Composer.

```bash
npm run example:setup   # once
npm run test:e2e
```

## Commits and pull requests

[Conventional Commits](https://www.conventionalcommits.org), and the same for
the pull request title. This repository squash-merges, so the title becomes the
commit subject.

The title is checked with the number GitHub adds to it. To check one before you
open the pull request:

```bash
MERGE_REQUEST_TITLE="fix: a title to check" MERGE_REQUEST_NUMBER=12 \
  npm run lint:title
```

No commit, description or tracked file credits an AI tool as author, co-author
or generator.

## Changesets

A change to the package needs a changeset. One to the tooling alone doesn't:

```bash
npm run changeset
```

Commit the file it writes with your change. The versions are alphas for now, and
[RELEASING.md](RELEASING.md) has how one gets to npm.

## Coverage

`jest.config.js` has a coverage floor, from what the tests reach today. Raise it
when coverage improves. If a change drops coverage, the change needs a test.

## What not to put in a file

This repository is public. Nothing that only resolves on a private network may
reach a tracked file, whether as a URL, in a comment or in a lock file.
`npm run lint:private` checks this. When you need to cite something internal,
describe it without the URL, or point at a public equivalent.
