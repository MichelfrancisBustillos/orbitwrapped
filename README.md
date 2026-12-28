# OrbitWrapped

Turn a year of reading in [BookOrbit](https://github.com/bookorbit/bookorbit) into a one-minute video, ready to share.

OrbitWrapped is a small self-hosted web app that sits next to your BookOrbit server. People sign in with a read-only API key, or without a key if you set that up, preview their year, pick a theme and music, and get a vertical 1080x1920 MP4.

> Unofficial. Not affiliated with, endorsed by or connected to BookOrbit or Spotify.

**Cosmic**

![Five scenes of the Cosmic theme: the year inside a sun, 47 books finished, the top author, genres as orbits, and the reading type.](docs/images/cosmic.jpg)

**Bold**

![Five scenes of the Bold theme: the year in large colored digits, 47 books finished, the top books, the top author, and the summary.](docs/images/bold.jpg)

**Night Sky Atlas**

![Five scenes of the Night Sky Atlas theme: the year drawn as constellations, a star for each of 47 finished books, the longest-read books, genres as a rose, and every reading day around a ring.](docs/images/atlas.jpg)

**Library Card**

![Five scenes of the Library Card theme: the reader's card stamped with the year, a tally mark for each of 47 finished books, the top author's catalog card, the reading type as a stamp, and the filled-in record of the year.](docs/images/library.jpg)

**Cover Story**

![Five scenes of the Cover Story theme: the year above a fan of covers, a wall of finished books, time spent split on a cover, the top author with their covers, and every reading day uncovering a piece of one.](docs/images/covers.jpg)

**Transit Map**

![Five scenes of the Transit Map theme: the year as four route bullets, a stop for each of 47 finished books, genres as branching lines, the reading type as a large bullet, and the year on a departure board.](docs/images/transit.jpg)

**Pulp**

![Five scenes of the Pulp theme: a city under a red moon, a rocket for the number of books, a clock, months as buildings, and the reading type with a pair of eyes.](docs/images/pulp.jpg)

**Bookshelf**

![Five scenes of the Bookshelf theme: the year as four fat books, a spine for every finished book, the top books as a pile, the reading type on a gilded cover, and a highlight in an open book.](docs/images/bookshelf.jpg)

**Arcade**

![Five scenes of the Arcade theme: the title screen, an invader for every finished book, the high scores, a wall of bricks with a brick for every day, and the reading type as a character.](docs/images/arcade.jpg)

The books, authors and covers in these pictures are invented.

## What it does

- Shows books finished, pages, time spent, top books and authors, genres, reading days, a reading type, last year and goal, the highest rated book, a highlight and a summary. Scenes without enough data are left out.
- Lets people leave out whole libraries or book types, such as comics and magazines, so they don't count at all.
- Lets people hide scenes, and hide books so they are never named or shown.
- Comes with free music and recommends a track for each theme. Scenes change on the beat of the music. People can also upload their own, up to 25 MB.
- Takes more [themes and music](#add-themes-and-music). A theme is a single zip that you can share.
- Shares the video straight from a phone or computer to other apps, through the device's own share sheet.
- Creates share links that expire, with no account needed to watch.
- Has an [admin console](#admins) for adding themes and music, seeing who has signed in and, if you set it up, creating videos for many people at once.
- Optionally, lets people use it with their own BookOrbit server.
- Optionally, signs people in with any OpenID Connect provider, such as Authentik, with or without a key of their own.
- Optionally, creates videos on an NVIDIA graphics card.

It never changes anything in BookOrbit. If you let people use it [without API keys](#without-api-keys), BookOrbit notes each time it reads what someone shares.

## Install

You need Docker with Compose on an x86-64 machine, about 2 GB of disk space, and a BookOrbit server, version 3.13.0 or newer, with API keys turned on.

```sh
mkdir -p orbitwrapped/themes orbitwrapped/music && cd orbitwrapped
curl -fsSLO https://raw.githubusercontent.com/MichelfrancisBustillos/orbitwrapped/main/compose.yaml
curl -fsSL -o .env https://raw.githubusercontent.com/MichelfrancisBustillos/orbitwrapped/main/.env.example
```

Open `.env` and set at least `BOOKORBIT_URL` and `PUBLIC_URL`. Then start it:

```sh
docker compose up -d
```

Open the address you set as `PUBLIC_URL`.

To update, run `docker compose pull`, then the same command again. If you installed a version before 1.4.0, also download `compose.yaml` again, and remove `OTHER_SERVERS=false` from `.env` if you want to change that in the admin console. For 1.0.0 and 1.1.0, create the folders `themes` and `music` next to it too.

## Settings

Settings go in `.env`. Admins can also change most of them in the [admin console](#admins), where they apply right away, without a restart. Those have a ✓ below.

- **What is set in `.env` wins.** The console shows it as locked. Leave it empty in `.env` to manage it in the console.
- **Secrets saved in the console** are encrypted and never shown again. That, and single sign-on, need `ORBITWRAPPED_SECRET`.
- **If a setting made in the console locks you out**, set the right value in `.env` and run `docker compose up -d`.

| Setting | Default | Console | What it does |
| --- | --- | --- | --- |
| `BOOKORBIT_URL` | none, required | | Your BookOrbit server, as the container reaches it. `localhost` here means the container itself. |
| `PUBLIC_URL` | `http://localhost:8080` | | The exact address people open. Requests from any other address are refused, and share links start with it. |
| `VERSION` | `latest` | | Which release to run, such as `1.0.0`. |
| `PORT` | `8080` | | The port on your machine. |
| `CPUS`, `MEMORY` | `4`, `4g` | | Limits for the container. The renderer uses one worker per CPU and about 1 GB for each. |
| `ORBITWRAPPED_SECRET` | none | | Encrypts saved API keys. Needed for "Keep me signed in", admin runs and single sign-on. At least 32 characters. |
| `ADMINS` | none | ✓ | Who is an admin here besides BookOrbit's own admins: BookOrbit usernames, separated by commas, spelled exactly as in BookOrbit. See [Admins](#admins). |
| `OTHER_SERVERS` | `false` | ✓ | `true` lets people use OrbitWrapped with their own BookOrbit server. See [Other people's servers](#other-peoples-servers). |
| `INVITE_CODE` | none | ✓ | The code people need for that, at least 8 characters. |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | none | ✓ | Turns on single sign-on. |
| `OIDC_NAME` | `single sign-on` | ✓ | The name on the sign-in button. |
| `OIDC_ADMIN_GROUP` | none | ✓ | Makes everyone in this group at your provider an admin here. See [Admins](#admins). |
| `OIDC_GROUPS_CLAIM` | `groups` | ✓ | What lists someone's groups. See [Single sign-on](#single-sign-on). |
| `OIDC_USERNAME_CLAIM` | `preferred_username` | ✓ | What holds the BookOrbit username. |
| `OIDC_SCOPES` | none | ✓ | What to ask the provider for, separated by spaces. Empty asks for what is usually needed. |
| `BOOKORBIT_ADMIN_KEY` | none | ✓ | Lets people make a video without a key of their own. See [Without API keys](#without-api-keys). |
| `SHARING` | `true` | ✓ | `false` removes the Share button and stops new share links. Links people already made work until they end. |
| `SHARED_DOWNLOADS` | `true` | ✓ | `false` hides "Download video" on every shared page, also for links people already made. |
| `KEEP_DAYS` | `30` | ✓ | How many days videos, share links, uploaded music, collected reading and log entries are kept, from 1 to 365. |
| `LOG_LEVEL` | `info` | ✓ | How much to log: `error`, `warn`, `info` or `debug`. See [Logs](#logs). |
| `GPU` | `false` | ✓ | `true` creates videos on a graphics card that the container has been given. |
| `COMPOSE_FILE` | `compose.yaml` | | `compose.yaml:compose.gpu.yaml` creates videos on a graphics card. This sets `GPU`, which the console then shows as locked. See [Use a graphics card](#use-a-graphics-card). |

Create a secret with:

```sh
openssl rand -hex 32
```

If you change the secret later, saved keys can no longer be read and people have to paste them again.

### Behind a reverse proxy

Use HTTPS if anyone reaches the app from outside your own network, because people paste API keys into it. Set `PUBLIC_URL` to the `https://` address and send that address to the app's port. With Caddy:

```
wrapped.example.com {
	reverse_proxy your-docker-host:8080
}
```

### Use a graphics card

An NVIDIA card is optional. It helps most when the processor is slow or busy: on an older 4-core server, it cut the time by more than half.

1. Install the NVIDIA driver and the [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html) on the machine that runs Docker, and set the toolkit up for Docker as described there.
2. Check that containers can see the card. This should print a table with its name:

   ```sh
   docker run --rm --gpus all ubuntu nvidia-smi
   ```

3. Download the extra Compose file next to `compose.yaml`:

   ```sh
   curl -fsSLO https://raw.githubusercontent.com/MichelfrancisBustillos/orbitwrapped/main/compose.gpu.yaml
   ```

4. Add this line to `.env`. On Windows, use `;` instead of `:`.

   ```
   COMPOSE_FILE=compose.yaml:compose.gpu.yaml
   ```

5. Run `docker compose up -d`, then `docker compose logs orbitwrapped`. If the card can't be used, the log says why, and videos are created without it.

The card only does the drawing and the video encoding, so CPUs and memory still matter. If a video fails on the card, for example because another program has filled its memory, the app creates it again without the card.

## Make a video

1. In BookOrbit, open **Settings > You > API keys** and create a key with **Read** access and no permissions. This needs the "Create API keys" permission, which a BookOrbit admin can grant.
2. Paste the key into OrbitWrapped.
3. Choose a year and adjust the settings. The preview updates as you go.
4. Select **Create video**. You can close the page while it renders.

Videos render one at a time. With 4 CPUs and 4 GB, one took about two minutes on a desktop PC.

### Post it

Select **Share** next to a finished video. The device's own share sheet opens, and you finish the post in the app you pick.

What gets shared depends on the video:

- **The video itself**, for your newest video once the page has loaded it in the background. The page says so next to the button. That needs HTTPS, a browser that can pass on videos (Firefox can't), and a video of up to 50 MB. In data-saver mode nothing is loaded ahead.
- **A link** in all other cases. Anyone who has it can watch the video, and download it unless you [hide that](#hide-download), until it is deleted or you turn the link off. People can only open it if they can reach your `PUBLIC_URL`. Without a share sheet, the link is copied instead.

<a id="hide-download"></a>To keep the **Download video** button off the shared page, tick **Hide the Download button on the shared page** under the video. It works at once, also for a link you already sent. An admin can hide it for everyone. This is no copy protection: a browser has to receive the video to play it, so someone determined can still save it.

Good to know:

- An admin can turn sharing off for everyone. Downloading your own video always works.
- Which apps are offered is up to the device and the apps.
- Once a video is posted, OrbitWrapped can't take it back.
- If you uploaded your own music, the app you post to may mute or block the video because of its copyright. The included tracks are free to use.

### Leave things out

**Leave out** lists the book types and libraries in that year. What someone ticks counts nowhere: not in totals, rankings, streaks or last year's number.

- **Comics** are CBZ, CBR and CB7 files. A comic saved as a PDF or EPUB counts as an ebook, so keep those in their own library to leave them out.
- **Magazines** are the ones set up as magazines in BookOrbit.
- **The reading goal** isn't shown when finished books are left out, because BookOrbit counts every book toward it.
- **Books removed from BookOrbit** have no library anymore, so only their type can be left out.

Libraries that someone hides from their statistics in BookOrbit never reach OrbitWrapped.

## Add themes and music

The easiest way is the [admin console](#admins). You can also use the two folders next to `compose.yaml`, which hold everything that was added either way:

| Folder | What goes in |
| --- | --- |
| `themes` | Theme zips, just as you got them. Don't unpack them. |
| `music` | MP3, WAV, FLAC, OGG, M4A or AAC files of at least 5 seconds, up to 25 MB each. |

Copy a file in and reload the page. No restart is needed. Everyone who uses your site can then choose it. Delete the file to take it away again. The themes and music that come with OrbitWrapped always stay, and nothing you add can replace them.

If a theme or track doesn't show up, the admin console and `docker compose logs orbitwrapped` say why.

The app itself runs as user 1000. On Linux, if your own user has another number, let the app write to the folders with `sudo chown 1000 themes music`. The admin console needs that to add and remove files. Only reading is needed for files you copy in yourself.

Tracks go by their file name. To show a title and an artist, add a `tracks.json` to the folder:

```json
[
  { "file": "my-song.mp3", "title": "My Song", "artist": "Someone", "license": "CC0-1.0", "source": "https://example.com/my-song" }
]
```

### Only add themes you trust

A theme is a small program, so OrbitWrapped treats every added one as if a stranger wrote it:

- **The zip** is checked before anything is unpacked. Paths that lead outside, links, unknown types of file and zips that unpack to more than 80 MB are refused.
- **Previews** run in a sandboxed frame. The theme can't act as the person watching, read their session or reach the rest of the app, and it may only load its own files.
- **Videos** are created without network access.
- **The scene list** is read by a separate program that can't open files or start others.

Some risk remains:

- **A theme sees the year it shows**: the name, books and numbers in that video. In a preview, browsers leave it one way to send those out that a page can't close, which is a direct WebRTC connection.
- **A theme can show anything**, including wrong numbers or an offensive picture.
- **A theme can waste time.** A bad one can freeze its preview or take up to 45 minutes to fail as a video.
- **The browser that draws videos runs without its own sandbox**, because containers don't allow it. A theme that uses a security hole in that browser could read what the container can, including the saved data and settings. Keep the image up to date.

### Make a theme

The quickest start is a copy of a theme that works. In a copy of this repository:

1. Copy `themes/bold` to a folder outside `themes`, such as `neon`.
2. Edit `neon/theme.json`. All fields are needed, and there can't be others:

   ```json
   {
     "format": 1,
     "id": "neon",
     "name": "Neon",
     "author": "Your name",
     "description": "One sentence about how it looks.",
     "license": "MIT",
     "music": "space-synth-wave.m4a"
   }
   ```

   `id` is up to 40 lower-case letters, digits and hyphens, and has to be new. `music` is the track that suits the theme best, or `null`.
3. Change the look:

   | File | What it holds |
   | --- | --- |
   | `theme.css` | Fonts, colors and layout. |
   | `lib.js` | What several scenes use, and `THEME`: the fonts to load, the background, and how one scene leaves for the next. |
   | `scenes/*.js` | One scene each, in the order of their names. |
   | `fonts/`, `images/` | Optional. WOFF2 fonts, and JPEG, PNG, WebP or SVG pictures. |
   | `music/` | Optional. Tracks that come with the theme, and a `tracks.json` as above. |

4. Zip it, add the zip in the admin console or copy it into your `themes` folder, and look at the preview:

   ```sh
   cd neon && zip -r ../neon.zip .
   ```

Each scene calls `scene({ id, title, seconds, show, build })`. `seconds` is the shortest time that is enough to read it: with music, a scene can last up to a second longer so that the next one starts on a beat, so time movement to `end` instead of a fixed length. `show(Y)` says whether the year has enough for it, and `build({ stage, tl, at, end, rise, Y })` adds elements to `stage` and movement to `tl`, a [GSAP](https://gsap.com/docs/v3/GSAP/Timeline/) timeline. `Y` is the year. `data/sample/year.json` shows everything in it. `themes/shared.js` has helpers for text, covers and numbers.

Keep in mind:

- **Movement must depend only on the timeline.** Frames are drawn one by one and out of order, so timers, `Date`, `Math.random` and CSS animations give broken videos.
- **Test the years that aren't average.** `data/light` has very little reading and `data/extreme` very long titles and large numbers.
- **Keep text between 120 and 888 across and 288 and 1248 down.** Social apps cover the rest of the 1080x1920 picture with buttons.
- **There is no network, storage or `eval`.** Everything has to be in the zip, or be one of the app's fonts in `../fonts/`.
- **Limits:** the zip up to 40 MB, 300 files, 30 scenes, and 0.5 to 30 seconds for each scene, 180 in all. File names use plain letters, digits, spaces, hyphens and dots.

### Share a theme

Give people the zip. They add it in their admin console or copy it into their own `themes` folder. Before you share:

- Use only fonts, pictures and music that you may pass on, and add their licences as text files.
- Say in `license` what others may do with your theme. GSAP has its own [terms](#licence-and-credits), but it isn't part of the zip.
- To publish a new version, keep the `id`. A zip with the same `id` replaces the old one if it replaces the file, so keep the file name `<id>.zip` too.

## Admins

Admins get an **Admin** link at the top of the page. There are three ways to become one:

| | Who | When removing someone takes effect |
| --- | --- | --- |
| BookOrbit | BookOrbit admins who sign in with their BookOrbit password, or with a key that has **Administrator access**. | Within 5 minutes |
| Your sign-in provider | Members of the group in `OIDC_ADMIN_GROUP`, with or without a key of their own. | Within an hour |
| `ADMINS` | The BookOrbit usernames in that setting. | When you change the setting and run `docker compose up -d` |

- **With a key, BookOrbit only says that someone is an admin when the key has Administrator access.** With an ordinary key, a BookOrbit admin is a normal user here. A key with that access can read everything an admin can, so give it Read access and a short lifetime, or use one of the other ways.
- **Signing in with a password** is offered when you set up [Without API keys](#without-api-keys).
- **You don't need single sign-on.** The console works the same for admins who sign in with a key or a password. Without `ORBITWRAPPED_SECRET`, only [admin runs](#admin-runs) are missing, because they use saved keys.
- **The provider has to send the group**, spelled exactly the same. If yours uses another claim than `groups`, set `OIDC_GROUPS_CLAIM`. See [Single sign-on](#single-sign-on).
- **An hour after signing in**, opening the admin page sends people through single sign-on again to check that they are still in the group. Most providers do this without asking for anything. The same goes for people in `ADMINS` who use single sign-on without a key.
- **People from other servers** are never admins.

In the admin console, admins can:

- **Add and remove themes and music** that everyone on your site can use. They end up in the [folders described above](#add-themes-and-music). Only what was added can be removed, and finished videos stay.
- **Download any theme as a zip**, to share it or to start one of their own.
- **See who uses the site**, and [what happened on it](#logs).
- **Change the site's [settings](#settings)**, including single sign-on and who else is an admin.

Only make people admins if you trust them with all of that. Someone who can change single sign-on decides who may sign in as whom. Themes also contain code. Read [Only add themes you trust](#only-add-themes-you-trust) first.

The list of people shows everyone who has signed in, whether with a key, a password or single sign-on: their name, username, first and last sign-in, whether they created a video, and whether they exported it, which means downloaded it or made a share link. It never shows what they read, or their keys.

### Logs

**Logs** in the console shows what happened on the server, latest first: sign-ins, videos created, shared and deleted, admin runs, and changes to settings, themes and music. It names the person who did it, but never what someone reads, a key, a password or a share link.

`LOG_LEVEL` decides what gets recorded:

| Level | What it adds |
| --- | --- |
| `error` | Things that failed on the server |
| `warn` | Refused sign-ins, changed settings, files that can't be used |
| `info` | What people do |
| `debug` | Every request, with its path, result and duration |

The console keeps the latest 5000 entries, for `KEEP_DAYS` at most, and shows 500 at a time. `docker compose logs orbitwrapped` shows the same, with more detail about errors. That detail can include book titles.

## Admin runs

Set `ORBITWRAPPED_SECRET`, and admins can create videos for others. A run creates one video for each chosen person. There are two ways to be included:

| | They join themselves | An admin adds them |
| --- | --- | --- |
| How | They tick "Include me in admin runs" on their own page. | The admin creates a key for them in BookOrbit under **Settings > Users** and pastes it. |
| Consent | Their own choice in OrbitWrapped. | Their BookOrbit sharing must be set to "Share detailed insights". This is checked again before every run. |
| Who can watch | Only them. | Them and the admins. |
| Left out | Nothing. | Highlights, ratings, the reading goal and the time of day, which that sharing level doesn't cover. |

Either way, the video appears in that person's own list, without the books and scenes they chose to hide or the libraries and book types they left out. People can leave at any time.

BookOrbit keys last 90 days unless you choose otherwise. The admin page shows whose key has stopped working.

## Other people's servers

With `OTHER_SERVERS=true`, the sign-in page also asks for a BookOrbit address, so you can host OrbitWrapped for people who have their own server. The page suggests your `BOOKORBIT_URL`, so anyone who opens it can see that address.

Their server has to be reachable from the internet over HTTPS, with a valid certificate and an IPv4 address. People whose BookOrbit is only on their home network have to run OrbitWrapped themselves.

What the app does to keep this safe:

- **Accounts belong to a server.** User 1 on one server never sees anything of user 1 on another. Admin runs and single sign-on only work for your own server.
- **It stays out of your network.** Other servers are refused if their name leads to a private, local or reserved address. The app connects to exactly the address it checked and never follows redirects.
- **It doesn't trust what they send.** Answers are checked and limited in size, and covers are only read as plain pictures.
- **It limits use.** Each visitor from another server gets 20 sign-ins and 200 previews an hour, and 10 videos and 20 music uploads a day. At most 20 of their videos wait at once, 5 for each server.

What you should do:

- **Set an `INVITE_CODE`** and share it with the people you mean. Changing it signs out everyone who saved a session from another server, right away.
- **Keep the app apart from the rest of your network**, for example on its own VLAN or a small rented server, with a firewall that only lets it reach the internet and your BookOrbit. Then a mistake in the app's own checks doesn't open your network.
- **Use a reverse proxy with HTTPS**, and don't open the app's own port to the internet. The limits rely on the visitor's address, which the app takes from the end of the `X-Forwarded-For` header. If there is another proxy in front of yours, such as Cloudflare, have yours pass on the visitor's real address. Otherwise all visitors share one limit.
- **Know that your address is visible.** Every server the app connects to sees the public IP address it comes from, even when your site is behind Cloudflare.

People trust you with a read-only key when they use this. Tell them who you are.

## Single sign-on

Single sign-on is optional. Without it, people sign in with their own BookOrbit API key and get the full video, and everything else works too: saved sign-ins, share links, admin runs and a graphics card. People can also sign in with their BookOrbit password if you set up [Without API keys](#without-api-keys).

It works with any provider that supports OpenID Connect with the authorization code flow. SAML, LDAP and GitHub's OAuth don't fit. For those, put a provider such as Authentik, Keycloak or Dex in between.

1. In your provider, create an OAuth2/OpenID Connect client (often called a web app) with the redirect address `<PUBLIC_URL>/auth/callback`.
2. Set `ORBITWRAPPED_SECRET` in `.env`.
3. Set `OIDC_ISSUER`, `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET`, in `.env` or in the admin console under **Single sign-on**.

This is what the issuer looks like, and what else each provider needs. Only Authentik has been used for real. The rest follows each provider's documentation and is tested with a stand-in, so please open an issue if something is off.

| Provider | `OIDC_ISSUER` | For admin groups, and other notes |
| --- | --- | --- |
| Authentik | `https://auth.example.com/application/o/<slug>/` | Works as is. |
| Authelia | `https://auth.example.com` | Allow the scopes `openid`, `profile` and `groups` for the client. |
| Keycloak | `https://auth.example.com/realms/<realm>` | Add a "Group Membership" mapper named `groups`. Or use roles with `OIDC_GROUPS_CLAIM=realm_access.roles`, and have the mapper add them to the ID token or user info. |
| Zitadel | `https://<instance>.zitadel.cloud` or your own address | Uses roles: `OIDC_GROUPS_CLAIM=urn:zitadel:iam:org:project:roles` and `OIDC_SCOPES=openid profile urn:zitadel:iam:org:project:roles`. |
| Pocket ID | `https://id.example.com` | Works as is. |
| Kanidm | `https://idm.example.com/oauth2/openid/<client>` | Map the `groups` scope for the client. Groups look like `admins@idm.example.com`. |
| Microsoft Entra ID | `https://login.microsoftonline.com/<tenant ID>/v2.0` | One tenant only, not `common`. Turn on the groups claim, and use the group's object ID. |
| Google | `https://accounts.google.com` | Has no groups. |
| Okta | `https://<org>.okta.com` or `…/oauth2/default` | Add a `groups` claim to the ID token. |
| Auth0 | `https://<tenant>.auth0.com/` | Add a claim with an Action, such as `https://example.com/roles`, and name it in `OIDC_GROUPS_CLAIM`. |
| GitLab | `https://gitlab.com` or your own address | Groups are full paths, such as `team/admins`, in `groups`. |
| Amazon Cognito | `https://cognito-idp.<region>.amazonaws.com/<pool ID>` | `OIDC_GROUPS_CLAIM=cognito:groups` and `OIDC_USERNAME_CLAIM=cognito:username`. |

- **Usernames** are read from `preferred_username`. Entra ID sends an email address there, and Google and Auth0 may send nothing. If that doesn't match the BookOrbit username, people link their own API key once, which always works.
- **A client without a secret** (public client) works too. Leave `OIDC_CLIENT_SECRET` empty.
- **What isn't in the ID token** is looked up in the provider's user info.
- **`OIDC_GROUPS_CLAIM` and `OIDC_USERNAME_CLAIM`** can be a claim's exact name or a path with dots.

People paste their BookOrbit key once, the first time they sign in. After that, single sign-on is enough. Saved keys are matched by the provider's permanent ID, never by name or email. Signing in with a key keeps working too.

## Without API keys

People can also make a video from what they already share with BookOrbit's admins. They never see a key. You need one BookOrbit admin's key for this:

1. As a BookOrbit admin, open **Settings > You > API keys** and create a key with **Read and write** access, the **View user activity** permission and all libraries. Write access is needed because BookOrbit records every view of someone's insights.
2. Save the key in the admin console under **Without API keys**. Or set it as `BOOKORBIT_ADMIN_KEY` in `.env`, make sure only you can read that file (`chmod 600 .env`), and run `docker compose up -d`. The key stops working when it expires, so replace it before then.

People then prove who they are in one of two ways:

- **Their BookOrbit username and password.** This needs nothing else. OrbitWrapped passes the password to your BookOrbit once and closes that session right away. It never saves the password. Each visitor gets three tries a minute, and BookOrbit's own limits and account locks apply too. Use HTTPS for this. It doesn't work for people who only sign in to BookOrbit through a provider, or when password sign-in is turned off in BookOrbit.
- **[Single sign-on](#single-sign-on)**, if you set it up. Its accounts need exactly the same usernames as in BookOrbit, including capitals, which is the case when people sign in to BookOrbit with the same provider. The password is then offered as a second choice.

Each person then turns on **Insight sharing** once, in BookOrbit:

1. Open **Settings > You > Privacy & Sharing**.
2. Choose **Share detailed insights**.
3. Go back to OrbitWrapped and select **Try again**.

Without that, OrbitWrapped can't read anything about them. "Share summary" is not enough. Know that this setting lets every BookOrbit admin with the "View user activity" permission see the same insights in BookOrbit, not just OrbitWrapped. People can see who looked, and when, on that same page. OrbitWrapped appears there under the name of the admin whose key it uses.

What differs from a video made with someone's own key:

| | Own key | Shared insights |
| --- | --- | --- |
| Years | All | This year, and last year during January |
| Pages, ratings, highlights, goal, time of day | Yes | No |
| Books, authors, genres and narrators | All | The ten with the most time, and the ten latest books |
| Leaving out libraries and book types | Yes | No |
| Admin runs | Yes | No |

BookOrbit only gives shared insights for the last so many days, which is why earlier years aren't offered. The first week of January can't be told apart from December, so a video made then may count a few days too many in its rankings.

Anyone can still add their own key on their page to get everything.

**With single sign-on, usernames decide who sees what here.** If your provider lets people change their own username, turn that off. Otherwise someone could take the name of a BookOrbit account that nobody at the provider has, and see what that account shares. If that name is in `ADMINS`, they would become an admin here too. `OIDC_ADMIN_GROUP` doesn't depend on usernames.

## Privacy

- **Secrets that admins save in the console** are encrypted with your secret too.
- **API keys** stay in memory unless someone chooses to save theirs or an admin adds one. Saved keys are encrypted with your secret. Whoever runs the server holds that secret, so people have to trust them with a read-only key.
- **BookOrbit passwords**, if someone signs in with one, are passed to your BookOrbit once and never saved or logged.
- **The admin key**, if you set one, is only used to look up the person signing in, read what they share, and fetch the authors and covers of those books.
- **Admins can see who has signed in**: name, username, first and last sign-in, and whether they created and exported a video. That list is kept until you delete the data. It never holds titles, reading data or keys.
- **Hidden books** are never named or shown, and don't count toward top authors. They still count in totals such as books finished and hours.
- **Admins see the options of videos from admin runs**: theme, music, name, hidden scenes and left-out types. For other people's hidden books and left-out libraries they only see how many.
- **Admins also see a [log](#logs)** of what people do here, such as signing in, creating, sharing or deleting a video.
- **Videos, share links, uploaded music, collected reading and log entries** are deleted after 30 days, or the number an admin sets, and previews after about a day. The name, hidden books, hidden scenes, and left-out types and libraries someone last chose are kept. Each video also keeps the names of what was chosen for it, for its owner to see, until it is deleted.
- **Share links** let anyone who has them watch, and download unless that is hidden. Pages ask search engines not to list them. The owner can turn a link off at any time. Apps where someone pastes a link show the name in the video and the year, and may keep showing them after the link ends.
- **Outside connections** go only to your BookOrbit server and, if you use them, your sign-in provider and the servers people bring. Rendering happens inside the container, without network access.

Everything is stored in the `data` volume, except added themes and music, which stay in their folders. `docker compose down` keeps the volume, and `docker compose down -v` deletes it for good.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| "Open this app at …" when signing in | `PUBLIC_URL` must match the address in your browser exactly, including `https://` and any port. |
| "BookOrbit isn't answering properly" | Check that the container can reach `BOOKORBIT_URL`. |
| "This BookOrbit server lacks something OrbitWrapped needs" | Update BookOrbit to 3.13.0 or newer. |
| "BookOrbit didn't accept that key" | The key may be incomplete, expired or revoked, its owner may have lost the "Create API keys" permission, or API keys may be turned off on the server. |
| "No BookOrbit server answered there" | The other server must be reachable from the internet over `https://` with a valid certificate. The reason isn't shown to visitors on purpose. |
| No **Admin** link | A BookOrbit admin needs a key with Administrator access, or has to sign in with their BookOrbit password. A name in `ADMINS` must match the BookOrbit username exactly, including capitals. For `OIDC_ADMIN_GROUP`, the log says if the provider sent no groups. |
| "BookOrbit didn't accept that username and password" | Try the same ones in BookOrbit. People who only sign in there through a provider have no password. |
| "Single sign-on didn't work" | The reason is in the log: `docker compose logs orbitwrapped` |
| "To make your video, share your reading insights first" | Turn on Insight sharing in BookOrbit. See [Without API keys](#without-api-keys). |
| "BookOrbit has no account with your username" | The username at your sign-in provider and in BookOrbit must be the same, including capitals. New people have to open BookOrbit once first. |
| "This site's own BookOrbit key doesn't work" | `BOOKORBIT_ADMIN_KEY` may have expired, or lack write access or the "View user activity" permission. The log says more. |
| An added theme or track isn't listed | The admin console says why, and so does the log: `docker compose logs orbitwrapped` |
| "OrbitWrapped can't change its themes folder" or "music folder" | Run `sudo chown 1000 themes music` next to `compose.yaml`. |
| Videos fail or are slow | Raise `MEMORY` and `CPUS` together, about 1 GB for each CPU. |

## Development

The app is TypeScript that Node runs directly, with no build step and no packages to install. Build the image and run the tests with:

```sh
docker build -t orbitwrapped .
docker run --rm --network none -u "$(id -u)" -e HOME=/tmp -w /project -v "$PWD:/project" orbitwrapped node --test test/*.test.ts
```

They use stand-ins for BookOrbit and the sign-in provider, so no real server or key is needed. `sh scripts/try-render.sh` creates a video from an invented year.

To run your own build with Compose, tag it as the image that `compose.yaml` names:

```sh
docker tag orbitwrapped ghcr.io/michelfrancisbustillos/orbitwrapped:latest
docker compose up -d
```

Pushing a tag such as `v1.2.3` tests the image, then publishes it as `1.2.3` and `latest`.

## Licence and credits

OrbitWrapped's own code is under the [MIT licence](LICENSE). These parts have their own terms:

| Part | Licence |
| --- | --- |
| [GSAP](https://gsap.com), which animates the scenes (`assets/gsap.min.js`) | [GSAP Standard "No Charge" licence](https://gsap.com/standard-license). It is not open source. Read it before you build something else on this code. |
| [Unbounded](https://github.com/googlefonts/unbounded), [Figtree](https://github.com/erikdkennedy/figtree), [EB Garamond](https://github.com/octaviopardo/EBGaramond12), [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime), [Anton](https://github.com/googlefonts/AntonFont), [Bangers](https://github.com/googlefonts/bangers) and [Press Start 2P](https://github.com/codeman38/PressStart2P) fonts | [SIL Open Font License 1.1](assets/fonts/OFL.txt) |
| [HyperFrames](https://github.com/heygen-com/hyperframes), which renders the video (installed in the image) | Apache 2.0 |
| [FFmpeg](https://ffmpeg.org) (installed in the image) | GPL build from [BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds), made from FFmpeg commit [`1a748fe2cd`](https://github.com/FFmpeg/FFmpeg/commit/1a748fe2cd) |
| [Chrome Headless Shell](https://github.com/GoogleChromeLabs/chrome-for-testing), which draws the frames (installed in the image) | Chromium's BSD licence and those of its parts |

The bundled music is dedicated to the public domain (CC0). Thank you to its artists:

- [Space Synth Wave](https://opengameart.org/content/space-synth-wave) by Pro Sensory
- [Cosmic Navigation](https://opengameart.org/content/cosmic-navigation) by Synth-thetic
- [Exploration Theme](https://opengameart.org/content/exploration-theme) by Cleyton Kauffman
- [Space Battle](https://opengameart.org/content/space-battle) by MintoDog
- [Rhythm Factory](https://opengameart.org/content/rhythm-factory) by Zane Little Music
- [Chill lofi inspired](https://opengameart.org/content/chill-lofi-inspired) by omfgdude
- [Mocha Frapp](https://opengameart.org/content/mocha-frapp) by Alex McCulloch (Pro Sensory)
- [Midnight Cruiser](https://opengameart.org/content/midnight-cruiser) by Zane Little Music
- [Jazzy Battle Theme](https://opengameart.org/content/jazzy-battle-theme) by MintoDog
- [LaDaDa Guitar](https://opengameart.org/content/ladada-guitar) by Alex McCulloch (Pro Sensory)
- [It Takes A Hero](https://opengameart.org/content/it-takes-a-hero) by Zane Little Music

BookOrbit and Spotify are names of their respective owners.
