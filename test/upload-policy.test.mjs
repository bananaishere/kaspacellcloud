import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recommendedTier,tierAfterUpload,uploadValidation,TIER_LIMITS} from '../src/upload-policy.js';
import {PROTOCOL_CONFIG} from '../src/config/protocol.js';
test('tier boundaries, automatic upgrades, manual downgrade blocking and pilot transport limit',()=>{
  for(const [bytes,tier] of [[0,'MICRO'],[TIER_LIMITS.MICRO,'MICRO'],[TIER_LIMITS.MICRO+1,'STANDARD'],[TIER_LIMITS.STANDARD,'STANDARD'],[TIER_LIMITS.STANDARD+1,'HEAVY'],[TIER_LIMITS.HEAVY,'HEAVY'],[TIER_LIMITS.HEAVY+1,'SUPER_HEAVY'],[TIER_LIMITS.SUPER_HEAVY,'SUPER_HEAVY'],[TIER_LIMITS.SUPER_HEAVY+1,'ENTERPRISE'],[TIER_LIMITS.ENTERPRISE,'ENTERPRISE'],[TIER_LIMITS.ENTERPRISE+1,'ENTERPRISE_PLUS'],[TIER_LIMITS.ENTERPRISE_PLUS,'ENTERPRISE_PLUS'],[TIER_LIMITS.ENTERPRISE_PLUS+1,null]])assert.equal(recommendedTier(bytes),tier);
  assert.equal(tierAfterUpload('MICRO',TIER_LIMITS.MICRO+1),'STANDARD');
  assert.equal(tierAfterUpload('MICRO',TIER_LIMITS.STANDARD+1),'HEAVY');
  assert.equal(tierAfterUpload('STANDARD',TIER_LIMITS.STANDARD+1),'HEAVY');
  assert.equal(tierAfterUpload('HEAVY',1),'MICRO');
  assert.equal(tierAfterUpload('STANDARD',1),'MICRO');
  assert.equal(tierAfterUpload('HEAVY',TIER_LIMITS.MICRO+1),'STANDARD');
  assert.equal(tierAfterUpload('UPDATE',TIER_LIMITS.STANDARD+1),'UPDATE');
  assert.equal(uploadValidation(TIER_LIMITS.MICRO,'MICRO').blocked,false);
  const downgrade=uploadValidation(TIER_LIMITS.MICRO+1,'MICRO');assert.equal(downgrade.blocked,true);assert.equal(downgrade.excessBytes,1);assert.equal(downgrade.recommended,'STANDARD');
  assert.equal(uploadValidation(TIER_LIMITS.STANDARD,'STANDARD').blocked,false);
  assert.equal(uploadValidation(TIER_LIMITS.STANDARD+1,'HEAVY').transportExceeded,false);
  assert.equal(uploadValidation(TIER_LIMITS.HEAVY,'HEAVY').blocked,false);
  assert.equal(uploadValidation(TIER_LIMITS.HEAVY+1,'HEAVY').blocked,true);
  assert.equal(uploadValidation(11,'STANDARD',10).blocked,true);
});
test('prices and treasury remain fixed while the new distribution is 90/10',()=>{
  assert.deepEqual(PROTOCOL_CONFIG.PRICING_TIERS,{MICRO:50,STANDARD:100,HEAVY:250,SUPER_HEAVY:500,ENTERPRISE:800,ENTERPRISE_PLUS:1000,UPDATE:10});
  assert.equal(PROTOCOL_CONFIG.FOUNDER_FEE_PERCENTAGE,0.10);assert.equal(PROTOCOL_CONFIG.P2P_POOL_PERCENTAGE,0.90);
  assert.equal(PROTOCOL_CONFIG.TREASURY_WALLET,'kaspa:qypy2qak6dcrp4vdspea0rvv27z4tea5gtugd4jvxmhtz9k5wzj9jyc9572x0m2');
});
