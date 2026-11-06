import test from 'node:test';
import assert from 'node:assert/strict';
import {startReceiptTracker} from '../src/receipt-tracker.js';

function clock(){
 let task=null;
 return {schedule(fn,delay){assert.equal(task,null,'only one timer may be pending');task={fn,delay};return task;},cancel(handle){if(task===handle)task=null;},get delay(){return task?.delay;},async next(){assert.ok(task,'expected a scheduled check');const {fn}=task;task=null;await fn();}};
}
test('receipt tracker repeats only the saved receipt read and stops on confirmation',async()=>{
 const timer=clock(),calls=[],saved={manifestId:'saved-manifest',transactionId:'saved-tx'};let checks=0;
 startReceiptTracker({...timer,check:async()=>{calls.push({method:'confirm',...saved});return ++checks===3?'CONFIRMED':'SIGNED';}});
 assert.equal(timer.delay,5000);await timer.next();await timer.next();await timer.next();
 assert.equal(timer.delay,undefined);assert.equal(calls.length,3);assert.ok(calls.every(call=>call.method==='confirm'&&call.transactionId==='saved-tx'&&call.manifestId==='saved-manifest'));
});
test('network outages back off and recover without preparing, signing or submitting',async()=>{
 const timer=clock(),errors=[];let count=0;
 startReceiptTracker({...timer,check:async()=>{if(++count<4)throw Error('WebSocket disconnected');return 'CONFIRMED';},onError:error=>errors.push(error.message)});
 await timer.next();assert.equal(timer.delay,10000);await timer.next();assert.equal(timer.delay,20000);await timer.next();assert.equal(timer.delay,30000);await timer.next();assert.equal(timer.delay,undefined);assert.equal(errors.length,3);
});
test('hidden or busy pages pause queries; wake resumes; disposal ignores an in-flight answer',async()=>{
 const timer=clock();let visible=false,reads=0,resolve,current;
 const tracker=startReceiptTracker({...timer,canCheck:()=>visible,check:isCurrent=>{reads++;current=isCurrent;return new Promise(done=>resolve=done);}});
 await timer.next();assert.equal(reads,0);visible=true;tracker.wake();assert.equal(reads,1);tracker.wake();assert.equal(reads,1);
 tracker.stop();assert.equal(current(),false);resolve('SIGNED');await new Promise(done=>setImmediate(done));assert.equal(timer.delay,undefined);
});
test('identity mismatch stops automatic queries; a replacement tracker still starts with reads only',async()=>{
 const timer=clock();let calls=0;
 startReceiptTracker({...timer,check:async()=>{calls++;throw Error('TRANSACTION_ID_CHANGED');}});
 await timer.next();assert.equal(calls,1);assert.equal(timer.delay,undefined);
 const replacement=startReceiptTracker({...timer,check:async()=>{calls++;return 'CONFIRMED';}});await timer.next();assert.equal(calls,2);replacement.stop();
});
