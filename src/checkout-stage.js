export function checkoutStage({complete,paymentDone,receipt,signed}={}){
 return complete?'complete':paymentDone?'ownership':receipt?'tracking':signed?'send':'review';
}
