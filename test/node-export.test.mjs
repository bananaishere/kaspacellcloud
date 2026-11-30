import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {exportNode} from '../scripts/export-node.mjs';
const exec=promisify(execFile),sourceRoot=path.resolve(import.meta.dirname,'..');

test('standalone node export contains the daemon closure and reviewed SDK without frontend, identities or laboratory data',async t=>{
 const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'cellcloud-node-export-'));t.after(()=>fs.rm(temporary,{recursive:true,force:true}));
 const target=path.join(temporary,'repository'),result=await exportNode(target),manifest=JSON.parse(await fs.readFile(path.join(target,'SOURCE_MANIFEST.json'),'utf8')),pkg=JSON.parse(await fs.readFile(path.join(target,'package.json'),'utf8'));
 assert.equal(result.published,false);assert.equal(result.mainnetPayments,false);assert.match(result.sourceCommit,/^[a-f0-9]{40}$/);assert.equal(pkg.name,'kaspa-cellcloud-storage-node');assert.equal(pkg.private,true);
 assert.equal(pkg.version,'0.2.0-testnet.5');assert.equal(pkg.license,'MIT');assert.match(await fs.readFile(path.join(target,'LICENSE'),'utf8'),/MIT License/);assert.match(await fs.readFile(path.join(target,'README.md'),'utf8'),/TESTNET-10 ONLY/);
 assert.deepEqual(Object.keys(pkg.dependencies),['@noble/curves','@noble/hashes','ws','libp2p','@libp2p/websockets','@libp2p/circuit-relay-v2','@libp2p/identify','@libp2p/crypto','@libp2p/utils','@chainsafe/libp2p-noise','@chainsafe/libp2p-yamux','@multiformats/multiaddr']);assert.equal(pkg.devDependencies,undefined);
 for(const file of manifest.files){assert.equal(createHash('sha256').update(await fs.readFile(path.join(target,file.path))).digest('hex'),file.sha256);assert.ok(!file.path.match(/(?:^|\/)(?:\.local|\.env|node_modules|dist|\.git)(?:\/|$)|\.private\.json$|\.jsx$/));}
 for(const name of ['peer/cli.mjs','peer/store.mjs','peer/backup.mjs','peer/relay-service.mjs','peer/relay-node.mjs','bin/cellcloud-node.mjs','vendor/kaspa/kaspa_bg.wasm','vendor/kaspa/LICENSE','pnpm-lock.yaml','docs/PUBLIC_TESTNET.md','.github/ISSUE_TEMPLATE/testnet-node.yml'])assert.ok(manifest.files.some(file=>file.path===name));
 const {stdout}=await exec(process.execPath,['bin/cellcloud-node.mjs','--help'],{cwd:target,timeout:10000});assert.match(stdout,/Mainnet payments are disabled/);
 assert.equal(JSON.parse((await exec(process.execPath,['scripts/verify-release.mjs'],{cwd:target,timeout:10000})).stdout).verified,true);
 const cliFile=path.join(target,'bin/cellcloud-node.mjs'),cliBytes=await fs.readFile(cliFile);await fs.appendFile(cliFile,'\n// changed after export\n');
 await assert.rejects(()=>exec(process.execPath,['scripts/verify-release.mjs'],{cwd:target,timeout:10000}),/RELEASE_CONTENT_MISMATCH/);await fs.writeFile(cliFile,cliBytes);
 const before=await fs.readFile(path.join(target,'SOURCE_MANIFEST.json'),'utf8');await assert.rejects(()=>exportNode(target),/DESTINATION_EXISTS/);assert.equal(await fs.readFile(path.join(target,'SOURCE_MANIFEST.json'),'utf8'),before);
});

test('node export refuses a destination inside the dApp source tree',async()=>{
 await assert.rejects(()=>exportNode(path.join(sourceRoot,'accidental-node-repository')),/MUST_BE_SEPARATE/);
});
