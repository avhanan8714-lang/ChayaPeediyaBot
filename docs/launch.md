# Publication kit

**Draft only.** The candidate is local. No push, merge, visibility change, release, Pages publication or application has been authorized.

## Repository metadata

**Description**

Self-hosted Discord bot with role subscriptions, temporary voice rooms, XP, welcome cards, community analytics and a per-server dashboard. Node.js, MongoDB and Docker Compose.

**Suggested topics**

`discord-bot` `discord-js` `community-management` `self-hosted` `nodejs` `mongodb` `docker-compose` `role-management` `leveling` `voice-channels` `rest-api` `moderation`

## Publication steps

1. Review the source, [release gates](readiness.md), [licensing](../LICENSE) and [third-party notices](../THIRD_PARTY.md). Confirm ownership of all original material and the desired public visibility. Use final owner approval for each external action below.
2. Verify `git status --short --branch`, `git remote get-url origin` and `git diff --check origin/main...HEAD`. Fetch the latest main branch and review any upstream changes before submitting.
3. After push approval, run `git push -u origin hardening/self-hosted-platform`. Open a pull request into `main` titled “Prepare Chaya Peediya 2.0.0-rc.2”. Include the verification report and pending checks. Do not force-push.
4. Review both Actions jobs and the dependency alerts. In repository Settings enable private vulnerability reporting, secret scanning, push protection, dependency alerts and default CodeQL scanning where available. Require pull requests, review and passing checks before merging. Avoid giving untrusted PRs secrets. Verify the private reporting link.
5. Obtain merge approval and merge the reviewed revision. After approval edit the repository About panel with the metadata above. If visibility is private, a separate explicit decision is needed before changing it.
6. After Pages approval, select Settings → Pages → Deploy from a branch → main → /docs → Save. This [GitHub-supported configuration](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) serves the included static site. Verify HTTPS, screenshots, references and mobile layout at the URL shown by GitHub. Add that verified URL to About.
7. If a candidate publication is approved, check out the exact merged revision. Verify the package version, rerun the checks and create a signed tag `git tag -s v2.0.0-rc.2 -m "Chaya Peediya 2.0.0-rc.2"`. With explicit tag approval run `git push origin refs/tags/v2.0.0-rc.2`. Draft a GitHub **pre-release** from this tag with the candidate notes in [CHANGELOG](../CHANGELOG.md). Attach reviewed, platform-labelled SBOM and source checksums generated from this revision. Do not mark it latest. Publish only after final release approval.
8. For a stable release close all critical gates first, update versions and notes in a separate reviewed PR, verify its merged commit, and repeat the signed-tag and publication process for `v2.0.0`. Never retag the candidate as stable.

## Public announcement draft

Chaya Peediya Bot 2.0.0-rc.2 is ready for community testing. Run a local demo without a Discord account, try the welcome card designer, or connect a test guild to manage roles, voice rooms and XP. Each server can choose which features to enable. The project includes a REST API, an MIT license for the original code and a Docker Compose setup.

We’d especially value reports about role permissions, keyboard navigation and room cleanup. Test on a separate server and remove private information from reports. See [the repository](https://github.com/avhanan8714-lang/ChayaPeediyaBot) for setup instructions.

## Claude for Open Source application draft

I maintain Chaya Peediya Bot, a self-hosted Node.js and MongoDB project for Discord administrators and developers integrating their own membership systems. Its API records role entitlements, retries failed changes and scopes operations to a configured server. Administrators can also enable temporary voice rooms, leveling, milestone badges, welcome images and aggregate activity reporting. An isolated demo lets contributors try the dashboard without a Discord token.

The release candidate includes automated tests using temporary MongoDB instances, browser accessibility checks, a synthetic migration rehearsal and a Docker Compose setup. I would use Claude to extend permission and recovery tests, review changes to privacy-sensitive data handling, improve multilingual card rendering and maintain contributor documentation. I am seeking support for development and testing. I have no verified adoption figures to report.

Before applying, link the public merged code and actual CI evidence. Review the [official application criteria](https://claude.com/contact-sales/claude-for-oss). The local evidence does not establish eligibility through downstream use, external contribution volume, ecosystem criticality or other program criteria. Do not claim qualification or submit invented metrics.
