# Endereços estáveis com prova de autoria — desenvolvimento local

Este modo adicional ainda não está ativado no laboratório real nem publicado na
main. Ativação explícita exige ambas as flags:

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

- Integração da revisão e de `signMessage` na interface das carteiras reais.
- Confirmar compatibilidade KIP-5 das versões instaladas KasWare/Kastle.
- Filtragem pessoal autenticada e recuperação da identidade em outra máquina.
- Réplicas independentes e proteção externa do backup do diário de provas.

O diário fica no volume do coordenador e no backup; esta fase não o transforma
num registo on-chain ou replicado entre operadores independentes. UPDATE pago
e mainnet continuam bloqueados.
