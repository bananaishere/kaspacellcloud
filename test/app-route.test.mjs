import test from 'node:test';
import assert from 'node:assert/strict';
import {APP_ROUTES,normalizeRoute,routeFromLocation,pagePath} from '../src/app-route.js';

test('clean routes map paths, old hashes and aliases',()=>{
 assert.equal(normalizeRoute('/nodes'),'nodes');assert.equal(normalizeRoute('orbit'),'orbit');
 assert.equal(normalizeRoute('#deploy'),'deploy');assert.equal(normalizeRoute('/kasorbit'),'orbit');
 assert.equal(normalizeRoute('/wallet'),'apps');assert.equal(normalizeRoute('/unknown'),null);
 assert.equal(normalizeRoute('/pay'),'pay');assert.equal(normalizeRoute('/pay/loja-demo'),'pay');assert.equal(pagePath('pay'),'/pay');
 assert.equal(normalizeRoute('/checkout/pay_'+'1'.repeat(24)),'pay');
 assert.equal(normalizeRoute('/merchant'),'pay');
 assert.equal(normalizeRoute('/cellpay'),'cellpay');
 assert.equal(routeFromLocation({pathname:'/nodes',hash:'#deploy',fallback:'home'}),'nodes');
 assert.equal(routeFromLocation({pathname:'/unknown',hash:'#deploy',fallback:'home'}),'deploy');
 assert.equal(routeFromLocation({pathname:'/',hash:'',fallback:'home'}),'home');
 assert.equal(routeFromLocation({pathname:'/',hash:'#nodes',fallback:'home'}),'nodes');
 assert.equal(pagePath('home'),'/');assert.equal(pagePath('nodes'),'/nodes');assert.equal(pagePath('kasorbit'),'/orbit');
 assert.ok(APP_ROUTES.includes('orbit'));assert.ok(APP_ROUTES.includes('documentation'));
});
