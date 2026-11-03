import {uiReact as React} from './ui-language.jsx';
export const checkoutSteps={
 review:{title:'Assina o pagamento',body:'Confere o preço e os destinos. O botão abre a carteira para assinar; ainda não envia tKAS.'},
 send:{title:'Confirma o envio',body:'A assinatura foi verificada. Confirma abaixo para enviar o pagamento na testnet-10.'},
 tracking:{title:'Aguarda a confirmação',body:'O pagamento foi enviado. A app acompanha a rede automaticamente; não precisas de pagar novamente.'},
 ownership:{title:'Autoriza a tua publicação',body:'Assina a autorização para associar este conteúdo à tua carteira. Esta mensagem não tem custo.'},
 complete:{title:'Está tudo pronto',body:'O pagamento e a autorização estão concluídos. Continua para o teu conteúdo.'}
};
export function CheckoutStep({phase}){const keys=Object.keys(checkoutSteps),step=checkoutSteps[phase],index=keys.indexOf(phase);return <header className="checkout-step"><div className="checkout-step-count"><span>Passo {index+1} / {keys.length}</span><span>Testnet-10</span></div><progress value={index+1} max={keys.length} aria-label="Progresso do Deploy"/><h2>{step.title}</h2><p>{step.body}</p></header>;}
