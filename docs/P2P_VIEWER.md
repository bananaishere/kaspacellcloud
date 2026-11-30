# Browser-native website viewer

Implemented locally on 2026-11-04 on `feature/browser-peer-protocol`. No new real
wallet signature or payment was performed by the agent for this milestone.

**Next local milestone implemented:** [author-signed stable P2P links](P2P_SIGNED_VERSIONS.md)
use a separate `tn10-a-…` application origin, verified CREATE/UPDATE chain and
highest-observed revision checks. Existing immutable links below keep their
original behaviour. Stable-site navigation re-resolves the head before serving.

**Peer redundancy added:** [WebSocket replication](PEER_REPLICATION.md) supplies
multiple pinned read destinations. Viewer connections are checked concurrently;
the highest matching signed history is selected. A real browser reconstruction
and stable-link resolution passed with the original peer stopped.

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

## Cloudflare viewer

`viewer/cloudflare.mjs` serves the viewer bootstrap and its assets from the same
Cloudflare Worker, on isolated publication hostnames. There is no separate static
viewer deployment. Configure wildcard DNS/TLS for `*.kaspacell.cloud` and keep the
viewer origin separate from the wallet/authentication origin. The default public
build uses:

```text
VITE_VIEWER_URL=https://{site}.kaspacell.cloud
```

## Cloudflare and short links

The production Worker serves publication viewer assets on hostnames such as
`tn10-a-<id>.kaspacell.cloud`. Attach the proxied wildcard DNS record and the
Worker route `https://*.kaspacell.cloud/*`. Keep the exact main domain attached
to the Worker as its existing Custom Domain. The viewer hostnames are first-level
subdomains. Confirm a viewer hostname has a valid TLS certificate before turning
on publishing links. The Worker accepts only the publication hostname pattern
on this wildcard and exposes only the viewer bootstrap and its assets there.

For short links, create a D1 database, apply `cloudflare/short-links.sql`, and bind
the database to the Worker as `PUBLICATION_LINKS`. Use an existing D1 binding
in the dashboard or declare it in Wrangler with the account's database ID.
The production Workers Build in this repository defaults to these values.
They can also be supplied explicitly to a public build:

```text
VITE_VIEWER_URL=https://{site}.kaspacell.cloud
VITE_SHORT_LINKS=true
```

On the official domain, **Copy link** uses `/<name>/<id>` when the registry can
save the link, and copies the full link if the registry is unavailable. The
registry stores public routing details only. An app short link resolves to its
separate origin and verifies the latest signed revision from the nominated
peers. A file opens in the read-only explorer on the official domain. Links
issued on Testnet remain bound to Testnet. Opening links never changes a
release or asks the wallet to sign.

On an existing terminal node, add `https://{site}.kaspacell.cloud` to
`viewerOrigins` and restart the node. The Windows operator update adds
the rule automatically. Do not put the viewer template in `origins`.

The wallet deployment rejects an insecure or localhost viewer URL and a template
without a publication hostname. Each peer must be Internet-reachable over WSS
with a valid certificate and its matching read-only viewer template configured.
These are static UI and community-peer endpoints, not a new central ingestion
API. A Cloudflare alias or public Kaspa RPC does not supply CellCloud file storage.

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
- Share the complete link produced by **Copy link**, including `/_viewer/#...`.
  A fresh browser cannot reconstruct from a bare internal `/dashboard` URL:
  it lacks the full manifest and pinned peer descriptors. After opening the
  complete link, internal routes and their refreshes work in that browser.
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

### Real Testnet-10 publication — 2026-11-04

The user completed a real signed payment and supplied the public P2P link for
**Teste site P2P**. The agent did not sign or broadcast a transaction. The wallet
provider was not independently identified in this verification.

```text
Manifest: 081f043b0c2e4545d765c8dc4e3c0d7be9be34e2700144937e11e4ef6575ce3d
Merkle root: 82027d7178cd637470126c98b36802de0c7d7ac634c935074063c573eb78808f
Transaction: 850abbc144114d04a0a3a7b30222995e02b39178aea06a80285a9d8059cc00e2
```

Read-only verification checked the persisted peer job, validated the manifest
root and transaction signatures with the native SDK (one verified input), then
queried Testnet-10 wRPC acceptance. The transaction was accepted with 600 blocks
of depth at that check. The price was 50 tKAS: 2.5 tKAS treasury and 47.5 tKAS
pool. No additional payment was requested or sent.

A browser without this publication cached first rejected the bare `/dashboard`
route with an instruction to reopen the original P2P link. Opening the complete
link then reconstructed the 1,697-byte ZIP from the real peer, verified its
source bytes and rendered the site. Visible checks passed for the relative ES
module, dynamic import, root JSON resource, image and blocked local wallet API.
Navigation to `/dashboard` and a full page refresh both passed.

This establishes the real local payment-to-P2P-viewer path, separately from the
simulated integration evidence above. The peer and viewer are still localhost
services: this is not a public WAN/Cloudflare availability test. Provider-specific
coverage for both wallets on this new path, cancellation/reload recovery and
public reachable peers remain separate checks. Do not repay this publication or
the confirmed legacy KasRegister manifest. Read-only viewing never asks for a
wallet signature. Mainnet payments remain blocked.

### Recovery publication — 2026-11-04

The user's second real publication, **Teste recuperação P2P**, has a persisted
`CONFIRMED` peer receipt (22 blocks at its saved check):

```text
Manifest: af9fa4f1eb7d1ba85b00b93b5acf74fbc4ce317f3f4f02f7f2dd0385cc6903ff
Transaction: 3d74326a9911c6fdc2d5b9c90ba585d1f3203ba1b65192036c3a9a7d4a320ab3
```

The receipt records 50 tKAS, split 2.5/47.5, an existing signed transaction and
submission intent. The complete public viewer link reconstructed and verified
`CellCloud-P2P-Recovery-Test.txt` (304 bytes), displaying it in Drive mode.
The user previously reported KasWare's approval error
`rpc.connect attempt 1 exceeded its timeout`; completion does not identify the
underlying extension RPC failure as fixed. No agent signature or submission was
performed.

Following the page-reload/reconnect/resume instructions, the user supplied the
restored **Deploy confirmado** dialog and copied viewer link. It preserved the
same manifest and transaction above, with a 0.004217 tKAS fee and Merkle root
`d8ab9c806d43a4d53bd4a32a1cd6b179d9e40987503b199049fb110ba233d7a9`.
This verifies the reported confirmed-receipt recovery after page reload without
a new payment step. It does not establish recovery before submission, an audit
of the account's complete transaction history, or explicit signature rejection;
those remain distinct manual checks. Do not repay this publication.

### Explicit rejection and resume before submission — 2026-11-04

For the separate **Teste recusa e retoma.** publication, the user explicitly
rejected KasWare's request and reported the app message
`Pedido recusado. Nenhum envio foi iniciado.` The user then approved a new
signature for this same publication:

```text
Manifest: aa4006f4ba7b079ca3280cc131eb94f397ab604adc0efac7b6e21ae2b9d2de4f
Merkle root: e8877954600a146be564761b3278c5a7e2dc7db5bec5af0f1ba8d1579aa23a65
Transaction: d44f4b7049e40762a2c1ce97f8ddd9b750ff623a51ba89e27c52c322a372541e
```

The agent checked the persisted peer receipt: `SIGNED`, signed bytes present,
50 tKAS price, and no submission intent. After instructions to reload, reconnect,
authorise the same node and resume this record, the user confirmed that the
**Confirmar envio** screen returned without another wallet signature request.
This establishes the manual rejection/retry and pre-submission resume checks
for KasWare on the direct P2P path. It is not a confirmed payment for this
publication; explicit submission was deliberately left to the user. No agent
wallet approval, signature or broadcast was performed. Kastle coverage on this
new path remains a separate manual check.

## Recarregamento forçado (Ctrl+F5)

O servidor do visualizador entrega o bootstrap isolado quando uma navegação HTML
chega diretamente a `/` ou a uma rota interna sem passar pelo Service Worker.
O bootstrap recupera do IndexedDB o link completo previamente guardado, valida
a origem, rede, manifesto/autor e peers fixados, preserva o caminho e volta a
verificar o estado assinado antes de abrir o site. Não pede assinatura, upload
ou pagamento. Assets ausentes, APIs e origens de publicação inválidas continuam
recusados; o fallback não serve ficheiros da app da carteira.

Num navegador novo ou depois de apagar os dados do site é necessário abrir uma
vez o link P2P completo: o visualizador não inventa o autor nem os peers a partir
do prefixo curto do hostname. É mostrada uma instrução para reabrir esse link.

Correção de 6 novembro 2026: 195 testes aprovados e build concluída. O ensaio
HTTP cobre navegação direta sem Service Worker; a recuperação do link guardado
foi confirmada no navegador com o site restaurado da versão 2.

O ensaio manual revelou depois `VIEWER_SERVICE_WORKER_TIMEOUT` apenas com
Ctrl+F5: um worker já ativado não voltava a reclamar o documento sem controlador.
O bootstrap passou a pedir `claimViewerClient` ao worker atual; esse pedido só
é aceite de um cliente do bootstrap na mesma origem. Continua a exigir que o
controlador e o worker ativo sejam exatamente os esperados. Se o browser mantiver
o documento fora do controlo, faz uma única navegação normal de recuperação,
preservando o link completo e a rota; não desregista workers nem apaga caches.
Uma segunda falha é apresentada, sem ciclo de redirecionamentos. O utilizador
confirmou que Ctrl+F5 voltou a funcionar após esta correção.

Regressão: 199 testes aprovados e build concluída. Novos testes cobrem o worker
ativado sem controlador, repetição do recarregamento, controlador diferente,
atualização redundante, origem não autorizada e limite de uma recuperação.

## File explorer previews (local revision, 6 November 2026)

Generic publications (including ZIPs without a root index.html) have a searchable
file list, original download and passive previews for common images, video, audio
and UTF-8 notes. Single compatible files open their preview immediately. ZIPs
with a root index.html retain website mode. Public website mode has no ZIP download
button; this is presentation, not confidentiality or prevention of copying.

Media previews use manifest-verified Blob sources and the browser player. Video
codec support still depends on the browser. Text (TXT, Markdown, JSON, CSV, logs
and YAML) is rendered as textContent, never HTML, with a 256 KiB display limit;
the complete original remains downloadable. Raw media ranges use Blob slicing
without allocating the entire source in an ArrayBuffer. ZIP extraction retains
the CRC/size bounds and raw source SHA-256 validation.

Bootstrap CSP permits local blob images/media only; executable blob scripts and
embedded frames remain blocked. Local browser checks covered image decoding,
MP4 playback, archive previews, search, text display and original ZIP download
with exact manifest-bound SHA-256. No real wallet request or payment was made.


## Leitor PDF local

O explorador de ficheiros apresenta PDFs em canvas com PDF.js 6.5.438, servido pela própria app. O documento vem dos bytes já reconstruídos e verificados, sem serviço externo de visualização. Navegação de páginas e zoom; sem scripting, formulários, anexos ou camada de links. O worker e os recursos de fontes/CMaps pertencem à mesma origem. Mantêm-se bloqueados iframe, object e scripts blob.

Limites: 32 MiB por PDF para pré-visualização, até 1.000 páginas e 8 milhões de pixels por canvas. Apenas uma página é desenhada de cada vez; trocar de ficheiro cancela o desenho e destrói o worker do documento. PDFs inválidos, protegidos por palavra-passe ou com recursos não suportados podem ser descarregados no formato original. O parser não altera os bytes usados no download.
