import test from 'node:test';
import assert from 'node:assert/strict';
import {browserKind,isCompatibleDeployNode,splitDeployNodes} from '../src/deploy-node-list.js';

test('browserKind detects browsers that commonly block cross-site WebSockets',()=>{
 assert.equal(browserKind({userAgent:'Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36',brave:true}),'brave');
 assert.equal(browserKind({userAgent:'Mozilla/5.0 (X11; Linux x86_64; rv:142.0) Gecko/20100101 Firefox/142.0'}),'firefox');
 assert.equal(browserKind({userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0'}),'edge');
 assert.equal(browserKind({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'}),'safari');
 assert.equal(browserKind({userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36'}),'chrome');
 assert.equal(browserKind({userAgent:'curl/8.0'}),'other');
});

test('splitDeployNodes keeps only nodes with the same placement and payment context',()=>{
 const context='payment-context';
 const nodes=[
  {nodeId:'a',name:'Ready',cellPlacementVersion:1,paymentContext:context},
  {nodeId:'b',name:'Other payment',cellPlacementVersion:1,paymentContext:'other'},
  {nodeId:'c',name:'Old placement',cellPlacementVersion:0,paymentContext:context},
  {nodeId:'d',name:'Offline'},
  {name:'No identity'}
 ];
 const {compatible,unavailable}=splitDeployNodes(nodes,context);
 assert.deepEqual(compatible.map(node=>node.nodeId),['a']);
 assert.deepEqual(unavailable.map(node=>node.nodeId),['b','c','d']);
 assert.equal(isCompatibleDeployNode(nodes[0],context),true);
 assert.equal(isCompatibleDeployNode(nodes[1],context),false);
 assert.deepEqual(splitDeployNodes(null,context),{compatible:[],unavailable:[]});
});
