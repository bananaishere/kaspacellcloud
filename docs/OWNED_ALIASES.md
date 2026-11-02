# Endereços estáveis com prova de autoria — desenvolvimento local

Este modo está ativo no laboratório isolado em http://127.0.0.1:5191/, com dados
em `.local/ownership-lab`. Ainda não foi publicado na main. Ativação explícita exige ambas as flags:

```
CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP=true
CELLCLOUD_ENABLE_OWNED_ALIASES=true
```

Uma prova v2 assina também o nome e o ID do endereço estável, além do manifesto,
autor, domínio, instância, rede testnet-10, raiz original, antecessor, revisão,
nonce e validade. O nome é obrigatório na criação e permanece imutável.
O ID `owned-<48 caracteres da raiz do manifesto original>` cabe numa etiqueta
DNS, juntamente com o prefixo `app-`.

O diário de provas é a fonte única dos apontadores destes novos endereços.
Depois de guardar atomicamente uma prova válida, o gateway deriva o destino
diretamente desse diário. Não há uma segunda escrita independente no registo
de versões. Rollback requer outra prova UPDATE válida do autor original.

Neste modo, `/api/version` recusa todas as alterações. Endereços antigos
permanecem acessíveis no destino anterior, mas em modo de leitura; não podem
receber um proprietário retroativo. Apenas as provas assinadas alteram os
novos endereços. A API continua a exigir o código do operador do piloto.

## Testado

`test/owned-aliases.test.mjs` usa uma rede descartável nas portas 6050–6066:
criação, atualização e rollback assinados, assinatura de outra chave recusada,
mudança de nome recusada, concorrência/replay bloqueados, tentativa de alterar
sem assinatura recusada, endereço antigo preservado e restauro completo de
backup para outro diretório com os mesmos IDs, URLs, provas e destinos.
Sem RPC nem pagamentos.

## Ainda falta

- Filtragem pessoal autenticada e recuperação da identidade em outra máquina.
- Réplicas independentes e proteção externa do backup do diário de provas.

O diário fica no volume do coordenador e no backup; esta fase não o transforma
num registo on-chain ou replicado entre operadores independentes. UPDATE pago
e mainnet continuam bloqueados.

## Carteiras reais

CREATE foi confirmado com KasWare e Kastle em testnet-10. O SDK voltou a verificar
as duas assinaturas guardadas; ambos os endereços estáveis responderam com o
manifesto correto. Ambas completaram UPDATE (revisão 2) e rollback (revisão 3).
O diário contém seis provas válidas; o gateway voltou aos manifestos originais
`f771d5d779c1c57bf64170afd4b21899e127e86784063ee80fd9cdb090d35b4c` (KasWare) e
`616309ef136c5d51198e594ba6527183791b7a6b846676353b6e49717ae567c8` (Kastle).
Um novo backup restaurou todas as seis provas e os destinos finais, com leitura
dos conteúdos mesmo após desligar quatro nós da cópia isolada.
A interface verifica a chave contra o endereço da carteira,
o hash do manifesto, as Merkle Roots e todos os campos do desafio antes de pedir
`signMessage`. A revisão exige consentimento explícito. Publicar um ficheiro com
“Preparar autoria” apenas vincula a chave; a assinatura ocorre depois, em Aplicações.
Estas mensagens não transferem KAS. A lista global continua a ser a visão do operador.

A revisão foi reorganizada em Nova publicação e nos cartões da Biblioteca; já não
é necessário escolher hashes num formulário global. Ver [fluxo atual](PUBLICATION_WORKFLOW.md).
