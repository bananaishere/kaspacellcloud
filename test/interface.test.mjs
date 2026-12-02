import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {appShell} from '../scripts/app-shell.mjs';
import {translate} from '../src/ui-translations.js';

test('functional shell replaces demonstration controls with real operations and fails on incompatible templates',async()=>{
  const preview=await fs.readFile(new URL('../public/design-preview.html',import.meta.url),'utf8'),html=appShell(preview);
  for(const name of ['storage-usage','deploy','wallet','apps','payments','deploy-options','peer-deploy','peer-library','peer-apps','peer-nodes','peer-dialog'])assert.equal(html.split(`id="operations-${name}"`).length-1,1);
  assert.match(html.slice(html.indexOf('data-section="overview"'),html.indexOf('data-section="apps"')),/id="operations-wallet"/);
  assert.match(html.slice(html.indexOf('data-section="receipts"')),/id="operations-payments"/);
  assert.match(html,/CELLCLOUD_APP_MODE=true/);assert.match(html,/src="\/main.js"/);
  assert.doesNotMatch(html,/id="concept-file"|id="wallet-preview"/);
  assert.doesNotMatch(html,/data-page="home"|WORKSPACE/);
  assert.throws(()=>appShell(preview.replace('<div class="deploy-grid">','<div>')),/APP_SHELL_SECTION_CHANGED/);
});

test('English consent keeps signing separate from explicit testnet broadcast and never rewrites payment data',()=>{
  assert.equal(translate('Assinar e verificar (sem envio)','en'),'Sign and verify (without sending)');
  assert.equal(translate('Enviar na testnet-10','en'),'Send on testnet-10');
  assert.match(translate('Confirmei os valores, os destinos e o manifesto. Assinar não confirma nem envia um pagamento.','en'),/does not confirm or send a payment/);
  assert.match(translate('Confirmo enviar estes KAS de teste na testnet-10, para os destinos acima, com a taxa apresentada.','en'),/confirm sending these test KAS/);
  for(const value of ['100.00000000 KAS','0.00282800 KAS','87970df486a1ad24d05502c14e48f115dba461d573e7960ccf61288180e2fa69','kaspatest:qq33w2hqc6te7t90vry9n2l4lylz8ktpp96tvn806hqccxjusgnzzdp9l4z38'])assert.equal(translate(value,'en'),value);
  assert.equal(translate('Preparar revisão testnet','pt'),'Preparar revisão testnet');
  assert.equal(translate('Copiar dados','en'),'Copy data');
});
