// Bump this version whenever the app shell or /main.js changes. The /checkout
// route serves /pay-shell/<version>/index.html, so a new version bypasses any
// stale edge cache on the old HTML and JS paths.
export const PAY_SHELL_VERSION = 'v11';
export const PAY_SHELL_PATH = '/pay-shell/' + PAY_SHELL_VERSION + '/index.html';
