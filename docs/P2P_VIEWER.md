# Browser-native website viewer

Implemented locally on 2026-11-04 on `feature/browser-peer-protocol`. No new real
wallet signature or payment was performed by the agent for this milestone.

## Complete read path

1. The **Nodes** panel produces a public link with network, full manifest hash,
   cosmetic publication name and up to four peer URLs with pinned identities.
   The completed payment dialog can open this link directly. No operator upload
   token, wallet factor or private key is included.
2. A separately hosted static viewer verifies the signed peer handshake and
   retrieves only a confirmed public manifest. It reconstructs cells using the
   browser worker and verifies the file SHA-256. No lab REST API is involved.
3. The original public blobs and immutable manifest are committed to IndexedDB.
   Files above 64 MiB use temporary OPFS storage during reconstruction. Temporary
   files are removed after the public cache commit or a handled failure.
4. The viewer independently verifies the cached source hashes and ZIP directory.
   A root `index.html` opens as a website; generic ZIPs show a file explorer and
   an **original ZIP download**. Standalone HTML is also supported.
5. A Service Worker serves local website paths at the publication origin's root.
   CSS, ES modules, dynamic imports, images, JSON, MIME types, HEAD, single byte
   ranges and extensionless SPA navigation are supported. Missing JS/CSS returns
   404, never a misleading HTML fallback. Only navigation gets a SPA fallback.
6. On worker restart, cached manifests and raw source hashes are checked again.
   ZIP resources are extracted from the verified original archive with length
   and CRC checks; a mutable derived file index is never trusted as proof.

### Origin isolation

The wallet frontend and every public publication use separate browser origins.
The default local template is:

```text
http://{site}.viewer.localhost:5192
```

`{site}` becomes `tn10-<first 32 manifest hex characters>` or `main-<...>`.
The full 256-bit manifest hash remains in the public viewer link and cache record;
the 128-bit hostname prefix selects an isolated origin and is checked on load.
The network is bound in both places. A mismatching hostname is rejected.

Published code has its own local storage and cannot access the wallet frontend's
DOM, local storage, operator token or vault factors. Links use `noopener` and
`noreferrer`. There is no wallet SDK or transaction route in the viewer build.
This is origin isolation, not a claim that an arbitrary published website is safe.

Publication responses have a CSP sandbox, same-origin resource policy and nosniff.
Scripts, styles, fonts and images come from the verified bundle (data/blob image
URLs are allowed). Configured HTTPS data APIs and WSS RPCs remain usable under
normal browser CORS rules; their live responses are not Merkle-verified website
assets. Local HTTP APIs, remote executable assets, embedded frames, ordinary form
submissions and publication-controlled workers are not enabled. A PWA's own
Service Worker is not registered over CellCloud's serving worker.

The peer's viewer-origin template is **read-only**, even if someone supplies a
valid operator token from that origin. Upload/review/authorisation/submission
intent routes stay on the explicitly authorised wallet frontend origin.

## Local operation

The signed-alias launcher now starts the existing frontend/API/gateway and a
static-only viewer process:

```powershell
node --env-file=.env.testnet.local scripts/dev-ownership.mjs --payments --updates
```

The viewer can also run independently after a build:

```powershell
pnpm build
pnpm viewer
```

Its only network files are the viewer bootstrap, CSS, browser codec worker and
serving worker. It cannot proxy `/api`, serve `runtime.js`, load the wallet SDK or
expose private files. Public website responses come from the browser's verified
cache, not from server-side ZIP extraction.

The direct peer CLI permits the local publication origins in read-only mode by
default. To configure another viewer domain, use:

```text
--viewer-origin-template https://{site}.viewer.example.com
```

Do not add these wildcard publication origins to the peer's full-access `--origin`
list. The template is deliberately a separate read-only policy.

## Vercel preparation

`vercel.viewer.json` prepares a **separate static viewer deployment** with output
`dist/viewer`. It is not the wallet project's `vercel.json` and was not deployed
by this change. Configure wildcard DNS/TLS for the publication viewer domain,
separate from the wallet/authentication domain, then set the wallet frontend's
public build setting:

```text
VITE_VIEWER_URL=https://{site}.viewer.example.com
```

The wallet deployment rejects an insecure or localhost viewer URL and a template
without a publication hostname. Each peer must be Internet-reachable over WSS
with a valid certificate and its matching read-only viewer template configured.
These are static UI and community-peer endpoints, not a new central ingestion
API. A Vercel alias or public Kaspa RPC does not supply CellCloud file storage.

## Explicit limits

- Original storage/download: existing P2P content limit remains 5 GiB.
- Website ZIP inspection: 1,000 directory entries, directory <=4 MiB, methods 0/8,
  ZIP64 metadata supported, no encrypted archives, symlinks, duplicate/traversal
  names or mismatched local headers.
- Website viewing: <=500 MiB expanded and <=64 MiB per resource. These limits are
  shown on the Nodes upload panel. Larger opaque archives can still be stored
  and downloaded, without a promise of website rendering.
- The viewer's `_viewer/` and `viewer-sw.js` names are reserved.
- Node/Express/PHP/database source in a ZIP is not executed. Backend-dependent
  features require an existing compatible endpoint or a separate migration.
- Once cached, a site can survive peer unavailability in that browser. A fresh
  browser still needs a reachable peer; browser cache is not network replication.
- No new automatic storage reward distribution, public peer discovery, UPDATE
  state protocol, private-vault viewer or Mainnet payment capability is enabled.

## Evidence and remaining manual check

Browser integration used a local peer with an explicitly simulated acceptance
adapter and an unfunded public fixture key. The peer did not call Kaspa or any
wallet. This verified:

- signed peer connection, reconstruction and cache verification;
- root CSS/image/JSON resources, relative ES module and dynamic import;
- root pathname, client navigation to `/dashboard`, and refresh of that route;
- blocking a request to the local wallet app API;
- continued rendering after the fixture peer was stopped;
- generic ZIP explorer and downloaded original SHA-256 equality;
- opening the previously prepared 57-file KasRegister frontend through P2P,
  including its logo/images. This does not validate its separate business API.

Automated tests cover corrupt cache bytes, CRC/length failures, archive path and
size limits, reserved resource names, MIME/ranges/SPA rules, origin mismatches,
viewer read-only permissions and the static server's file allowlist.

Final local regression run: 153 tests passed and the production build completed.
It also caught and fixed an existing clock-sampling race in ownership challenges:
`expiresAt` now derives from the same `issuedAt` sample, so a one-millisecond clock
advance cannot create a challenge longer than the verifier's 120-second maximum.
The regression test advances the clock on every read. Prices and UPDATE rules
were not changed.

An archive that cannot be safely listed/rendered can still offer its hash-verified
original as an opaque download. It is not silently executed as a website.

Still required: a **real KasWare/Kastle Testnet-10 deploy through Nodes**, followed
by the new **Open P2P content** action. Use a small independent test publication;
do not repay the already confirmed legacy KasRegister manifest. Read-only viewing
never asks for a wallet signature. Mainnet payments remain blocked.
