# Deploy and Library integration

For the subsequent Apps tab and public package guard, see
[Apps and packages](APPS_AND_PACKAGES.md). The paths and verification below
describe the preceding workspace milestone.

Author-signed stable links and paid UPDATE on the direct transport were added
after that milestone: see [signed P2P versions](P2P_SIGNED_VERSIONS.md).

Implemented locally on 2026-11-04. Mainnet payments remain disabled. This UI change
does not provision public peers, a public viewer domain or a Cloudflare deployment.

## User path

1. Open **Deploy → Public P2P**. Connect and authorise the storage peer in the
   expandable connection section. Connect KasWare/Kastle using the top bar on
   Testnet-10. The private operator grant is never persisted in the browser.
2. Name the publication and select a public file or ZIP. Its raw uploaded size
   selects the tier automatically; the existing price rules and 90/10 split are
   unchanged. The form displays prices, size limits and website-viewing limits.
3. **Prepare deploy and review payment** analyses the file in the worker and
   obtains durable cell acknowledgements before creating the payment review.
   Review, sign, explicit send and confirmation use the same dialog.
4. After confirmation, open/copy the complete isolated viewer link or select
   **View in Library**. A root `index.html` renders as a website; generic files
   use Drive mode. Internal URLs still require the original bootstrap link on
   a fresh browser; copy the supplied full link.
5. **Save and continue in Library** preserves pending public metadata. **Resume**
   reconnects the matching pinned peer if needed, asks for its operator grant,
   and restores the saved receipt. Signed/unsubmitted records do not request
   another signature. Submitted records only query their existing transaction.
   A STAGED upload requires selecting its same original file again to complete
   transfer. No automatic signature or submission occurs on resume.

Selecting bytes already associated with a signed receipt resumes that receipt
instead of overwriting its journal metadata or preparing another payment.
**Refresh review without uploading again** renews an unsigned expired review;
it does not sign or submit. Reopening the same pending record reopens its dialog.

## Library and compatibility

- Public P2P records are filtered by exact connected account and network, with
  Pending and Completed groups, name/file search, copyable metadata and complete
  viewer links. Disconnecting or changing the account hides the prior list.
- The list is local browser history, not a complete independently discovered
  account inventory. A completed badge is the last observed confirmation;
  **Verify receipt** explicitly checks the node again. Losing browser storage
  does not imply the peer deleted its files, but automatic history discovery is
  not provided by this change.
- Existing v1 journal entries remain readable. The metadata allowlist stores up
  to 128 records and excludes tokens, signed transaction JSON and vault factors.
  Restore validates the immutable manifest and original author/account, then
  independently checks the payment review against configured Testnet recipients.
- One persistent controller owns the peer socket and operation lock across
  Deploy, Library and Nodes. Moving between these pages does not create a second
  socket, worker or payment flow. It does not auto-reconnect after a network loss.
- **Versioned address** and **Private Vault** select the existing local paths.
  UPDATE prices, signed aliases, rollback, private cryptography and wallet
  compatibility rules are unchanged. New direct-P2P links are immutable and do
  not claim support for signed mutable updates or private vaults yet.
- The lab's status failure does not block direct P2P Deploy or its Library.
  Node settings/diagnostics remain in Nodes; uploads have moved to Deploy.

## Public content

The entire public file/ZIP can be downloaded, including files that are not linked
by the website. The upload does not silently remove secrets. The form tells users
to upload reviewed compiled frontend assets without `.env`, private keys or
credentials. A secret scanner/build packager is not implemented by this change.
Backend source, database credentials and secrets do not become executable hidden
services by being included in an archive. Existing private-vault encryption is
not a mechanism for running a public frontend with confidential client code.

## Verification

Automated checks cover journal compatibility, metadata allowlisting, malformed
and credential-bearing peer endpoints, exact account/network filtering, escaped
names and confirmed-only viewer links. Existing wallet, billing, UPDATE, vault,
codec and peer tests remain part of the full regression suite.

The isolated browser fixture `test/helpers/peer-workspace-fixture.mjs` serves a
separate loopback origin with public unfunded keys and simulated RPC acceptance.
It never uses the real extension, contacts Kaspa or broadcasts a transaction.
Browser checks verified Library pending/completed grouping, wallet disconnect
filtering, a pinned peer connection, signed receipt recovery, saving to Library,
reopening the same receipt twice, confirmed receipt verification, Portuguese and
English labels, and both themes. The real local frontend was also checked for
Deploy/Nodes navigation retaining its connection and the existing version/vault
entry points. No real wallet approval or payment was performed by the agent.

Final verification: **158 automated tests passed**, production build completed,
and the working diff passed whitespace checks. Private test data and screenshots
remain under ignored `.local/` directories. Existing confirmed real receipts and
the deliberately unsubmitted KasWare test transaction were not changed.
