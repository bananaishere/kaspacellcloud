# Contributing

The project is a Testnet-10 pilot. Mainnet payments, real funds and sensitive
data are out of scope.

## Before a pull request

```sh
npm audit --prod --audit-level high
node scripts/check-source.mjs
npm test
npm run build
```

The node repository has its own checks:

```sh
cd ../kaspa-cellcloud-node
pnpm verify
pnpm test
pnpm mainnet-readiness
```

## Never commit

- seeds, private keys, wallet passwords or keystore files;
- a node `identity.private.json` or `upload-token.private.json`;
- `.env` files, local ledgers, backups or downloaded publications;
- Authenticode keys or distribution wallet keys.

Payout addresses and their signed attestations are public and may be committed
under the node repository's `payouts/` directory. The attestation contains no
private key.

## Scope

- Keep the payment split at 90% pool / 10% platform unless the change is an
  explicit, reviewed economic policy.
- Do not enable mainnet, automatic rewards, escrow or retention guarantees
  without closing the blockers in `docs/MAINNET_READINESS.md`.
- Add or update tests for protocol, payment, retention, PoR and distribution
  changes.
- Do not claim permanent retention, income or a reward rate.

## Security

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).
Do not open a public issue with an unpatched exploit or a secret.
