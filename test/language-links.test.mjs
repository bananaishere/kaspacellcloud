import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {gatewayLanguageUrl} from '../src/gateway-language.js';
import {translate} from '../src/ui-translations.js';
import {driveView} from '../lab/lib/drive-view.mjs';
test('generated gateway links inherit the selected language; uploaded websites retain their own URLs',()=>{
 const url='http://example.localhost:6071/';
 for(const mode of ['drive','vault']){assert.equal(new URL(gatewayLanguageUrl(url,{mode},'pt')).searchParams.get('lang'),'pt');assert.equal(new URL(gatewayLanguageUrl(url+'?existing=1',{mode},'en')).searchParams.get('existing'),'1');}
 assert.equal(gatewayLanguageUrl(url+'?app=1',{mode:'web'},'pt'),url+'?app=1');
});
test('Drive defaults to English and offers Portuguese without translating filenames',()=>{
 const m={files:[{name:'fotografias.txt',length:3}]},english=driveView(m,'ab'.repeat(32)),portuguese=driveView(m,'ab'.repeat(32),'pt');
 assert.match(english,/<html lang="en">/);assert.match(portuguese,/<html lang="pt">/);assert.match(english,/fotografias.txt/);assert.match(english,/\?lang=pt/);assert.match(portuguese,/\?lang=en/);
});
test('new screens translate checkout and vault labels and retain the chosen Portuguese',async()=>{
 for(const [pt,en] of [['Fechar','Close'],['Cofres','Vaults'],['Abrir conteúdo','Open content'],['Versão atual: ','Current version: ']]){assert.equal(translate(pt,'en'),en);assert.equal(translate(pt,'pt'),pt);}
 assert.match(translate('Escalão selecionado: MICRO · 50 tKAS. Tamanho considerado: 2.00 MiB.','en'),/^Selected tier:/);
 const app=await fs.readFile(new URL('../src/App.jsx',import.meta.url),'utf8'),card=app.slice(app.indexOf('<section className="publication-setup">'),app.indexOf('</section>',app.indexOf('<section className="publication-setup">')));
 assert.ok(card.indexOf('Destino da publicação')<card.indexOf('Nome privado'));assert.match(await fs.readFile(new URL('../public/concept.js',import.meta.url),'utf8'),/read\('cellcloud-concept-language','en'\)/);
});
