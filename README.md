# OrbitWrapped

Turn a year of reading in [BookOrbit](https://github.com/bookorbit/bookorbit) into a one-minute video, ready to share.

OrbitWrapped is a small self-hosted web app that sits next to your BookOrbit server. People sign in with a read-only API key, preview their year, pick a theme and music, and get a vertical 1080x1920 MP4.

> Unofficial. Not affiliated with, endorsed by or connected to BookOrbit or Spotify.

**Cosmic**

![Five scenes of the Cosmic theme: the year inside a sun, 47 books finished, the top author, genres as orbits, and the reading type.](docs/images/cosmic.jpg)

**Bold**

![Five scenes of the Bold theme: the year in large colored digits, 47 books finished, the top books, the top author, and the summary.](docs/images/bold.jpg)

**Night Sky Atlas**

![Five scenes of the Night Sky Atlas theme: the year drawn as constellations, a star for each of 47 finished books, the longest-read books, genres as a rose, and every reading day around a ring.](docs/images/atlas.jpg)

The books, authors and covers in these pictures are invented.

## What it does

- Shows books finished, pages, time spent, top books and authors, genres, reading days, a reading type, last year and goal, the highest rated book, a highlight and a summary. Scenes without enough data are left out.
- Lets people leave out whole libraries or book types, such as comics and magazines, so they don't count at all.
- Lets people hide scenes, and hide books so they are never named or shown.
- Comes with four free tracks. People can also upload their own, up to 25 MB.
- Creates share links that expire, with no account needed to watch.
- Optionally, lets an admin create videos for many people at once.
- Optionally, lets people use it with their own BookOrbit server.
- Optionally, signs people in with any OpenID Connect provider, such as Authentik.

It only ever reads from BookOrbit. It never changes anything there.

## Install

You need Docker with Compose on an x86-64 machine, about 2 GB of disk space, and a BookOrbit server, version 3.13.0 or newer, with API keys turned on.

```sh
mkdir orbitwrapped && cd orbitwrapped
curl -fsSLO https://raw.githubusercontent.com/MichelfrancisBustillos/orbitwrapped/main/compose.yaml
curl -fsSL -o .env https://raw.githubusercontent.com/MichelfrancisBustillos/orbitwrapped/main/.env.example
```

Open `.env` and set at least `BOOKORBIT_URL` and `PUBLIC_URL`. Then start it:

```sh
docker compose up -d
```

Open the address you set as `PUBLIC_URL`.

To update, run `docker compose pull`, then the same command again.

## Settings

All settings go in `.env`.

| Setting | Default | What it does |
| --- | --- | --- |
| `BOOKORBIT_URL` | none, required | Your BookOrbit server, as the container reaches it. `localhost` here means the container itself. |
| `PUBLIC_URL` | `http://localhost:8080` | The exact address people open. Requests from any other address are refused, and share links start with it. |
| `VERSION` | `latest` | Which release to run, such as `1.0.0`. |
| `PORT` | `8080` | The port on your machine. |
| `CPUS`, `MEMORY` | `4`, `4g` | Limits for the container. The renderer uses one worker per CPU and about 1 GB for each. |
| `ORBITWRAPPED_SECRET` | none | Encrypts saved API keys. Needed for "Keep me signed in", admin runs and single sign-on. At least 32 characters. |
| `ADMINS` | none | Who can create videos for others: BookOrbit usernames, separated by commas, spelled exactly as in BookOrbit. |
| `OTHER_SERVERS` | `false` | `true` lets people use OrbitWrapped with their own BookOrbit server. See [Other people's servers](#other-peoples-servers). |
| `INVITE_CODE` | none | The code people need for that, at least 8 characters. |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | none | Turns on single sign-on. |
| `OIDC_NAME` | `single sign-on` | The name on the sign-in button. |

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

## Make a video

1. In BookOrbit, open **Settings > You > API keys** and create a key with **Read** access and no permissions. This needs the "Create API keys" permission, which a BookOrbit admin can grant.
2. Paste the key into OrbitWrapped.
3. Choose a year and adjust the settings. The preview updates as you go.
4. Select **Create video**. You can close the page while it renders.

Videos render one at a time. With 4 CPUs and 4 GB, one took about two minutes on a desktop PC.

### Leave things out

**Leave out** lists the book types and libraries in that year. What someone ticks counts nowhere: not in totals, rankings, streaks or last year's number.

- **Comics** are CBZ, CBR and CB7 files. A comic saved as a PDF or EPUB counts as an ebook, so keep those in their own library to leave them out.
- **Magazines** are the ones set up as magazines in BookOrbit.
- **The reading goal** isn't shown when finished books are left out, because BookOrbit counts every book toward it.
- **Books removed from BookOrbit** have no library anymore, so only their type can be left out.

Libraries that someone hides from their statistics in BookOrbit never reach OrbitWrapped.

## Admin runs

Set `ADMINS` and `ORBITWRAPPED_SECRET`, and those people get an **Admin** link. A run creates one video for each chosen person. There are two ways to be included:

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

- **Set an `INVITE_CODE`** and share it with the people you mean. Changing it signs out everyone who saved a session from another server, once the app restarts.
- **Keep the app apart from the rest of your network**, for example on its own VLAN or a small rented server, with a firewall that only lets it reach the internet and your BookOrbit. Then a mistake in the app's own checks doesn't open your network.
- **Use a reverse proxy with HTTPS**, and don't open the app's own port to the internet. The limits rely on the visitor's address, which the app takes from the end of the `X-Forwarded-For` header. If there is another proxy in front of yours, such as Cloudflare, have yours pass on the visitor's real address. Otherwise all visitors share one limit.
- **Know that your address is visible.** Every server the app connects to sees the public IP address it comes from, even when your site is behind Cloudflare.

People trust you with a read-only key when they use this. Tell them who you are.

## Single sign-on

1. In your provider, create a confidential OAuth2/OpenID Connect client with the redirect address `<PUBLIC_URL>/auth/callback`. ID tokens must be signed with RS256 or ES256.
2. Set `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` and `ORBITWRAPPED_SECRET`. For Authentik, the issuer looks like `https://auth.example.com/application/o/orbitwrapped/`.

People paste their BookOrbit key once, the first time they sign in. After that, single sign-on is enough. Accounts are matched by the provider's permanent ID, never by name or email. Signing in with a key keeps working too.

## Privacy

- **API keys** stay in memory unless someone chooses to save theirs or an admin adds one. Saved keys are encrypted with your secret. Whoever runs the server holds that secret, so people have to trust them with a read-only key.
- **Hidden books** are never named or shown, and don't count toward top authors. They still count in totals such as books finished and hours.
- **Videos, share links, uploaded music and collected reading** are deleted after 30 days, and previews after about a day. The name, hidden books, hidden scenes, and left-out types and libraries someone last chose are kept.
- **Share links** let anyone who has them watch and download. Pages ask search engines not to list them. The owner can turn a link off at any time.
- **Outside connections** go only to your BookOrbit server and, if you use them, your sign-in provider and the servers people bring. Rendering happens inside the container.

Everything is stored in the `data` volume. `docker compose down` keeps it, and `docker compose down -v` deletes it for good.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| "Open this app at …" when signing in | `PUBLIC_URL` must match the address in your browser exactly, including `https://` and any port. |
| "BookOrbit isn't answering properly" | Check that the container can reach `BOOKORBIT_URL`. |
| "This BookOrbit server lacks something OrbitWrapped needs" | Update BookOrbit to 3.13.0 or newer. |
| "BookOrbit didn't accept that key" | The key may be incomplete, expired or revoked, its owner may have lost the "Create API keys" permission, or API keys may be turned off on the server. |
| "No BookOrbit server answered there" | The other server must be reachable from the internet over `https://` with a valid certificate. The reason isn't shown to visitors on purpose. |
| No **Admin** link | The name in `ADMINS` must match the BookOrbit username exactly, including capitals. |
| "Single sign-on didn't work" | The reason is in the log: `docker compose logs orbitwrapped` |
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
| [Unbounded](https://github.com/googlefonts/unbounded), [Figtree](https://github.com/erikdkennedy/figtree) and [EB Garamond](https://github.com/octaviopardo/EBGaramond12) fonts | [SIL Open Font License 1.1](assets/fonts/OFL.txt) |
| [HyperFrames](https://github.com/heygen-com/hyperframes), which renders the video (installed in the image) | Apache 2.0 |
| [FFmpeg](https://ffmpeg.org) (installed in the image) | GPL build from [BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds), made from FFmpeg commit [`1a748fe2cd`](https://github.com/FFmpeg/FFmpeg/commit/1a748fe2cd) |
| [Chrome Headless Shell](https://github.com/GoogleChromeLabs/chrome-for-testing), which draws the frames (installed in the image) | Chromium's BSD licence and those of its parts |

The bundled music is dedicated to the public domain (CC0). Thank you to its artists:

- [Space Synth Wave](https://opengameart.org/content/space-synth-wave) by Pro Sensory
- [Cosmic Navigation](https://opengameart.org/content/cosmic-navigation) by Synth-thetic
- [Exploration Theme](https://opengameart.org/content/exploration-theme) by Cleyton Kauffman
- [Space Battle](https://opengameart.org/content/space-battle) by MintoDog

BookOrbit and Spotify are names of their respective owners.
