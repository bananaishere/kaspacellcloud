# Browser → CellCloud peer: first vertical slice

Status: development branch `feature/browser-peer-protocol`. The existing local
lab, paid UPDATE bands, stable aliases and KasWare vault workflow remain in place.
Public P2P uploads are now available in **Deploy**, with pending and completed
records in **Library / Biblioteca**. **Nodes / Nós** retains operator settings
and read diagnostics. Author-signed stable links and paid UPDATE now also work
on this transport; legacy signed-version and vault paths remain available.
See [signed P2P versions and manual test](P2P_SIGNED_VERSIONS.md) and
[P2P workspace](P2P_WORKSPACE.md).

## Implemented boundary

```
React browser ── native KasWare/Kastle ── reviewed signature
      │
      ├── official browser Kaspa SDK ── wRPC ── Kaspa Testnet-10
      │                                    explicit submit only
      └── file worker ── WebSocket/WSS ── independently operated CellCloud node
           128 KiB RS 10/30                 quota + disk + RPC payment check
```

There is no lab REST API in this new transfer/payment/reconstruction path.
Kaspa RPC nodes confirm transactions; CellCloud peers store file bytes. The
browser never supplies private wallet keys. A storage node has a separate
Ed25519 identity, not a key that controls wallet funds.

### Browser

- Two-pass bounded file reads: analyse stripes of at most 1.25 MiB, retain only
  manifest metadata, re-encode one stripe at a time during transfer. 30 cells of
  exactly 128 KiB per stripe. The codec and transaction engine are shared with
  the tested Node implementation.
- Browser SDK 2.1.0 is copied unchanged from the official release; archive digest
  and file checksums are in `vendor/kaspa-web/`. It is loaded on first RPC action,
  from the application's own origin, without a third-party JavaScript CDN.
- SDK `RpcClient` runs in the browser Window. Its workflow-core 0.18 persistent
  timer initialisation panics in DedicatedWorkers (`window().unwrap()` in
  upstream `core/src/wasm/overrides.rs`). File processing remains in a worker.
- Official Resolver is attempted with a bounded wait; TN10 has a previously
  Resolver-discovered public fallback, independently checked for network, sync
  and UTXO index. An explicit custom WSS endpoint is supported. Explicit URLs
  are not silently replaced. Only connection attempts are retried, never wallet
  signatures or submissions.
- Native KasWare/Kastle `signReview` preserves independent recipient, amount,
  UTXO, fee and payload checks. The node separately checks the same transaction
  against its own RPC snapshot and native Schnorr verifier.
- Review, sign, explicit send and confirmation stay in one dialog. A journal
  stores only node/manifest/account/transaction identifiers; never the upload
  token, vault factor or password.
- Public content links contain a cosmetic name, immutable manifest ID, network,
  peer URL and node identity pin. Open the link, connect the pinned peer, and use
  the explorer to reconstruct/download. Arbitrary HTML is never executed in the
  wallet app's origin. Immutable links remain valid. An optional author-signed
  stable link selects a version only after verifying its signed ancestry and
  matching confirmed payment; see the signed-version guide above.
- Retrieval verifies each cell, decodes with any ten valid positions, and checks
  the final file SHA-256 before committing the download. Downloads >64 MiB use
  a native direct-to-disk save picker (currently Chrome/Edge). Smaller downloads
  can use a Blob. The API accepts a list of peers for retrieval fallback.

### Node

- `peer/cli.mjs` is a standalone daemon with its own directory and configurable
  network, port, quota, origins, RPC and optional TLS files. It does not start
  the lab coordinator or gateway. One process owns a directory via a lock file.
- A nonce-bound signed handshake is independently verified in the browser. The
  first identity must be reviewed; later identity changes are rejected. A signed
  hello proves key control, not that an unknown operator is trustworthy.
- Explicit browser-origin allowlist plus a private upload token. Origin is not
  authentication; the token is checked separately. This first private/operator
  node does **not** offer permissionless public write admission.
- Bounded WebSocket frames, disabled compression, connection/request limits,
  heartbeat, serial durable writes, quota reservations and content-addressed
  cells. Cell acknowledgements follow hash/proof checking and file fsync/rename.
  Unix also fsyncs the containing directory; Windows does not expose that step.
- Staged uploads are not public. A complete local copy is required before payment
  review. SIGNED records preserve the reviewed plan, signed transaction, node RPC
  checkpoint and exact transaction hash. Only independent acceptance with at
  least ten following chain blocks makes content publicly retrievable.
- `beginSend` durably records the first explicit submission intent before the
  browser submits to wRPC. The node never broadcasts. A repeated send request is
  refused. Confirmation/resume only checks the existing hash. Before any send
  intent, a saved signature can be restored with fresh UTXO checks and a renewed
  review expiry, without selecting new inputs or signing again.
- Restart reuses identity, token, manifests, cells and receipts. An explicit
  recheck that reports no canonical acceptance removes current public access
  but retains the signed receipt and prior confirmation evidence. Long pruning
  gaps remain a limitation: a pruned checkpoint is not proof of a failed payment.

## Start locally without changing port 5191

From the repository, Node 24 and dependencies installed:

```powershell
pnpm build
pnpm peer-node --network testnet-10 --port 6091 --data .local/browser-peer-node --quota 1073741824
```

The existing frontend stays at `http://127.0.0.1:5191/#nodes`. The new node is
`ws://127.0.0.1:6091/peer`. No previous lab data is moved. The daemon logs its
public identity and the path to its private token file; it never logs the token.
Read `upload-token.private.json` locally and enter its `token` in the peer upload
field. The UI clears it after authentication. Do not commit or share this file.
The node data directory must be private and excluded from Git/backups intended
for publication. The default `.local/` directory is already ignored.

Optional direct RPC:

```powershell
pnpm peer-node --network testnet-10 --port 6092 --data .local/peer-b --origin http://127.0.0.1:5191 --rpc wss://YOUR-TN10-WRPC
```

Gracefully stop with Ctrl+C. After an unclean termination, verify that the old
process is gone before manually removing that data directory's `node.lock`.
The node fails closed instead of guessing whether a live owner can be replaced.

### Local manual wallet check

1. Open **Deploy → Public P2P**, connect the local peer, compare its identity with its log and
   approve it. Enter the operator token. Connect KasWare/Kastle via the top button
   on **testnet-10**, using a payer distinct from treasury and pool.
2. Select a small public file/ZIP and name it; **Prepare P2P deploy**. The worker
   analyses and transfers first. The review then shows the size-derived tier,
   total, fee, 10/90 recipients, manifest and aggregate Merkle root.
3. Review and sign in the extension. No send occurs from signing. Explicitly
   confirm **Submit test payment**, then **Check confirmation** until >=10 blocks.
4. Open the named **P2P content** link in a fresh tab. The isolated viewer connects
   the pinned peer and reconstructs the site or shows Drive mode. The upload
   token is unnecessary for confirmed public reads. The Library keeps the name,
   pending/completed state, copy-link action and explicit receipt verification.
5. Decline a signature, retry, reload before sending and reload after sending.
   Resume the saved record from Library. The transaction hash must stay the same after a send
   intent and no second wallet/payment request should be generated.

Automated tests use public unfunded fixture keys and deterministic RPC responses;
they are not evidence that a real wallet payment was made on this new path.

Local verification on 2026-11-04: signed browser→peer handshake and browser wRPC
`getServerInfo` on testnet-10 succeeded. The compiled app build and 147 automated
tests passed, including native browser-WASM/Node transaction equivalence,
restart recovery, parity-only retrieval and duplicate send-intent rejection.

The legacy gateway's ZIP extraction remains bounded to 1,000 entries and a
4 MiB central directory. These are entry/metadata limits, independent of the
5 GiB upload-size limit. Oversized directories are now rejected locally before
upload; old complete-but-rejected sessions are marked FAILED at load without
deleting bytes, freeing their active-upload slots. Compiled website assets should
have `index.html` at the ZIP root. The new direct-file path can preserve an opaque
ZIP without unpacking it. Neither path executes a Node/Express server or database
just because its source code is included in an archive.

## Cloudflare and Mainnet

The frontend/worker/SDK assets build as static files for Cloudflare. From an HTTPS
frontend, configure an independently reachable **WSS** peer with a valid TLS
certificate and add the exact Cloudflare origin to its `--origin` list. For example:

```text
node peer/cli.mjs --network testnet-10 --host 0.0.0.0 --port 8443 --data ./private-node-data --origin https://YOUR-APP.kaspacell.cloud --tls-cert /path/fullchain.pem --tls-key /path/privkey.pem
```

TLS can instead terminate at an operator-controlled WSS reverse proxy. Do not
disable certificate validation or treat a public Kaspa RPC as a CellCloud peer.
Plain `ws://localhost` is deliberately refused from the HTTPS frontend. A browser
cannot turn a private localhost peer into an Internet node. No public CellCloud
peer has been provisioned, advertised or verified by this change.

Network namespaces and checks are shared (`testnet-10`/`mainnet`). Mainnet permits
read/network checks only. Mainnet uploads/payments are blocked in browser policy,
transaction construction and node admission. A valid audited Mainnet pool and
production protocol validation are still missing; a selector does not enable it.

## Remaining migration work

Operator configuration, read-only diagnosis and local standby preparation now
have a [dedicated guide](OPERATOR_NODE.md). The current lab remains unchanged.

- Real KasWare and Kastle Deploy/UPDATE/authorship passed; Kastle also exercised
  the paid-UPDATE reload/resume sequence. See [signed versions](P2P_SIGNED_VERSIONS.md).
- Two local WebSocket peers now provide full replication, repair and signed-state
  reconciliation: [configuration and real failover results](PEER_REPLICATION.md).
  WAN, independent machines and distributed write quorum remain untested/unimplemented.
- Website viewing is now implemented in the [isolated P2P viewer](P2P_VIEWER.md).
  Deploy/Library integration, signed aliases and paid UPDATE are implemented.
  Author-signed rollback now appends a new revision without another payment:
  [restore and signed storage acknowledgements](P2P_RESTORE.md). Vault migration remains. Existing versions stay accessible
  through the lab; their rules were not replaced.
- Reliable long-term receipt recovery beyond pruned RPC checkpoints, signed peer
  receipts, admission/replay/abuse protections for an open community, transport
  discovery/relays (WebRTC/libp2p), open-network consensus, and verifiable
  storage challenges plus a separately validated operator reward mechanism.
- Large-file, low-memory, interrupted-write and WSS browser tests on independent
  systems. The 5 GiB guard is a protocol limit, not a completed 5 GiB browser trial.

Do not describe this milestone as a finished serverless network or Mainnet-ready
release. It removes the lab API from one complete public-file path and supplies
the first independently runnable browser-compatible storage peer.
