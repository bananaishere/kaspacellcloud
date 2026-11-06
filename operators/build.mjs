// A separate public entry: no laboratory services, wallet mount or payments.
process.env.VITE_COMMUNITY_TESTNET='true';
await import('../build.mjs');
