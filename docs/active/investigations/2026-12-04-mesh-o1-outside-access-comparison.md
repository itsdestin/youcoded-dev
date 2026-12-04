---
status: draft
date: 2026-12-04
topic: Mesh open question O1 - how a phone or laptop away from home reaches the home super-host directly
---

# O1: Reaching the home super-host from outside

## Summary and recommendation

1. The relay already carries away-from-home syncing, is already built, and needs nothing from the person. Every other option adds a setup step for the person, or an outside company, in exchange for less relay use and faster paths.
2. Tailscale and Cloudflare Tunnel each demand an account the person must create. Both break "no technical hurdle". Tailscale's free plan is also "non-commercial only" by its own words.
3. Opening the router (port forwarding) is the hardest for a normal person and the riskiest for their home network.
4. Connecting straight through the relay as a meeting point (the video-call method) needs no account and no setup, but works only about 7 to 9 times in 10 and is real work to build, especially on Android.
5. **Recommendation: ship "do nothing" (relay only) in the first release. Later, add the meeting-point method as an invisible speed-up that falls back to the relay by itself. Do not build Tailscale or tunnel support into the app. People who already run Tailscale get it for free for the browser view, which stays as decided.**

**Why.** The relay costs the person nothing and asks them to do nothing. The only things the relay lacks are size and time limits (1 GB, 30 days, 100 MiB until a second device pairs) and the load on our server. For a super-host user the relay stores nothing unless the super-host is unreachable, so the load is small. Every alternative introduces an account, an install or a router change, and each is a place "anyone" fails. The meeting-point method is the only one that adds speed without adding a step for the person, so it is the only one worth building later. The numbers behind it (70% to over 90% direct) are uncertain, which is why the relay must stay as the safety net either way.

## 1. Tailscale (and Headscale)

**What it is.** A service that links your devices into a private network, as if they were on one wifi, wherever they are. Tailscale Inc. runs the "introduction desk" that lets devices find each other. Traffic itself is locked end to end; when a direct path fails it passes through Tailscale's relay servers, still locked.

**Two ways to use it.**
- **Ask the person to install the Tailscale app.** Steps for the person: (1) install it on every device, (2) create a Tailscale account (usually "sign in with Google/Apple/Microsoft"), (3) sign in on every device, (4) on the phone, accept the VPN permission. Roughly 4 steps; all are easy for a technical person, and each is a drop-off point for a non-technical one. On Android, Tailscale takes the phone's one VPN slot, so it clashes with any other VPN the person uses.
- **Build Tailscale inside our app** (the free "tsnet" or "libtailscale" building blocks, BSD 3-clause licence, so we may bundle them). The person still needs a Tailscale account (the login page appears unless we hand out a pre-made key, which would mean us creating accounts for them or handling their keys, which we do not want). Android embedding is awkward: a wrapper project reports the standard Go building block does not work on Android without extra rights, and a third party's Android copy of the code carries a stricter licence (AGPL), so the exact copy we use matters. Uncertain; needs a spike.

**Cost.** Person: free on the Personal plan (up to 6 users, unlimited devices) but its page says it is "only suitable for non-commercial use", so a person using YouCoded for work could need to pay. Us: nothing, but we would be steering our users onto another company's account system.

**Headscale** is the open-source copy of Tailscale's introduction desk, BSD 3-clause licensed. Someone must run it on a server, and it is aimed at hobbyists, so it fails "no technical skill". A super-host could run it, but pointing every device at it is fiddly. Not a fit for ordinary people.

**What breaks.** Direct connections work "in most environments" (Tailscale gives no number; its engineers have written "over 90%" for basic tricks alone). When direct fails it relays through Tailscale, so it rarely fully fails; blocked company wifi that only allows web traffic still works through its relay.

**Privacy.** Tailscale learns which of your devices exist, their addresses and when they connect. It cannot read the traffic.

**Security in plain words.** Well-reviewed. The risk is the account: whoever gets into the Tailscale login could add a device to the person's private network. An optional lock exists but is a further step.

**We build and maintain.** If the app is installed by the person: help screens for four platforms, finding the super-host's Tailscale address, and keeping that working. If embedded: a compiled Go piece per platform, the Android work, and tracking Tailscale changes.

**Platforms.** Linux, Windows, macOS, Android all have official apps. Embedded on Android is the uncertain one.

**When it fails.** We would fall back to the relay silently. Tailscale itself usually does not fail, but being "on" or "off" is another state the person can get confused by.

## 2. Tunnels (Cloudflare Tunnel and similar)

**What it is.** A small program on the home computer makes an outbound link to the tunnel company, which gives it a public web address. Phones reach the home computer through that company's servers.

**Person's steps.** For a stable address: (1) create a Cloudflare account, (2) own a web domain and move its name records to Cloudflare, (3) install the tunnel program at home, (4) log in and name the tunnel. 4 steps, all technical, and a domain costs money. A "quick tunnel" needs no account or domain but Cloudflare says it is for testing only, has no uptime promise, does not support streaming-style live updates (server-sent events) and changes address every time.

**Cost.** Free for the tunnel itself; a domain is about $10 to $15 a year. Us: nothing.

**Terms.** Cloudflare's page (modified 2026-08-25) says traffic through a public tunnel address on free plans is bound by rules against streaming video and "a disproportionate amount of large files", and that it may redirect such content. Syncing project files could be argued either way. This is a risk of the account being restricted, and we cannot promise users otherwise.

**What breaks.** Rarely the connection itself. Breaks when the person's tunnel program stops after a restart or update, the domain lapses, or Cloudflare changes terms.

**Privacy.** Cloudflare terminates the web connection, so it could see the traffic that passes through unless our own locking is inside it. Our chats are already locked end to end by the Mesh, so contents stay unreadable, but Cloudflare would see who connects and when. This is also the "someone in the middle" the Mesh was designed not to depend on.

**Security.** Puts a public front door on the home computer, reachable by anyone on the internet who finds the address. Needs strong pairing checks (the Mesh has them) but is more exposure than any option except the open router.

**We build and maintain.** Setup guidance, tunnel installation and start-at-login on three desktop systems, status checks, and handling of address changes. Phones need nothing extra.

**Platforms.** The home side is Linux, Windows or macOS. Android is only the visitor, which is easy.

**When it fails.** Silent fallback to the relay is possible, but the person gets a half-working "outside access" they set up themselves and must repair.

## 3. Opening the router

Five variants, one idea: make the home router let the outside in, or let two devices poke a hole at the same moment.

**3a. Port forwarding by hand.** The person logs into their router's settings page and forwards one port to the super-host. Steps: find the router's address, log in with the router password, find the right menu (different on every brand), enter the computer's fixed address and a port, save, and test. About 6 steps, all technical. Fails entirely behind CGNAT (see below).

**3b. Automatic opening (UPnP / NAT-PMP / PCP).** The app asks the router to open the port itself, no person involved. Often switched off by default or by the ISP's router; double routers and CGNAT ISPs defeat it. UPnP has a bad security record (any program on the home network can open holes; researchers found hundreds of thousands of vulnerable routers) so many security guides say turn it off. We should not depend on it.

**3c. Dynamic DNS.** Home internet addresses change; a "dynamic DNS" service keeps a name pointing at the current one. Another account (often with a free plan that needs monthly confirmation) and another setup step. Needed with 3a or 3b unless the relay passes the current address along, which it can do for us.

**3d. IPv6 direct.** Newer internet addresses reach every device without port tricks, but home routers still block incoming connections by default, so the person must open a firewall rule. IPv6 is on roughly a third of the internet (2020s figure from Tailscale's article) and unevenly spread. Helpful, not reliable.

**3e. Hole-punching with our relay as the meeting point (what video calls do).** Both devices ask the relay "where am I seen from the outside?", swap that, and send to each other at the same moment so each router lets the reply in. No person involvement, no account beyond our own relay, no router settings. Success: Tailscale's engineers write "over 90%" for basic tricks; an independent 2026 measurement of a similar open-source method over 85,000 networks found about 70% once its earlier stages succeeded. So expect roughly 7 to 9 in 10. Phone networks (CGNAT with each connection getting its own random port, called "hard NAT") and office networks are the common failures. Cloudflare also offers a free address-finding service (STUN), and its relay (TURN) is free up to 1,000 GB a month but is another third party and not needed since the relay already exists.

**Carrier-grade NAT (CGNAT).** Some home and most mobile internet providers share one public address among many customers. Nobody there can forward a port. Hole-punching sometimes works through it, port-forwarding and UPnP never do. Exact shares of users behind it are not published in anything I found.

**Cost.** Free to the person and, for 3e, to us. Direct traffic bypasses our relay, which saves us money.

**Privacy.** The relay learns each device's outside address, as it does today. Nothing new is learned by others. Contents stay locked by the Mesh.

**Security.** 3a to 3d open a door at home to the whole internet. 3e opens nothing: only the device that just asked can answer, and the Mesh's locking and pairing checks still apply.

**We build and maintain.** 3e is the real work: a hole-punching library per platform (Electron has none built in; Android is hard and slow to debug, as the design notes already say), address-exchange messages on the relay, and a way to tell the two ends to give up. 3a to 3d need guidance screens per router brand, which cannot be done well.

**Platforms.** 3e on all four, with Android the hardest and least proven. 3a and 3b: home side desktop only.

**When it fails.** 3e fails closed: the attempt times out and traffic keeps flowing through the relay, with the person seeing nothing. 3a to 3d leave the person with a broken setup that looks like our bug.

## 4. Do nothing: use the app's own relay

**Person's steps.** None. It is on from the first pairing.

**Cost.** Free to the person. Us: Cloudflare storage and requests; the design notes the free allowance covers only about 5 heavy users' full 1 GB and so the relay terms (1 GB, 100 MiB start, 90-day idle erase) are still an open question for you (O15). A super-host user's relay load is small because the relay stores nothing while the super-host is reachable.

**Limits.** 1 GB per person's device set, waiting data kept up to 30 days, large chats released least-recently-used first ("Relay full"), 100 MiB until a second device pairs. For most chats and projects this is fine. Very large projects or a phone offline for weeks may hit it.

**What breaks.** Only the relay's availability (our Cloudflare account) and the limits above. Works on every network that loads a web page, including hotel, office and mobile networks.

**Privacy.** The relay sees device ids, timing and sizes, never contents (locked end to end). This is already approved.

**Security.** No new door at home. The relay is untrusted by design.

**We build and maintain.** Nothing new; already built.

**Platforms.** All four.

**When it fails.** There is nothing to fall back to, but it is the fallback for every other option. If the relay is down, devices sync again when it returns or when they meet on the same wifi.

## Comparison

| | Tailscale app | Tailscale built in | Headscale | Cloudflare Tunnel | Router (manual) | Router (auto) | Hole-punch via our relay | Relay only |
|---|---|---|---|---|---|---|---|---|
| Person's steps | about 4 | about 2 plus account | many | about 4 plus a domain | about 6 | 0 | 0 | 0 |
| Technical skill | some | some | high | high | high | none | none | none |
| Account needed | Tailscale | Tailscale | self-run server | Cloudflare plus domain | none (dynamic DNS maybe) | none | none | none |
| Cost to person | free (non-commercial) | same | server time | domain about $10-15/yr | free | free | free | free |
| Cost to us | none | none | none | none | none | none | none; saves relay | relay storage |
| Works from hotel/office/mobile | mostly, relays when blocked | same | same | usually | no behind CGNAT | no behind CGNAT | about 7-9 in 10 | yes |
| Who else sees what | Tailscale: devices, addresses | same | us/user | Cloudflare: who connects, when | nobody new | nobody new | relay sees addresses (as today) | relay: ids, timing, sizes |
| Opens a door at home | no | no | no | public address | yes | yes | no | no |
| Security risk | account takeover | same | server upkeep | exposed front door; terms risk | high | medium-high (UPnP record) | low | low |
| Our build and upkeep | guidance, 4 platforms | Go piece, Android risk | high | install and watch, 3 desktops | per-router guidance | small | large, Android hardest | none |
| Platforms | all | Android uncertain | all clients | desktop home side | desktop | desktop | all, Android hardest | all |
| On failure | silent relay fallback | silent relay fallback | same | silent fallback but person must repair | person left with broken setup | silent | silent relay fallback | n/a (is the fallback) |
| Fits "anyone, no accounts, no subscription" | No | No | No | No | No | Mostly | Yes | Yes |

## Uncertain or not verified

- Tailscale's own "over 90%" is a blog author's estimate, not a measured rate. The 70% figure is a measurement of a different (IPFS) project, used only as a guide.
- Whether Cloudflare's rules would actually restrict end-to-end locked chat traffic was not settled by any page I could find; community answers disagree.
- The Android behaviour of embedded Tailscale comes from third-party wrappers, not Tailscale's own docs.
- Tailscale's "non-commercial" wording and Cloudflare's rules change; recheck before any commitment.
- No source found for the share of users behind CGNAT, or for UPnP being off by default in current routers (Tailscale says it "may be" disabled).

## Sources

- Mesh design: `docs/active/design/2026-11-07-mesh-sync/design.md` (sections 1, 2.5, 5.10, 13 O1, O15), `decided-sources.md` (2.5, 2.9), `connection-options.md` (options B and C, already noted: Tailscale non-commercial, hole-punching 80-90%).
- Tailscale pricing and Personal plan terms: https://tailscale.com/pricing (fetched 2026-12-04)
- Tailscale tsnet (account or auth key needed): https://tailscale.com/kb/1244/tsnet (2026-12-04)
- Tailscale connection types, direct vs relayed, NAT-PMP and UPnP advice: https://tailscale.com/kb/1257/connection-types (2026-12-04)
- Tailscale on how NAT traversal works (over 90%, CGNAT, IPv6, UPnP): https://tailscale.com/blog/how-nat-traversal-works (2026-12-04)
- libtailscale (BSD-3) and Android wrappers, AGPL fork note: https://github.com/tailscale/libtailscale and https://pkg.go.dev/github.com/BARGHEST-ngo/MESH/android-client/libtailscale (search result summary; wrapper claims at https://pub.dev/documentation/tsnet_flutter/0.3.0)
- Headscale (BSD-3, single tailnet, hobbyist aim): https://github.com/juanfont/headscale (2026-12-04)
- Cloudflare quick tunnels (no account, testing only, no SSE, 200 requests): https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/ (2026-12-04)
- Cloudflare video and large-file rules on Tunnel, page modified 2026-08-25: https://developers.cloudflare.com/fundamentals/reference/policies-compliances/delivering-videos-with-cloudflare/
- Cloudflare dropping old section 2.8, 2023: https://blog.cloudflare.com/updated-tos/
- Named tunnels needing a domain on Cloudflare (secondary sources): https://flaviocopes.com/cloudflare-tunnel/ and https://itsfoss.com/cloudflare-tunnels/
- Cloudflare STUN free, TURN 1,000 GB then $0.05/GB: https://developers.cloudflare.com/realtime/pricing/ and https://developers.cloudflare.com/realtime/turn/faq/
- Hole-punch measurement (about 70%): https://arxiv.org/html/2510.27500v1 and https://probelab.io/blog/can-libp2p-punch-through-nats/
- UPnP risks: https://www.akamai.com/blog/security/upnproxy-eternal-silence and https://kb.cert.org/vuls/id/184540
