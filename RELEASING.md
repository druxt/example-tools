# Releasing

`@druxt/example-tools` publishes to npm from
[`release.yml`](.github/workflows/release.yml). Nobody runs `npm publish` by
hand, except once for the first version. Publishing is off until the
[one-time setup](#one-time-setup) is done.

| Channel     | npm dist-tag | Version                | When it publishes                                   |
| ----------- | ------------ | ---------------------- | --------------------------------------------------- |
| Development | `dev`        | `1.0.0-dev.<date>`     | A push to a release branch that changes a changeset |
| Alpha       | `next`       | `1.0.0-alpha.<number>` | The pull request that versions the package merges   |
| Stable      | `latest`     | `1.0.0`                | The same, after prerelease mode ends                |

A release branch ends in `.x`. The current one is `1.0.x`, and `baseBranch` in
`.changeset/config.json` names it.

## Changesets

`npm run changeset` records a change, and which part of the version it moves.
Write the summary as a conventional commit subject.
`.changeset/changelog.cjs` makes it a changelog sentence, with a link to the
commit. A pull request that changes the package needs one. One that changes only
the tooling doesn't.

## Development versions

A push to `1.0.x` that adds or edits a changeset cuts a snapshot. It has every
change that no alpha has yet. Nothing is committed, and no git tag is made. An
edit to a changeset that an alpha has cuts none, so give a new change a new
changeset.

```bash
npm install --save-exact @druxt/example-tools@dev
```

## Alphas

`.changeset/pre.json` puts changesets in prerelease mode, with the tag `alpha`.

1. Merge pull requests with changesets.
2. The workflow opens a pull request, `chore(release): version packages (alpha)`,
   and keeps it up to date.
3. Merge that pull request when an alpha is ready. That is the release decision.
4. The push that follows publishes the version under `next`, tags it, and
   creates a GitHub Release marked as a pre-release.

The first alpha is `1.0.0-alpha.0`, and each one after it adds one to the
number.

```bash
npm install --save-exact @druxt/example-tools@next
```

Name a prerelease exactly, as `--save-exact` does. The range `^1.0.0-alpha.0`
also takes a development version, because `dev` sorts after `alpha`.

A changeset keeps its file after an alpha has it, and `pre.json` lists it. The
first stable version needs every one of them, so don't delete them.

## The first stable version

Run `npx changeset pre exit` on a branch, and merge the change it makes to
`.changeset/pre.json`. The version pull request then has `1.0.0`. Merging it
publishes to `latest`.

## The checks before a publish

`npm run release:check` refuses:

- a dependency that resolves only on the author's machine
- a version npm already has
- a version that isn't above the highest stable one npm has in the same major.
  A prerelease is compared by its numbers alone, never with another prerelease
- a `files` entry the build didn't fill

Building and publishing are separate jobs. The first builds and packs the
package with no way to reach npm. The second has that right, and runs nothing
from the repository. It publishes the packed tarball.

A pull request that changes the release tooling runs the first job as a
rehearsal, and attaches the tarball to the run. With no changeset pending it packs
the version as it is, and doesn't compare that with npm.

## Running a release again

Rerun **all** jobs, not only the failed one. The `pack` job chooses the
dist-tag, so a rerun of the failed job alone keeps the old choice.

A rerun can't publish an alpha once a newer one of the same major has its tag. It
stops. Check that the newer alpha has the same changes: one from another release
branch may not. Once a newer major has `next`, an older one uses its own tag, such
as `next-1`.

A version is released once npm has it and its GitHub Release exists. If a run
stops between the two, the rerun skips the publish and creates the Release.

## One-time setup

Publishing uses npm trusted publishing, so there is no npm token to store. Until
the setup is done, the workflow stops after packing.

1. **Publish the first version by hand.** A package that isn't on npm can't have
   a trusted publisher. Download the `dev-package` artifact from a run of the
   Release workflow on `1.0.x`, and publish the tarball in it, as a member of
   the `druxt` organization on npm:

   ```bash
   npm publish ./druxt-example-tools-<version>.tgz --tag dev --access public
   ```

   GitHub keeps the artifact for seven days. If it is gone, rerun all jobs of
   an earlier run that had it. With no such run, pack one yourself from a clean
   checkout of `1.0.x`: `npm ci`, `npm run build`, then `npm pack`. Check
   the version in the tarball's name. If it is an alpha, publish it with
   `--tag next`, and the next changeset brings the first `dev` version. If it is
   `0.0.0`, don't publish it. Merge the version pull request first, and pack
   again.

   npm gives the first version of a package the `latest` tag too, whatever
   `--tag` says. After the first alpha, move it:

   ```bash
   npm dist-tag add @druxt/example-tools@1.0.0-alpha.0 latest
   ```

2. **Name the trusted publisher.** On npm, open the package, then **Settings**,
   then **Trusted publisher**. Choose GitHub Actions, and enter the organization
   `druxt`, the repository `example-tools` and the workflow `release.yml`. Leave
   the environment empty, because the `dev` job has none. Under **Allowed
   actions**, tick **Allow npm publish**.
3. **Create the `release` environment** under the repository's **Settings**,
   then **Environments**. Add the people who cut releases as required reviewers,
   and allow the branch pattern `*.x` alone. Without a reviewer, nothing pauses
   before a publish.
4. **Give the workflow a GitHub App.** It needs read and write access to
   **Contents** and **Pull requests**, on this repository. Store its ID as the
   variable `RELEASE_APP_ID`, and its private key as the secret
   `RELEASE_APP_PRIVATE_KEY`. GitHub doesn't run checks on a pull request opened
   with the workflow's own token, so without the App the version pull request
   has none.
5. **Turn publishing on.** Set the repository variable `NPM_PUBLISH` to `true`.
