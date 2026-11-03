import test from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {privateFiles,privatePreviewType} from '../src/private-files.js';
import {readVaultNames,rememberVaultName} from '../src/vault-names.js';
test('private drive lists ZIP paths and sizes locally and treats executable formats as text',()=>{
 const bytes=zipSync({'imagens/foto.png':new Uint8Array([1,2,3]),'notas.txt':strToU8('notas privadas'),'index.html':strToU8('<script>bad()</script>')});
 const files=privateFiles(bytes,{fileName:'backup.zip'});assert.equal(files.length,3);assert.equal(files.find(f=>f.name==='imagens/foto.png').bytes.length,3);
 assert.equal(privatePreviewType('index.html'),'text/plain');assert.equal(privatePreviewType('imagem.svg'),'text/plain');assert.equal(privatePreviewType('foto.png'),'image/png');
 const raw=new Uint8Array([7]);assert.equal(privateFiles(raw,{fileName:'foto.jpg'})[0].bytes,raw);
});
test('private ZIP refuses traversal and oversized expansion before extraction',()=>{
 assert.throws(()=>privateFiles(zipSync({'../fora.txt':strToU8('x')}),{fileName:'bad.zip'}),/caminhos/);
 const bytes=zipSync({'test.txt':strToU8('x')});let found=false;for(let i=0;i<bytes.length-46;i++)if(new DataView(bytes.buffer).getUint32(i,true)===0x02014b50){new DataView(bytes.buffer).setUint32(i+24,501*1024*1024,true);found=true;break;}assert.equal(found,true);assert.throws(()=>privateFiles(bytes,{fileName:'bad.zip'}),/500 MiB/);
});
test('vault labels persist only a browser alias scoped by owner and immutable ID',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},owner='01'.repeat(32),id='02'.repeat(32);
 rememberVaultName(storage,owner,id,'Fotos pessoais');assert.equal(readVaultNames(storage,owner)[id],'Fotos pessoais');assert.deepEqual(readVaultNames(storage,'03'.repeat(32)),{});assert.equal([...map.values()][0].includes('password'),false);
});
