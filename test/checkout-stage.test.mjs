import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {checkoutStage} from '../src/checkout-stage.js';
import {appShell} from '../scripts/app-shell.mjs';
import {frontendConfig} from '../scripts/frontend-config.mjs';
test('checkout resumes from persisted payment before considering any new signature',()=>{
 assert.equal(checkoutStage(),'review');assert.equal(checkoutStage({signed:{}}),'send');
 assert.equal(checkoutStage({receipt:{},signed:{}}),'tracking');assert.equal(checkoutStage({paymentDone:true,receipt:{}}),'ownership');assert.equal(checkoutStage({complete:true,paymentDone:true}),'complete');
});
test('workspace contains the requested navigation order and a dedicated node mount',async()=>{
 const html=appShell(await fs.readFile(new URL('../public/design-preview.html',import.meta.url),'utf8'));
 const nav=html.match(/<nav id="navigation">([\s\S]*?)<\/nav>/)[1];
 assert.deepEqual([...nav.matchAll(/data-page="([^"]+)"/g)].map(m=>m[1]),['overview','deploy','applications','apps','vaults','receipts','nodes','guide','kasmail','kasorbit']);assert.match(html,/id="operations-nodes"/);assert.match(html,/id="operations-peer-apps"/);
 assert.match(nav,/data-page="guide"[^<]*(?:[\s\S]*?)<\/button><hr class="nav-separator"><button class="nav-item" data-page="kasmail"/);
 assert.match(html,/href="http:\/\/127\.0\.0\.1:4174\/" data-i18n="openKasmail"/);
 assert.match(html,/id="page-help-kasorbit"/);
 const production=appShell(await fs.readFile(new URL('../public/design-preview.html',import.meta.url),'utf8'),{publicTestnet:true});
 assert.doesNotMatch(production,/href="http:\/\/127\.0\.0\.1:4174\//);
 assert.match(production,/data-i18n="kasmailUnavailable"/);
 const config=frontendConfig({VITE_PUBLIC_TESTNET:'true',VITE_KASMAIL_URL:'https://mail.example.com',VITE_KASMAIL_PREVIOUS_URL:'https://old-mail.example.com',VITE_KASMAIL_LEGACY_URL:'https://first-mail.example.com'});
 const hosted=appShell(await fs.readFile(new URL('../public/design-preview.html',import.meta.url),'utf8'),config);
 assert.match(hosted,/href="https:\/\/mail\.example\.com\/" data-i18n="openKasmail"/);
 assert.match(hosted,/href="https:\/\/bananaishere\.github\.io\/kasmail-interface-preview\/" data-i18n="openKasmailPreview"/);
 assert.match(hosted,/data-i18n="kasmailHosted"/);
 assert.match(hosted,/href="https:\/\/old-mail\.example\.com\/" data-i18n="kasmailPrevious"/);
 assert.match(hosted,/href="https:\/\/first-mail\.example\.com\/" data-i18n="kasmailLegacy"/);
});
