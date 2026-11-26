import {useContext} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';

export function PublicHostnameSteps(){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 return <>
  <p><strong>{t('Prepara o domínio público','Prepare your public hostname')}</strong></p>
  <p>{t('Se estás a começar em casa, podes criar um endereço grátis no DuckDNS, por exemplo','For a home setup, you can create a free address with DuckDNS, for example')} <code>meu-no.duckdns.org</code>. {t('Se já tens um domínio, aponta o registo A para o IPv4 público do PC ou da VPS.','If you already have a domain, point its A record to the public IPv4 address of the PC or VPS.')}</p>
  <a href="https://www.duckdns.org/" target="_blank" rel="noopener noreferrer">{t('Abrir DuckDNS','Open DuckDNS')} ↗</a>
  <details className="node-network-options">
   <summary>{t('Criar e verificar um endereço DuckDNS','Create and check a DuckDNS address')}</summary>
   <ol>
    <li>{t('No DuckDNS, inicia sessão e cria um subdomínio com o nome que queres para o teu nó.','Sign in to DuckDNS and create a subdomain with the name you want for your node.')}</li>
    <li>{t('Confirma no painel que o domínio aponta para o IPv4 público da rede ou VPS onde o nó vai correr. No terminal, usa','Check in the dashboard that the hostname points to the public IPv4 address of the network or VPS running the node. In a terminal, run')} <code>nslookup meu-no.duckdns.org</code> {t('com o teu domínio e confirma que devolve esse IP.','with your hostname and check that it returns that IP address.')}</li>
    <li>{t('Se esse IP muda, configura o atualizador DuckDNS no PC, na VPS ou no router. Guarda o token DuckDNS em privado no atualizador.','If the IP changes, configure the DuckDNS updater on the PC, VPS or router. Keep the DuckDNS token private in the updater.')} <a href="https://www.duckdns.org/install.jsp" target="_blank" rel="noopener noreferrer">{t('Guia do atualizador DuckDNS','DuckDNS updater guide')} ↗</a></li>
   </ol>
  </details>
 </>;
}

export function PublicEndpointHelp({caddyIncluded=false}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 return <details className="node-network-options">
  <summary>{t('Portas do router, firewall e HTTPS','Router ports, firewall and HTTPS')}</summary>
  <p>{t('Se a tua VPS tem IP público direto, avança para a firewall e o HTTPS.','If your VPS has a directly assigned public IP, continue with the firewall and HTTPS.')}</p>
  <ol>
   <li><strong>{t('Configurar o router para o nó público.','Configure your router for a public node.')}</strong>
    <ul>
     <li>{t('Descobre o IPv4 local do PC. No Windows, usa ipconfig e procura Endereço IPv4 na ligação ativa. Reserva esse IP no DHCP do router para as regras continuarem a apontar para o PC correto.','Find the PC’s local IPv4 address. On Windows, run ipconfig and find the IPv4 Address on the active connection. Reserve that IP in the router’s DHCP settings so the rules keep pointing to the right PC.')}</li>
     <li>{t('No painel do router, abre Port Forwarding ou Encaminhamento de portas. Cria duas regras TCP: 80 externa para 80 interna e 443 externa para 443 interna. Se pedir início e fim, repete o número em cada campo. Com um router, usa o IPv4 local do PC como destino.','In the router dashboard, open Port Forwarding. Create two TCP rules: external 80 to internal 80 and external 443 to internal 443. If asked for a start and end, enter the same port in each field. With one router, use the PC’s local IPv4 address as the destination.')}</li>
     <li>{t('Com dois routers a fazer NAT, repete as duas regras nos dois. No router da operadora, usa como destino o IP WAN do segundo router. No segundo router, usa como destino o IPv4 local do PC.','With two routers doing NAT, create both rules on both. On the ISP router, forward to the second router’s WAN IP. On the second router, forward to the PC’s local IPv4 address.')}</li>
     <li>{t('Se o router da operadora estiver inacessível ou o IPv4 público não estiver disponível por CGNAT, confirma com a operadora como obter uma ligação que aceite tráfego de entrada.','If you cannot manage the ISP router or CGNAT prevents you from having a public IPv4 address, ask the ISP how to get a connection that accepts inbound traffic.')}</li>
    </ul>
    <p>{t('O Caddy recebe o tráfego público. A porta 8080 do nó fica dentro do PC.','Caddy accepts public traffic. The node’s port 8080 stays inside the PC.')}</p>
   </li>
   <li><strong>{t('Verificar a firewall.','Check the firewall.')}</strong> {t('Permite TCP 80 e 443 de entrada para o Caddy na firewall do PC ou servidor. Numa VPS, verifica também as regras de rede do fornecedor.','Allow incoming TCP 80 and 443 for Caddy in the PC or server firewall. On a VPS, also check the provider’s network rules.')}</li>
   <li><strong>{t('Ativar o HTTPS.','Enable HTTPS.')}</strong> {caddyIncluded?t('No .exe, introduz apenas o domínio, sem https:// ou /peer. O instalador já inclui o Caddy e fá-lo arrancar com o nó para obter o certificado e encaminhar o WSS.','In the .exe, enter just the hostname, without https:// or /peer. The installer includes Caddy and starts it with the node to obtain the certificate and proxy WSS.'):t('No terminal, instala o Caddy, guarda o Caddyfile gerado e inicia-o num segundo terminal. Se já tens um proxy HTTPS, podes configurar nele a rota /peer com suporte WebSocket.','For terminal setup, install Caddy, save the generated Caddyfile and start it in a second terminal. If you already have an HTTPS proxy, you can configure the /peer route there with WebSocket support.')} <a href={caddyIncluded?'https://caddyserver.com/docs/quick-starts/https':'https://caddyserver.com/docs/install'} target="_blank" rel="noopener noreferrer">{t('Guia Caddy','Caddy guide')}</a></li>
  </ol>
  <p>{t('Se o domínio abrir em dados móveis sem aviso de certificado, o HTTPS está acessível. Um 404 na raiz é normal. Usa Verificar ligação ou doctor para confirmar também o WSS e o Node ID.','If the hostname opens over mobile data without a certificate warning, HTTPS is reachable. A 404 at the root is expected. Use Check connection or doctor to confirm WSS and the Node ID too.')}</p>
 </details>;
}
