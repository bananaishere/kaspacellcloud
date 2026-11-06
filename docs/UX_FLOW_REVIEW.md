# Experiência diária — revisão local, 6 novembro 2026

Implementado localmente para revisão antes de publicar. A preparação da página
pública de operadores continua no mesmo working tree; não foi criado nem
publicado um novo projeto Vercel nesta etapa. Mainnet e preços mantêm as regras
anteriores, incluindo os escalões UPDATE.

## Publicação P2P numa janela com cinco passos

1. **Rever**: nome, ficheiro, tamanho, plano, preço, taxa e total calculado em
   sompi inteiros. A distribuição 95/5 fica visível; os endereços completos,
   manifesto, Merkle root e transação ficam nos dados expansíveis com cópia.
2. **Assinar pagamento**: uma ação abre a carteira. Recusar mantém este passo;
   uma revisão expirada pode ser atualizada sem repetir o upload.
3. **Confirmar envio / acompanhar**: envio com confirmação explícita, separado
   da assinatura. O acompanhamento consulta o mesmo recibo a cada 5 segundos,
   sem sobreposição; falhas transitórias aumentam o intervalo até 30 segundos.
4. **Ativar**: pagamento confirmado não é conclusão. CREATE e UPDATE exigem a
   revisão e assinatura de autoria para ativar o endereço estável. UPDATE mantém
   a versão anterior até à autorização.
5. **Concluído**: versão autorizada, abrir, copiar e gerir. Um visualizador ainda
   não configurado é sinalizado, sem inventar um link público funcional.

O título recebe foco ao mudar de passo. Fechar, Escape e Guardar não eliminam o
recibo. Guardar não reabre automaticamente a janela se a confirmação chegar em
segundo plano. Uma resposta tardia de outra conta, recibo ou sessão não altera o
percurso atual. Inconsistência de transação interrompe as consultas automáticas.

### Acompanhamento e retoma

O acompanhamento é apenas leitura de confirmação no nó, que consulta a Kaspa;
não prepara, não assina nem envia uma substituição. Pausa quando a página fica
oculta e retoma quando volta a estar visível ou recupera acesso à rede. Depois de
F5, ligar a mesma carteira e nó e escolher **Continuar** recupera o recibo existente
antes de retomar este acompanhamento.

Se a ligação WebSocket ao nó fechar, a autorização não é inventada nem o token
é guardado. **Voltar a ligar o nó** conduz à configuração e à autorização desse
mesmo nó; depois continua o recibo. Uma falha de RPC atrás de uma sessão de nó
válida pode ser consultada novamente sem intervenção.

## Páginas mais claras

- **Deploy**: opções Ficheiros, App/Site e Cofre com descrições. Configuração de
  nós removida do formulário; fica apenas o estado e o atalho para Nós.
- **Nós**: ligação direta, identidade e autorização num único local. Disponibilidade
  da rede ligada e diretório comunitário visíveis; ferramentas de operadores e
  laboratório anterior expansíveis. Os vizinhos são descobertos e verificados
  automaticamente, com os limites descritos em [NODE_DISCOVERY.md](NODE_DISCOVERY.md).
- **Apps / Biblioteca**: publicações sem autoria continuam em Pendentes mesmo
  com pagamento confirmado. A ação é **Continuar**; o concluído tem **Ver recibo**.
- **Histórico**: recibos P2P por nome/ficheiro/transação, incluindo versões
  anteriores. O histórico do motor local e dos Cofres está separado e expansível.
- O antigo **Endereço com versões** saiu das opções principais. Fica em
  Avançado, identificado como percurso local anterior, para preservar os testes.

A ajuda **Como usar esta página** fica no fim da landing, Visão geral, Deploy,
Apps, Biblioteca, Cofres, Histórico, Nós e Como funciona. Explica a finalidade,
três passos, o que acontece depois e problemas comuns. PT/EN e as duas formas
visuais dos temas são preservados.

## Verificação e limites

- Build local e testes de fluxo, acompanhamento, interrupção, cancelamento de
  consultas e recuperação. Log completo privado em .local/review/ux-all-tests.log.
- Verificação no navegador: navegação, ajuda, histórico vazio por carteira,
  configuração de nó, PT/EN, temas claro/escuro e cinco passos com dados de
  demonstração. Nenhuma carteira foi assinada nem transação enviada nesta revisão.
- O utilizador confirmou que o último deploy no Chrome chegou ao passo 5 e
  confirmou o pagamento automaticamente, sem usar Verificar agora. Não foi
  identificado um novo txid nesta confirmação; não inferir novos pagamentos.
- A retoma após F5 já foi validada no percurso anterior. A retoma específica
  desta apresentação continua sem confirmação manual adicional.
- A janela nativa da extensão pertence à carteira. A app não a redesenha nem
  assina pelo utilizador. Os Cofres e o motor anterior mantêm o seu percurso;
  esta janela nova é o percurso P2P.
- Uma interface pública não cria armazenamento externo. O alias principal
  kaspacellcloud.vercel.app respondeu HTTP 200 sem credenciais; o preview da
  branch está protegido. Os testes continuam a depender dos peers e viewer locais.
