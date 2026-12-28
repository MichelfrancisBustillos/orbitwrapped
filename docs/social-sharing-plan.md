# Social media sharing: plan

Written December 28, 2026. Based on the platforms' own documentation on that day, unless a line says otherwise. Steps 1 and 2 were built the same day, and version 1.4.0 changed the button to one click. Nothing was tested on a phone or against a platform yet.

## Recommendation

**Add a Share button that opens the phone's own share sheet, and don't build direct posting.**

The person taps Share, picks an app that takes videos, and finishes the post there with their own account. OrbitWrapped needs no developer accounts, no secrets and no approval, and it works the same on every self-hosted server that uses HTTPS.

With it, add a proper preview to share links, so a link pasted into a chat looks good. It shows the person's name and the year, and nothing else about their reading.

Direct posting fails for this project on three points:

- **Approval is per app, but every server is its own app.** Instagram, Facebook, Threads and TikTok review each app before strangers can post with it. Each person who hosts OrbitWrapped would need their own.
- **Secrets can't ship in a public repo.** TikTok says so outright: don't "embed your client_secret in open source projects" ([guidelines](https://developers.tiktok.com/doc/content-sharing-guidelines)).
- **The biggest targets exclude ordinary accounts.** Instagram's API is for professional accounts, and Facebook's Reels API posts to Pages only.

If direct posting is ever wanted, start with Mastodon. A server can register itself there, with no review and no fee, and it doesn't have to be reachable from the internet.

## Steps and effort

| Step | What | Effort | Depends on |
| --- | --- | --- | --- |
| 1 | Share button on a finished video | Small: `web/common.js`, some CSS, README | HTTPS |
| 2 | Preview on share links | Small: `src/share-page.ts`, one image and its route, one test | Nothing |
| 3 | Try both on real phones and in real apps | Small, but needs an iPhone, an Android phone and accounts. The owner does this | Steps 1 and 2 |
| 4 | Mastodon posting, only if people ask | Large: sign-in flow, stored tokens, upload, errors, tests | Requests from users |

Steps 1 and 2 are independent. Both are built.

## Step 1: the Share button

### How it works

The [Web Share API](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) hands a file to the device's share sheet. It only works on HTTPS, and only right after a tap.

That second rule shapes the design. The tap expires after a short time that each browser sets itself ([WebKit](https://webkit.org/blog/13862/the-user-activation-api/) says "a few seconds, maybe"), and fetching 30 MB can take longer. The first version therefore took two taps. Since 1.4.0 it takes one:

1. The page loads the newest finished video in the background, from the existing `/api/videos/<id>/file`, unless it is over 50 MB or the browser is saving data.
2. **Share** calls `navigator.share({ files: [file] })` if the video is loaded.
3. Otherwise it creates a share link and calls `navigator.share({ url })`. Without a share sheet, it copies the link.

Rules for the build:

- Show the button everywhere, because a link always works. Hide it when an admin has turned sharing off.
- Send the file alone, without text or a link. That keeps the share link private, and avoids apps that handle a mix of file and text badly.
- Treat a closed share sheet (`AbortError`) as normal, not as an error. For any other failure, share the link instead.
- Show it only for a person's own videos, not in the admin list or on the public share page. Whose reading gets posted should be that person's choice.

The server needs no change.

### Where it works

From [MDN's compatibility data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json), for sharing files:

| Browser | Files | Note |
| --- | --- | --- |
| Safari on iPhone, iPad and Mac | Yes, from 14 | |
| Chrome on Android | Yes, from 76 | |
| Samsung Internet | Yes, from 11 | |
| Chrome on desktop | Yes, from 128 on every system | From 89 on Windows and ChromeOS |
| Edge | Yes, from 93 on every system | From 81 on Windows |
| Firefox, desktop and Android | No | Shares a link |
| Pages opened inside another Android app (WebView) | No | Shares a link |

### Size limit

Chromium allows 10 files and 50 MiB. The numbers are in its source, for [desktop](https://github.com/chromium/chromium/blob/main/chrome/browser/webshare/share_service_impl.h) and [Android](https://github.com/chromium/chromium/blob/main/components/browser_ui/webshare/android/java/src/org/chromium/components/browser_ui/webshare/ShareServiceImpl.java), not in its documentation. Our videos are 10 to 32 MB, so they fit. If a browser refuses a video, the page shares its link.

I found no published limit for Safari. A user in a [Chromium issue](https://issues.chromium.org/issues/408128761) reports sharing nearly 300 MB on an iPhone, but other sites claim far less. Test it.

## Step 2: link previews

### What happens today

Chat and social apps fetch a pasted link to build a preview. The share page has no Open Graph tags, so an app has to guess, and what it finds is the page title: **"<name>'s <year> in books"**. The name in the video is already exposed this way.

`noindex` asks search engines not to list the page. It doesn't stop a preview.

### What to add

[Open Graph](https://ogp.me/) tags:

- `og:title`: "<name>'s <year> in books", the same as the page title. The name is the one the person typed for the video, so it must be escaped like the title is.
- `og:description`: "Watch the video on OrbitWrapped."
- `og:image`: one picture shipped with the app, 1200x630, with no personal content. Meta [recommends that size](https://developers.facebook.com/docs/sharing/webmasters/images/), up to 8 MB.
- `og:type`, `og:url`, and `twitter:card` set to `summary_large_image`.

Leave out `og:video`. It invites apps to play the video inside the preview, and possibly to keep a copy.

On expired links, leave the name out, as the page does today.

This names the person just as the page title does today, but no books, authors or numbers. Meta's crawler reads these tags and only [guesses without them](https://developers.facebook.com/docs/sharing/webmasters/). I expect the same of other apps, but didn't confirm it.

### What a preview can't undo

- **Previews outlive the link.** Meta's crawler ["gathers, caches, and displays"](https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/) what it finds. Turning a link off, or its time running out, doesn't clear that, so the name and year can stay visible there. People can type another name for the video if they mind.
- **The link itself is the key.** Whoever sees the post can watch and download the video until the link ends.
- **Servers at home get no preview.** If the app isn't reachable from the internet, neither the crawler nor other people can open the link. The Share button still works, because it sends the file from the phone.

## Direct posting, platform by platform

"Own app" means that each person who hosts OrbitWrapped registers with the platform.

| Platform | Can an API post our video? | Accounts | Review | Cost | On a self-hosted server |
| --- | --- | --- | --- | --- | --- |
| Instagram | [Yes](https://developers.facebook.com/docs/instagram-platform/content-publishing/), as a reel | Professional only (business or creator) | [App review and business verification](https://developers.facebook.com/docs/instagram-platform/overview/), unless everyone has a role on the app | None listed | Own app |
| Facebook | [Yes](https://developers.facebook.com/docs/video-api/guides/reels-publishing/), as a reel | Pages only, not personal profiles | [Same access rules](https://developers.facebook.com/docs/graph-api/overview/access-levels/) | None listed | Own app |
| Threads | [Yes](https://developers.facebook.com/docs/threads/posts/), but it fetches the video from a public address | Threads users | [App review](https://developers.facebook.com/docs/threads/get-started/), unless they are testers | None listed | Own app, server on the internet |
| TikTok | [Yes](https://developers.tiktok.com/doc/content-sharing-guidelines), straight to the profile or as a draft | Any, but private accounts only before the audit | Review, then an audit for public posts. Before it: 5 users a day, posts visible only to the poster | None listed | Effectively no: apps [for private or personal use](https://developers.tiktok.com/doc/app-review-guidelines) are refused |
| YouTube Shorts | [Yes](https://developers.google.com/youtube/v3/docs/videos/insert) | A YouTube channel | [No audit](https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits) for public uploads since November 2, 2026 | Free, 100 uploads a day per project | Own Google project |
| X | [Yes](https://docs.x.com/x-api/media/quickstart/best-practices) | Any | None found | [Paid](https://docs.x.com/x-api/getting-started/pricing): $0.015 a post, $0.20 with a link | Own app, and the host pays |
| Bluesky | [Yes](https://bsky.network/docs/about-bluesky-content/video/) | Any with a confirmed email address | None found | None found | Good fit, but the server must be on the internet |
| Mastodon | [Yes](https://docs.joinmastodon.org/methods/media/) | Any | None | None | Best fit: [registers itself](https://docs.joinmastodon.org/methods/apps/) with each Mastodon server |
| Discord | [Yes](https://docs.discord.com/developers/resources/webhook), through a channel's webhook | Someone who may create webhooks there | None for a webhook | Free | Works, but most of our videos are over the 20 MiB default limit |

Notes:

- **YouTube changed recently.** Uploads from unaudited projects used to be locked to private. Google [reversed that](https://developers.google.com/youtube/v3/revision_history) on November 2, 2026, and many guides still say the opposite. The host still needs a Google project, and Google [caps unverified apps](https://support.google.com/cloud/answer/15549945) that ask for sensitive permissions at 100 users in total. I didn't confirm that uploading counts as one.
- **TikTok also bans branding** that an app adds to posts made through its API. Our summary scene shows the word "OrbitWrapped", which would probably break that rule.
- **X, Threads and Bluesky have "compose" links** ([X](https://docs.x.com/x-for-websites/web-intents/overview), [Threads](https://developers.facebook.com/docs/threads/threads-web-intents/), [Bluesky](https://bsky.network/docs/intent-links/)) that need no app. They carry text and a link, not a video, so they would publish the share link. I'd leave them out.

## What self-hosting changes

- **Return addresses.** After sign-in, a platform sends people back to an address registered beforehand, and it must match. Every OrbitWrapped server has its own. TikTok allows [10 per app](https://developers.tiktok.com/doc/login-kit-web), all on HTTPS. Google [refuses](https://developers.google.com/identity/protocols/oauth2/web-server#uri-validation) bare IP addresses and plain HTTP, except for localhost. It also refuses internal names such as `.lan`, because the ending must be on the public suffix list.
- **Secrets.** A secret in a public repo isn't one. The choices are that every host registers their own app, or that this project runs a central sign-in relay. A relay would make the owner responsible for other people's tokens, uptime and platform reviews. I advise against it.
- **Two platforms avoid this.** Mastodon hands out credentials on request. Bluesky uses the [address of a public file](https://atproto.com/specs/oauth) on the server as the app's identity, so no registration is needed.
- **New things to protect.** Any direct posting means storing tokens that can post as someone. Today the app stores read-only keys at most.

## Privacy

- **Hidden books stay hidden.** The Share button sends the finished video, where they are already left out. The preview names no books at all.
- **A post is permanent; a link isn't.** Videos and links go after 30 days by default, but a posted video stays until the person deletes it. Say so next to the button: "Once you post it, OrbitWrapped can't take it back."
- **Totals still count hidden books.** That is documented today, but matters more in public.
- **Nothing posts by itself.** The person always finishes the post in the other app. Admin runs should never post.

## Does the video fit?

I checked the videos already rendered in this project: H.264 High, 1080x1920, 30 frames a second, stereo AAC at 48 kHz. The full-size ones with sound are 48 to 67 seconds and 10 to 32 MB.

These are the limits for uploads through each API. The apps may differ.

| Platform | Limit | Fits? |
| --- | --- | --- |
| Instagram reel | [15 minutes, 300 MB](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media) | Yes in size and length, but see below |
| Instagram story | 60 seconds, 100 MB (same page) | Often a few seconds too long |
| Facebook reel | [90 seconds](https://developers.facebook.com/docs/video-api/guides/reels-publishing/) | Yes |
| YouTube Shorts | [3 minutes, vertical or square](https://support.google.com/youtube/answer/15424877) | Yes |
| X | [20 minutes, 512 MB](https://docs.x.com/x-api/media/quickstart/best-practices) | Yes. Without a subscription it plays at 720p |
| Mastodon | [99 MB](https://docs.joinmastodon.org/user/posting/) by default, re-encoded at up to 1300 kbps | Yes, with visible quality loss likely |
| Discord | [20 MB](https://support.discord.com/hc/en-us/articles/25444343291031-File-Attachments-FAQ) without Nitro | Usually not. Send the share link instead |
| TikTok, Threads, Bluesky | Not confirmed | Probably |

Two things to know:

- **Instagram's API asks for no "edit lists"** in the file, and ours have one. That only matters for direct posting.
- **Uploaded music can get a Short blocked.** YouTube [blocks Shorts over one minute](https://support.google.com/youtube/answer/15424877) that have an active copyright claim, and most of our videos are just over one minute. The bundled tracks are CC0. Mention this in the README next to music uploads.

No change to the video is needed for step 1.

## What I could not confirm

- Which apps show up in the share sheet for a video from a web page, and whether Instagram and TikTok take it on both iPhone and Android. I found no official statement. **This is the main risk of the recommendation**, and step 3 answers it. If an app doesn't show up, people can still download the video and open it there.
- Safari's file size limit.
- How X, Discord, Bluesky and others read previews. I only confirmed Meta's documentation. X's page about its card tags has moved or gone.
- What X charges for uploading the video itself. Its price list only shows the post.
- Current length and size limits for Bluesky. [Engadget reports](https://engadget.com/2244638/bluesky-now-supports-10-minute-videos-larger-file-sizes/) 10 minutes.
- How long any platform keeps a cached preview.

## Decisions

The owner decided on December 28, 2026:

1. **Link previews keep the person's name**, as in "<name>'s 2026 in books".
2. **The owner tests step 3** on an iPhone and an Android phone, with Instagram and TikTok installed. The README names those apps only if that works.
3. **Direct posting stays out unless people ask for it.** Mastodon comes first if they do.
