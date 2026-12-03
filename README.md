# Kaspa CellCloud

**Testnet-10 · Piloto · Mainnet desativada**

Kaspa CellCloud publica sites, aplicações e ficheiros com reconstrução verificável. O conteúdo é dividido em células, guardado por nós de armazenamento CellCloud e verificado no browser. A Kaspa regista o pagamento e um compromisso do manifesto; não guarda os bytes.

- App: <https://kaspacell.cloud/>
- Repositório da app: <https://github.com/bananaishere/kaspacellcloud>
- Nó de armazenamento: <https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node>
- Documentação na app: <https://kaspacell.cloud/#documentation>
- Whitepaper: <https://kaspacell.cloud/whitepaper.html>

## O que a app faz

- **Deploy:** publica ficheiros, sites e Cofres com revisão de preço, assinatura, envio explícito e confirmação na Testnet-10.
- **Apps:** gere sites publicados, links estáveis, UPDATE e restauro de versões anteriores.
- **Ficheiros:** abre imagens, vídeos compatíveis, texto e PDF no explorador; descarrega o original reconstruído.
- **Cofres:** cifra conteúdo no browser com carteira e palavra-passe. KasWare é o caminho validado nesta versão.
- **Orbit:** base de dados privada para apps, no nó do dono, com login por carteira Kaspa, registos cifrados no browser e metadados apenas para o dono. 250 tKAS por projeto e por 6 meses na Testnet.
- **Nós de Armazenamento:** consulta operadores, identidade verificada, aceitação de uploads e espaço disponível.
- **Vitrine:** publicações revistas e aprovadas durante o piloto.
- **Histórico:** recibos, transações e estado de confirmação.
- **Documentação e whitepaper:** guias completos em PT/EN.

## Como funciona

1. O browser lê o ficheiro, inspeciona o ZIP e calcula o manifesto e os hashes SHA-256.
2. O conteúdo é dividido em faixas de até 1,25 MiB e codificado em 30 células de 128 KiB por faixa, com Reed–Solomon 10+20.
3. Um nó de armazenamento CellCloud guarda as células, verifica tamanho e hash e devolve provas.
4. O utilizador revê o preço, assina na carteira e confirma o envio. Assinar não envia.
5. A app acompanha a mesma transação até às 10 confirmações exigidas pelo piloto.
6. Uma assinatura de autoria ativa o link estável. UPDATE mantém o endereço; ROLLBACK reutiliza uma versão já paga.

Os bytes ficam nos nós de armazenamento. A transação Kaspa inclui o pagamento e o compromisso do manifesto, mas não transporta o ZIP.

## Disponibilidade e modos

- **Nó de armazenamento público:** endpoint WSS com TLS, origem da app autorizada e, opcionalmente, uploads públicos por carteira.
- **Nó de armazenamento privado:** corre no computador ou servidor do operador, com token próprio. Não aparece no diretório público.
- **Público + privado:** podem coexistir, mas são dois nós independentes, com pastas, portas, identidades, tokens e quotas separados.
- **Orbit:** o dono cria um projeto no seu nó e publica a app com o SDK; cada utilizador entra com a carteira Kaspa e não precisa de instalar um nó.

A disponibilidade é observada a partir do browser. Estar online não prova retenção, capacidade futura ou remuneração. As provas de retenção são leituras datadas. Existe amostragem PoR e um monitor agendado, mas não há cobertura contínua 24/7, contratos de armazenamento, recompensas automáticas nem garantia de retenção permanente.

## Estado do piloto (dezembro 2026)

- Dois nós públicos conhecidos: Banana e `stp`.
- Banana tem payout assinado e duas rondas pagas de **100 tKAS** cada.
- A segunda ronda usou a pool atual e foi verificada com `sourceFromPool: true`.
- `stp` está online, mas ainda sem attestation, endpoint estável e provas PoR.
- Instalador Windows atual: **testnet.31**, com tema escuro e claro.
- Mainnet desativada; sem auditoria independente e sem resistência a Sybil.

## Limites do piloto

- Rede: **Testnet-10**. Mainnet desativada.
- Upload público: até **5 GiB** por publicação.
- Células: **128 KiB**; Reed–Solomon **10+20**; reconstrução com quaisquer **10** posições válidas.
- ZIP: até **1.000 entradas**, diretório central até **4 MiB**, STORE/DEFLATE e ZIP64.
- Site: conteúdo expandido até **500 MiB** e **64 MiB** por recurso.
- PDF: **32 MiB**, **1.000 páginas** e **8 milhões de pixels** por canvas.
- Cofres: **500 MiB**, incluindo o envelope cifrado.
- Revisões: **128** por aplicação; **128** aplicações por nó.

### Preços de Deploy

| Plano | Limite | Preço |
| --- | ---: | ---: |
| Micro | 5 MiB | 50 tKAS |
| Standard | 50 MiB | 100 tKAS |
| Heavy | 500 MiB | 250 tKAS |
| Super Heavy | 1 GiB | 500 tKAS |
| Enterprise | 2 GiB | 800 tKAS |
| Enterprise Plus | 5 GiB | 800 + 200/GiB |

Divisão fixa: **90% para a pool · 10% para a plataforma**, mais a taxa de rede. A pool é distribuída por rondas com provas PoR; **não paga automaticamente aos operadores**.

## Carteiras

- KasWare, Kastle e Kaspire em Testnet-10.
- A app nunca recebe a seed nem a chave privada.
- KasWare é o caminho validado para Cofres. Kastle é recusada nesse fluxo e Kaspire ainda não tem derivação reproduzível validada.
- Mudar de carteira, conta ou rede invalida a sessão e a revisão.

## Segurança e limites

- Sem auditoria criptográfica independente.
- Conteúdo público pode ser descarregado por qualquer pessoa com o link.
- Não coloques segredos, `.env`, chaves privadas ou dados pessoais em publicações públicas.
- O visualizador isola sites numa origem própria e não lhes dá acesso à carteira, ao token do operador ou aos fatores dos Cofres.
- APIs externas por CORS não são verificadas pela Merkle root.
- Os testes locais não provam disponibilidade mundial, retenção ou independência física dos operadores.

## Desenvolvimento

Requisitos: Node.js 24.x e pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm dev
pnpm build
```

O comando `pnpm dev` inicia os serviços locais de desenvolvimento. O laboratório local **não faz parte da interface pública** e não é necessário para usar a app publicada.

Para testar um nó peer local:

```sh
pnpm peer-node --network testnet-10 --port 6091 \
  --data .local/browser-peer-node --quota 1073741824
```

## Verificação

- Build: `pnpm build`
- Testes: `pnpm test`
- Teste HTTP: `pnpm test:http`

A suite cobre checkout, carteiras, versões assinadas, reconstrução, Cofres, explorador, PDF, nós comunitários, Worker Cloudflare e recuperação. Resultados detalhados ficam nos documentos técnicos em [`docs/`](docs/).

## Documentação técnica

- [Fluxo de publicação](docs/PUBLICATION_WORKFLOW.md)
- [P2P do browser](docs/BROWSER_P2P.md)
- [Versões assinadas](docs/P2P_SIGNED_VERSIONS.md)
- [Visualizador P2P](docs/P2P_VIEWER.md)
- [Cofres privados](docs/PRIVATE_VAULTS.md)
- [Uploads grandes](docs/LARGE_UPLOADS.md)
- [Testnet pública](docs/PUBLIC_TESTNET.md)
- [Operação de nós](docs/OPERATOR_NODE.md)
- [Backup e restauro](docs/BACKUP_RESTORE.md)
- [Preparação para mainnet](docs/MAINNET_READINESS.md)

## Estado

Piloto funcional em Testnet-10. Publicação, UPDATE, ROLLBACK, explorador, Cofres, Orbit, Vitrine e provas de retenção datadas estão implementados e testados localmente. Mainnet, retenção garantida, PoR contínuo, recompensas automáticas e operação em máquinas independentes continuam fora do âmbito desta versão.

## Licença

MIT. Ver [LICENSE](LICENSE). Contribuições: [CONTRIBUTING.md](CONTRIBUTING.md).

