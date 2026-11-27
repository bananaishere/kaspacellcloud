export const CHECKOUT_STAGES=['review','signature','signed','pending','paid','ownership','done'];
export function checkoutStep(stage,application){
 if(stage==='review')return 1;
 if(stage==='signature')return 2;
 if(stage==='signed'||stage==='pending')return 3;
 if(stage==='paid'||stage==='ownership'||stage==='done'&&!application)return 4;
 return 5;
}
export const publicationIncomplete=record=>record.state!=='CONFIRMED'||record.kind!=='vault'&&!record.application;
