# Local interface preview

Open `/design-preview.html#home` for the standalone landing page, or
`/design-preview.html#overview` for the workspace. The entry button opens Overview.
The functional pilot at `/` now reuses this approved layout. It starts on the
standalone landing page, with real React operations mounted in the deploy,
applications and wallet sections. `scripts/app-shell.mjs` generates the functional
HTML during build; the preview itself remains free of wallet/payment operations.

- PT/EN and dark/light preferences persist locally.
- Typography uses the workspace header's `ui-monospace, monospace` stack throughout.
- Light cards and controls share the sidebar's asymmetric rounded corners.
- The official Kaspa PNG supplied by the user is copied unchanged to
  `public/brand/kaspa-official.png`, beside the quote and in the landing illustration.
  CSS motion respects `prefers-reduced-motion`.
- Public laboratory data is explicitly distinguished from wallet-owned data.
  Native KasWare/Kastle connection and transaction operations run only in the functional app.
  Personal filtering and wallet authorship consent remain pending integration.
- Verified desktop/mobile at 390px, PT/EN, light/dark, entry navigation,
  loaded logo assets and no horizontal overflow. Build and JavaScript syntax check passed.

The user approved integration and GitHub publication after visual review. Cloudflare
deployment remains a separate step. See README for public backend requirements.
