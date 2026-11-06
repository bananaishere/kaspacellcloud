import {probeLocalPeer} from './local-peer-probe.js';
const $=id=>document.getElementById(id),button=$('check');let busy=false;
const phases={connect:'A verificar a identidade assinada do nó…',resolve:'A verificar a autoria e a versão do conteúdo…',retrieve:'A reconstruir e verificar os bytes do ficheiro…'};
button.addEventListener('click',async()=>{
 if(busy)return;busy=true;button.disabled=true;$('error').hidden=true;$('result').hidden=true;$('state').textContent='A preparar a ligação local…';
 try{
  let permission;try{permission=await navigator.permissions.query({name:'loopback-network'});}catch{}
  if(permission?.state==='denied')throw Error('LOOPBACK_PERMISSION_DENIED');
  const result=await probeLocalPeer({url:$('endpoint').value.trim(),nodeId:$('pin').value.trim(),application:{rootManifestId:$('root').value.trim(),author:$('author').value.trim()},approved:true,progress:value=>{$('state').textContent=phases[value.phase]||'A verificar…';}});
  $('state').textContent='Ligação, autoria e ficheiro verificados. Nenhum pagamento foi feito.';$('technical').textContent=JSON.stringify(result,null,2);$('result').hidden=false;
 }catch(error){
  $('state').textContent='O ensaio não foi concluído. Não houve pagamento.';$('error').hidden=false;
  const known={LOOPBACK_PERMISSION_DENIED:'O navegador recusou o acesso local. Revê a permissão deste site para ligação ao computador/rede local no Chrome e tenta novamente.',PEER_CONNECTION_FAILED:'Não foi possível ligar. Confirma que o nó está ligado, que esta origem do preview está autorizada e que permitiste o acesso local no navegador.',PEER_CONNECT_TIMEOUT:'A ligação expirou. Confirma a autorização local do navegador e se o nó está ligado.',PROBE_REQUIRES_PINNED_LOOPBACK:'Usa um endereço ws://127.0.0.1:PORTA/peer com a identidade pública correta. Este ensaio não aceita endereços remotos.'};
  $('error').textContent=known[error.message]||'Falha na verificação: '+error.message;
 }finally{busy=false;button.disabled=false;}
});
