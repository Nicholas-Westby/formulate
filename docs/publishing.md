# Publishing Formulate

This guide is for you, the maintainer. It takes you from a finished `v5/main` branch to Formulate on NuGet, the Umbraco Marketplace and formulate.rocks. A release starts when you push a tag. The rest of this guide is yours to do.

## Contents

- [What gets published](#what-gets-published)
- [One-time setup](#one-time-setup)
- [Make a release](#make-a-release)
- [Prereleases](#prereleases)
- [Publish by hand](#publish-by-hand)
- [Umbraco Marketplace](#umbraco-marketplace)
- [Old packages](#old-packages)
- [The website](#the-website)
- [If something goes wrong](#if-something-goes-wrong)

## What gets published

Eight packages, all at the same version, all from this repository:

| Package ID | Notes |
| --- | --- |
| `Umbraco.Community.Formulate` | The one people install. Carries the `umbraco-marketplace` tag. |
| `Umbraco.Community.Formulate.Core` | |
| `Umbraco.Community.Formulate.Web` | |
| `Umbraco.Community.Formulate.BackOffice` | |
| `Umbraco.Community.Formulate.Extensions.PlainJavaScriptTemplate` | |
| `Umbraco.Community.Formulate.Extensions.SendEmail` | |
| `Umbraco.Community.Formulate.Extensions.SendData` | |
| `Umbraco.Community.Formulate.Extensions.StoreData` | |

The IDs come from `src/Directory.Build.props` (`Umbraco.Community.` plus the project name). The old IDs `Formulate`, `Formulate.Binaries` and `Formulate.Deploy` belong to the NuGet account that published Formulate 3, and `Formulate.Core` belongs to an unrelated account. That is why Formulate 5 has new IDs.

`VersionPrefix` in `src/Directory.Build.props` is the version being worked on, the next one to release. CI's packs add a label to it, such as `-ci.42.1`, and so do `npm run pack:local` and `npm run test:packages` in `tests/e2e`, such as `-local.g1a2b3c4`. A plain `dotnet pack` gives the bare version, such as `5.1.0`: keep that package out of any feed a site restores from, since NuGet keeps the first copy of a version it sees and the real release would never replace it. A release packs with its tag's version (see below). `Umbraco.Community.Formulate` depends on Umbraco `[17.8.2, 20.0.0)`, the versions sites may run (`UmbracoSupportedRange`). It depends on `Umbraco.Cms` as well as `Umbraco.Cms.Core`, so NuGet refuses to install it on a site below 17.8.2 (a downgrade, NU1605) instead of raising only some of the site's Umbraco packages. The other packages are built against Umbraco 17.7.2 and depend on `[17.7.2, 20.0.0)` (`UmbracoCompileRange`), because Umbraco 18.0.0 to 18.3.0 ship an older NPoco than 17.8.2. Both ranges are set in `src/Directory.Build.props`.

## One-time setup

### 1. Put the repository where it belongs

These were done for 5.0.0. They are here in case the repository is ever set up again.

1. Push the branches: `git push origin v5/main`.
2. On GitHub, open the repository's Settings, then Branches, and make `v5/main` the default branch. Visitors see its README, and the release workflow only accepts tags on `v5/main`.
3. Turn on Issues. GitHub turns Issues off on forks. Open Settings, then General, then Features, and tick Issues. The README, the NuGet page and the Marketplace file send people to the issue tracker.
4. Allow GitHub Actions. Forks start with workflows turned off. Open the Actions tab and choose to enable workflows. Then open Settings, then Actions, then General, and check that Actions are allowed. CI and the release workflow do nothing until you do this.
5. Check CI. Open the Actions tab and confirm that the CI workflow runs on `v5/main` and passes.
6. Fill in the About box. On the repository's home page, choose the gear beside About. Set the website to `https://www.formulate.rocks/` and add the topics `umbraco`, `umbraco-cms`, `forms`, `form-builder` and `formulate`.

The repository is a fork of an archived repository, and GitHub's search leaves forks out unless asked. To be found by search, take it out of the fork network: Settings, then General, then Danger Zone, then "Leave fork network". GitHub's page on [detaching a fork](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/detaching-a-fork) says this is permanent and keeps the git history, but the repository loses its issues, pull requests, wikis, stars, watchers, comments and other metadata. Save the releases' notes and packages first, since a release is GitHub data, not git data. GitHub Support can detach it instead and keep the issues and pull request history, so ask Support once the repository has issues worth keeping.

### 2. Create a NuGet API key

1. Sign in to [nuget.org](https://www.nuget.org/) with the account you will publish from. 5.0.0 was pushed with the Formulate Pro account, so its packages list "Formulate-Pro" as their owner. See [The owner on NuGet](#the-owner-on-nuget) to show a name that reads as the project.
2. Open the account menu and choose API Keys, then Create.
3. Give it a name such as `formulate-release`.
4. Set Select Scopes to "Push", and choose "Push new packages and package versions".
5. Under Select Packages, set Glob Pattern to `Umbraco.Community.Formulate*`. This limits the key to the Formulate packages, so a leaked key cannot touch your other packages.
6. Set an expiry. The longest NuGet allows is one year. Put a reminder in your calendar, because a release will fail on an expired key.
7. Create the key and copy it. NuGet shows it only once.

A glob key that matches only packages that do not exist yet works for the first push. NuGet creates the packages under your account when they are first pushed.

#### The owner on NuGet

NuGet sets a package's owners on the package, not by the key that pushes it. To show an organization instead of "Formulate-Pro":

1. On nuget.org, create an organization (account menu, then Add new organization), for example "Formulate", with your account as its administrator.
2. On each of the eight packages, choose Manage package, then Owners, and add the organization. Once it has accepted, remove Formulate-Pro. Keep Formulate-Pro as the owner of `Formulate.Pro` (see [Old packages](#old-packages)).
3. Create a new API key for the organization, as above, and put it in the `NUGET_API_KEY` secret. A key for the old owner is refused once that owner is gone.
4. Push a prerelease (see [Prereleases](#prereleases)) to check the new key before the next release.

### 3. Give the key to GitHub

1. In the repository, open Settings, then Secrets and variables, then Actions.
2. Choose New repository secret.
3. Name it `NUGET_API_KEY` (exactly) and paste the key.

Only the publish job of `release.yml` reads the secret. The jobs that run the repository's code, CI's among them, have a read-only token and no secret.

### 4. Optional: reserve the ID prefix

NuGet can reserve a prefix, so that nobody else can publish packages whose IDs start with it, and so that your packages show a reserved mark. You may ask for `Umbraco.Community.Formulate`.

- It is optional. Without it, the packages still publish, but another account could publish an ID such as `Umbraco.Community.Formulate.Fake`.
- It is a request that NuGet's staff review. They may decline it. Their rules say a prefix should match the owner's identity or product.
- Other accounts already use `Umbraco.Community.`, so you cannot reserve that whole prefix. A prefix is the start of an ID, so `Umbraco.Community.Formulate` also covers the sub-packages.
- There is no form for it on nuget.org. Send an email to account@nuget.org with your display name on nuget.org and the prefix you want to reserve. Read NuGet's page on [ID prefix reservation](https://learn.microsoft.com/nuget/nuget-org/id-prefix-reservation) first.

Do this after the first release, so the prefix is in use when NuGet looks at it.

## Make a release

A release is a tag. The tag is the version. `release.yml` does the rest, and publishes nothing unless every check passes.

1. Check that `v5/main` is green. Open the Actions tab and look at the latest CI run on `v5/main`. It builds and runs the .NET tests on Linux and Windows, runs the client tests, runs the Store Data migration on SQL Server, checks compatibility with Umbraco 17.8.2, 18.0.0, 18.3.2 and 19.0.0-rc2, packs, and runs the browser tests on those packages on the same four versions. The release runs all of this again on the tagged commit, so a red run here only means a release that will stop. To run the browser tests on packages from your own checkout, run `npm run test:packages` in `tests/e2e` (see the [README](../README.md#running-the-tests)).
2. Update `CHANGELOG.md`. The version's section (`## 5.1.0`) becomes the release's notes on GitHub, so check it reads well on its own. Replace its "Not released yet." line with the date, such as "Released 2026-12-15.". The release stops if the section is missing or still says "Not released yet.". Commit and push to `v5/main`.
3. Make sure your local checkout is the commit you mean to release:

   ```
   git switch v5/main
   git pull
   git log -1
   ```

4. Create the tag and push it:

   ```
   git tag v5.1.0
   git push origin v5.1.0
   ```

5. Open the Actions tab and watch the Release workflow. It takes about as long as a CI run. It does these things:
   - Checks that the tagged commit is on `v5/main`, reads the version from the tag (`v5.1.0` becomes `5.1.0`; the tag must look like `v5.1.0` or `v5.1.0-rc.1`), and writes the release's notes from `CHANGELOG.md` (`.github/scripts/release-notes.mjs`). If any of these fails, it stops in a few seconds and says why.
   - Runs every CI job (`ci.yml`) on the tagged commit. CI's pack job packs all eight packages with the release's version, and the browser tests run on those packages. Each pack checks what it packed: the back office's version, and that each browser file is in the package once.
   - Only when all of that has passed, in a job that runs none of the repository's code, checks that it has the eight packages of that version, pushes them to NuGet with `NUGET_API_KEY` and creates a GitHub release with the packages attached and the notes from `CHANGELOG.md`. These are the packages the browser tests ran on. Relative links in the notes become links to the tagged files on GitHub.
6. When it finishes, check [nuget.org/packages/Umbraco.Community.Formulate](https://www.nuget.org/packages/Umbraco.Community.Formulate). New versions take a few minutes to be indexed and to pass NuGet's validation.
7. Start the next version on `v5/main`: add its section at the top of `CHANGELOG.md`, with "Not released yet.", and set `VersionPrefix` in `src/Directory.Build.props` to it.

If the release stops before the publish job, nothing was published: fix the problem on `v5/main`, delete the tag (`git push origin :refs/tags/v5.1.0`, then `git tag -d v5.1.0`) and tag the fixed commit.

If only the publish job failed, such as when NuGet was down, try "Re-run failed jobs" first, which doesn't pack again. If its download step finds no packages, use "Re-run all jobs": CI packs and tests the packages again. Either way, the publish job checks that it has all eight packages before it pushes any. The push uses `--skip-duplicate`, so versions already on NuGet are skipped and the rest are pushed. If the GitHub release already exists, the step that creates it fails, which is harmless. NuGet never accepts the same version twice, so to fix a bad release, publish the next version.

To see the notes a version would get, run `node .github/scripts/release-notes.mjs 5.1.0 v5.1.0 Nicholas-Westby/formulate` in the repository's root folder.

## Prereleases

A tag with a suffix, such as `v5.1.0-rc.1`, builds `5.1.0-rc.1`. NuGet marks it as a prerelease, and the GitHub release is marked as one too. People find it only when they ask for prereleases (`dotnet add package Umbraco.Community.Formulate --prerelease`, or the prerelease box in Visual Studio).

A prerelease's notes come from its own section (`## 5.1.0-rc.1`) if `CHANGELOG.md` has one, or else from its version's (`## 5.1.0`), which may still say "Not released yet." (that line is left out).

Use a prerelease to try a change to the release process, or a new NuGet key. A prerelease is published to NuGet like any release. Prerelease versions can never be removed from NuGet, only unlisted, so use a suffix such as `-rc.1`, not `-test`.

Advise people to use the latest Umbraco 17.x. The README says so.

## Publish by hand

Use this only if GitHub Actions is not available.

1. Pack:

   ```
   DOTNET_CLI_TELEMETRY_OPTOUT=1 dotnet pack src/Formulate.sln -c Release -p:Version=5.1.0 -o artifacts/packages
   ```

2. Push, with your key in the `NUGET_API_KEY` environment variable:

   ```
   DOTNET_CLI_TELEMETRY_OPTOUT=1 dotnet nuget push "artifacts/packages/*.nupkg" --api-key "$NUGET_API_KEY" --source https://api.nuget.org/v3/index.json --skip-duplicate
   ```

3. Create the tag and the GitHub release yourself. `node .github/scripts/release-notes.mjs 5.1.0 v5.1.0 Nicholas-Westby/formulate > notes.md` writes its notes, for `gh release create v5.1.0 artifacts/packages/*.nupkg --notes-file notes.md --title "Formulate 5.1.0"`.

Packing needs Node.js 24, because `dotnet pack` builds both TypeScript clients.

## Umbraco Marketplace

The Umbraco Marketplace lists a package when its NuGet package carries the tag `umbraco-marketplace` and depends on an Umbraco package. Formulate meets both. Only the main package has the tag, so only it is listed. The `Umbraco.Community.Formulate` meta package depends on `Umbraco.Cms.Core` and `Umbraco.Cms` directly, both with the supported range, so the Marketplace can read the supported Umbraco versions from the dependency range.

1. The Marketplace scans NuGet for newly tagged packages every 24 hours at 04:00 UTC. Known packages refresh every 2 hours. Wait for the first scan, or trigger one by hand. Send a `POST` to `https://functions.marketplace.umbraco.com/api/InitiateSinglePackageSyncFunction` with the header `Content-Type: application/json` and the body `{"PackageId": "Umbraco.Community.Formulate"}`. Umbraco limits this to one request a minute per package.
2. The listing's details come from `umbraco-marketplace.json`. It has the title, description, category, license, tags, author and screenshots. Anything it leaves out falls back to the NuGet package's data.
3. The Marketplace reads the file from the folder the package's project URL points to. Formulate's project URL is `https://www.formulate.rocks/`, so it reads `https://www.formulate.rocks/umbraco-marketplace.json`, which is the root of the `gh-pages` branch. The copy in the root of the repository is the one you edit. Copy it to the root of `gh-pages` after each change.
4. Check the file at [marketplace.umbraco.com/validate](https://marketplace.umbraco.com/validate).
5. The screenshots are images on the website, in `images/v5/` on `gh-pages`. Each is an object with an `ImageUrl` and a `Caption` in the `Screenshots` field. The website serves the images, so push `gh-pages` before or with a change to the file that adds one.

Keep the repository copy and the website copy the same. The schema is documented at [docs.umbraco.com](https://docs.umbraco.com/umbraco-dxp/marketplace/listing-your-package).

Formulate 5 is listed at [marketplace.umbraco.com/package/umbraco.community.formulate](https://marketplace.umbraco.com/package/umbraco.community.formulate).

## Old packages

The old packages (`Formulate`, `Formulate.Binaries`, `Formulate.Deploy`) belong to the NuGet account that published Formulate 3, and you do not have access to it, so you cannot deprecate them yourself. With their downloads, they come before Formulate 5 in NuGet's search for "formulate". Ask that account's owner to deprecate them (reason "Legacy", alternative `Umbraco.Community.Formulate`), or to add you as a co-owner so you can. Say that Formulate 3 is still the version for Umbraco 8, so its users are not sent to a package they cannot use. Deprecating does not stop Umbraco 8 sites installing or restoring it. If nobody answers, NuGet Support (the Contact link at the foot of nuget.org) is the fallback. The README tells people to use `Umbraco.Community.Formulate` instead.

Only the main package carries the `formulate` tag, and the other seven say in their description that they are parts of it, so a search leads to the one to install.

`Formulate.Pro` is yours. Formulate Pro is now part of Formulate. To tell its users:

1. Sign in to nuget.org with the account that owns `Formulate.Pro`.
2. Open the package's page and choose Manage package, then Deprecation.
3. Tick "Legacy" and every version.
4. In "Suggested alternatives", enter the package `Umbraco.Community.Formulate`.
5. In the message, say that Formulate Pro is now part of Formulate 5. Designed Email and the Basic theme come with `Umbraco.Community.Formulate`.
6. Save.

`Umbraco.Community.Formulate` 5.0.0 is on NuGet, so the suggested alternative exists, and this can be done now.

## The website

formulate.rocks is a Jekyll site: the `gh-pages` branch of `Nicholas-Westby/formulate`, served by GitHub Pages. To change it, commit to `gh-pages` and push. GitHub builds and publishes it in a minute or two.

How it is set up:

- **Pages settings.** In the repository's Settings, then Pages: "Deploy from a branch", branch `gh-pages`, folder `/ (root)`, custom domain `www.formulate.rocks`, and "Enforce HTTPS" ticked. GitHub sends visitors of `formulate.rocks` to `www.formulate.rocks`.
- **The `CNAME` file** on `gh-pages` holds `www.formulate.rocks`. The Pages settings page writes it when the custom domain is set, so pull `gh-pages` after changing the domain there.
- **DNS**, at GoDaddy (Domain Portfolio, `formulate.rocks`, then DNS):

  | Type | Name | Value |
  | --- | --- | --- |
  | CNAME | `www` | `nicholas-westby.github.io` |
  | A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (one record each) |
  | AAAA | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` (one record each) |
  | MX, TXT | `@` | GoDaddy's email records and a Google verification record. Leave them as they are. |

  There is no domain forwarding rule at GoDaddy: it would own the `@` A records.
- **The Marketplace file**, `umbraco-marketplace.json`, is in the root of `gh-pages` (see [Umbraco Marketplace](#umbraco-marketplace)).

### The certificate for formulate.rocks

GitHub gives the site one certificate for both `www.formulate.rocks` and `formulate.rocks`, but only if both pointed to GitHub when it made the certificate. If `https://formulate.rocks` shows a certificate for `*.github.io` (a browser privacy error), while `https://www.formulate.rocks` works, the certificate covers `www` only. Check with:

```
echo | openssl s_client -connect formulate.rocks:443 -servername formulate.rocks 2>/dev/null | openssl x509 -noout -subject -ext subjectAltName
```

To get a new one, open the Pages settings, remove the custom domain and save, then enter `www.formulate.rocks` again and save. Wait for "DNS check successful" and tick "Enforce HTTPS" again. The certificate can take up to an hour. While the domain is removed, the site and `umbraco-marketplace.json` are not served at `www.formulate.rocks`, so avoid 04:00 UTC, when the Marketplace scans. Afterwards, pull `gh-pages` and check that `CNAME` still says `www.formulate.rocks`.

### If the domain has to be claimed again

If GitHub ever says the domain is taken (another account's GitHub Pages site served it first), verify it for your account: open your account's Settings, then Pages, then "Add a domain", enter `formulate.rocks`, add the TXT record GitHub shows at GoDaddy, and press Verify. Then set the custom domain on the repository again. If another account has verified the domain, ask its owner to remove it, or ask GitHub Support to release it, showing that you control the domain with a DNS TXT record.

## If something goes wrong

| Problem | What to do |
| --- | --- |
| The Release workflow says the commit is not on `v5/main`. | Merge or push the commit to `v5/main`. Delete the tag (`git push origin :refs/tags/v5.1.0`, then `git tag -d v5.1.0`) and tag again. |
| The tag is not a version. | The tag must look like `v5.1.0` or `v5.1.0-rc.1`. Delete it and tag again. |
| The release stops at "Write the release notes from CHANGELOG.md". | `CHANGELOG.md` has no section for the version, or its section still says "Not released yet.". Fix it on `v5/main`, delete the tag and tag again. |
| A CI job fails in the release. | Nothing was published. Fix it on `v5/main`, delete the tag and tag the fixed commit. If the failure was a fluke, choose "Re-run failed jobs" on the run instead. |
| A pack fails with "holds N files it should not", "is missing N of the files" or "has no files". | A package's browser files are wrong: a copy under `content/` or `contentFiles/`, a source map in a Release package, a file missing from `staticwebassets/`, or none at all, as when a pack skips the client build (`SkipClientBuild`). Nothing was published, and the pack deleted the package. The message says which package. A new .NET SDK can change how a pack picks these files, so try the pack with the SDK the release used (the pack job's "Show the .NET SDK" step) and see `FormulateIncludeClientOutput` in `src/Directory.Build.targets`. |
| The push step fails with 401 or 403. | The key is missing, expired, or its glob does not match. Create a new key and update the `NUGET_API_KEY` secret. |
| The push says a package already exists. | `--skip-duplicate` skips it. Nothing to do. To change a published package, publish the next version. |
| A bad version is on NuGet. | You cannot delete it. On nuget.org, unlist it (Manage package) and publish a fixed version. Deprecate the bad one if people may still have it. |
| The Marketplace shows no listing after a day. | Check that the main package has the `umbraco-marketplace` tag on nuget.org, then trigger a sync (see above). |
| `https://formulate.rocks` shows a privacy error. | Its certificate covers `www` only. See [The certificate for formulate.rocks](#the-certificate-for-formulaterocks). |
