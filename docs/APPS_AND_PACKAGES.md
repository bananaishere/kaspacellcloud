# Apps and public package inspection

Local milestone, 2026-11-04, following `c1cfbb1` on
`feature/browser-peer-protocol`. No real wallet approval, payment or public
deployment was performed by the agent for this change.

## Organisation and upload

- **Apps** (`#applications`) lists public P2P app records; **Library** (`#apps`,
  retained for bookmark compatibility) lists other public P2P files and the
  existing versioned-address workspace. Both lists use the connected account
  and network and separate pending/completed records.
- **Publish app** starts the existing Deploy form with **Apps · P2P** selected.
  **Files · Library**, **Versioned address** and **Private Vault** remain
  available. Detecting a web package offers **Prepare publication in Apps**;
  accepting preserves the file and name rather than restarting the upload.
- Inspection runs locally in a separate cancellable worker before any public
  upload or payment. It also gates the legacy public publish/UPDATE form. It
  does not inspect plaintext as public content in the private-vault workflow.
- Standalone HTML and ZIPs with a root `index.html` are web candidates. Source
  projects, JSX/TypeScript entry scripts, missing entry JS/CSS and remote
  executable dependencies receive actionable findings. Merely detecting an
  entry page does not prove that the whole app or its backend works.
- Supabase/Firebase/Resend references are informational. Remote styles/fonts
  and relative `/api` calls require review: the viewer restricts remote styles
  and does not create an application server. Configure external HTTPS services,
  permissions and authentication redirects in the app's build and test them.
  No third-party service is provisioned or contacted by inspection.

## Public package guard and limits

Recognised private paths (including `.env` variants, operator/service credential
files, key containers, `.git` and `node_modules`) and known secret patterns block
publication. Content checks include PEM private keys, recognised secret API-token
formats and administrative Supabase JWTs. Public/publishable configuration is not
automatically treated as a secret. `.env.example` is allowed by filename but its
contents are still checked. Findings expose codes/paths, never matched values.

ZIP inspection reuses the viewer's bounded parser and verifies each inspected
entry's decompressed length and CRC using streaming extraction without retaining
the output. Limits remain 1,000 entries, a 4 MiB directory, 500 MiB expanded and
64 MiB per resource. Text scanning is bounded to 128 MiB per package; root HTML
inspection is bounded to 512 KiB. A display limit of 40 findings cannot suppress
later blocking findings.

Archives beyond inspection limits, unsupported opaque archives and nested
archives are explicitly identified as uninspected or partly inspected. They
cannot silently qualify as Apps. The existing public-file storage path remains
available with explicit review where structurally safe to offer an opaque file.
Nested archive contents are not recursively scanned; their review notice is
mandatory. No file is silently removed or rewritten.

This is a frontend prevention measure for accidental publication, not a claim
that arbitrary content is safe. It is not malware analysis, a complete secret
detector, a code/security audit, or a protocol-wide admission guarantee for
custom clients. Encoded secrets, arbitrary binary content and runtime behaviour
can escape pattern checks. Public frontend bytes are still downloadable. Keep
secrets in a protected backend and enforce data permissions there.

## Existing publications and payment recovery

Apps classification is **public journal metadata**, not an access-control claim.
It does not change the immutable manifest, Merkle root, cell bytes, pricing,
transaction or network configuration. New inspected web packages are tagged
`app`; old `.html` records can be inferred, while unclassified old ZIP records
stay in Library. Selecting the same original ZIP again with the same account
and peer reuses an existing signed receipt and can classify it in Apps without
paying again. Losing browser history is not repaired by this classification.

Read-only recovery now handles historical payment reviews whose approval window
expired. Manifest, owner, recipients, amounts, signed transaction shape and
transaction ID are checked without renewing the stored authority to submit.
An unsubmitted signed draft still needs the peer's fresh UTXO checks and renewed
review; a historical submitted receipt only resumes its existing transaction.
RPC pruning/availability limitations are unchanged.

## Signed mutable addresses: next protocol milestone

New P2P app links are still **immutable**. The old local signed-address UPDATE
and rollback paths and their size-based prices remain intact. The direct peer
currently exposes immutable manifests/cells/receipts, not an author-signed head
index. Adding an Apps tab does not create such an index.

The migration must carry author-signed CREATE/UPDATE histories, parent/revision
and fork/replay checks, matching confirmed UPDATE-payment reservations and state
replication/reconciliation to direct peers. The viewer must independently verify
the active signed head before selecting the new immutable manifest and serving
it on an isolated stable application origin. Avoid replacing this with a mutable
browser bookmark or an unsigned peer pointer. Public HTTPS/WSS deployment and
independent peer availability remain separate infrastructure tests.

## Verification

168 automated tests passed and the production build completed. Regression checks
cover classification without rewriting identifiers, public/secret configuration,
chunk-boundary secret detection, source builds, missing resources, mandatory
review, CRC failures, finding-limit bypass prevention and historical receipt
expiry without new submission authority. Existing UPDATE/vault/wallet tests pass.

Browser checks on the real local frontend covered the new Apps route, preserving
the selected ZIP while switching destinations, recognising the small public site
test and blocking a harmless `.env` fixture before upload. The previously built
57-file KasRegister frontend was also inspected locally: it is a web candidate
with review notices for external fonts/styles and relative backend calls. Its
business API and authentication were not validated by package inspection.

The isolated workspace fixture verified one confirmed app in Apps, two pending
files in Library, separate counters and account filtering, recovery of a
confirmed receipt with an expired review, and return from its dialog to Apps.
It uses unfunded public fixture keys and simulated RPC acceptance, with no real
wallet, Kaspa network connection or transaction submission.
