# Releasing

Releases are published to npm as [`cainary`](https://www.npmjs.com/package/cainary). Only the maintainer publishes.

## Every release

1. In `CHANGELOG.md`, move the entries under "Unreleased" into a new section `## [X.Y.Z] - YYYY-MM-DD`, and add the comparison link at the bottom.
2. Set the version: `npm version X.Y.Z --no-git-tag-version`, then commit both files in a pull request and merge it.
3. On GitHub, create a release with the tag `vX.Y.Z` on `main` and paste the changelog section as the notes. Publishing the release starts the [Release workflow](../.github/workflows/release.yml), which runs the full check and publishes to npm with provenance.

The workflow refuses to publish when the tag does not match the version in `package.json`.

## First release only (v0.1.0)

npm trusted publishing is configured per package, so the package has to exist before the workflow can publish it.

1. Create an npm account with two-factor authentication, if you do not have one.
2. From a clean clone of `main`, run:

   ```sh
   npm ci
   npm run check
   npm publish --access public
   ```

   `npm run check` builds `dist`. Confirm the 2FA prompt.

3. On npmjs.com, open the `cainary` package, go to **Settings → Trusted publishing**, and add GitHub Actions with organization or user `AnatolyGusakovsky`, repository `cainary` and workflow `release.yml`. Then, under **Publishing access**, choose to require two-factor authentication and disallow tokens.
4. Create the GitHub release `v0.1.0` for the record. The workflow will fail at `npm publish` because the version already exists, which is expected for this one release only.

## Before announcing a release

- Install it in a fresh Playwright project: `npm install -D cainary`, then run one `reliably` test and `cainary/reporter`.
- Check the package page shows the README and, from the second release on, the provenance badge.
