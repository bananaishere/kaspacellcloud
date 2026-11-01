# Autoria assinada — desenvolvimento local

O modo adicional de aliases assinados, testado localmente mas ainda sem integração
nas carteiras reais, está descrito em [OWNED_ALIASES.md](OWNED_ALIASES.md).

Esta base experimental está na branch development/ownership-backups. O candidato estável pilot-testnet-v0.2.0 mantém UPDATE pago bloqueado. Não publicar esta branch como se a autorização completa de versões estivesse terminada.

## O que é verificado

Para publicações novas, `author_pubkey` é a chave Schnorr x-only de 32 bytes em hexadecimal minúsculo. É incluída no manifesto antes de calcular o seu ID. O servidor deriva uma Merkle Root agregada dos roots das stripes na ordem guardada; o manifesto também vincula nomes, tamanhos e hashes dos ficheiros.

O autor assina uma mensagem KIP-5 emitida pelo servidor que inclui domínio, instância, testnet-10, operação CREATE/UPDATE, manifesto original, Merkle Root original, manifesto anterior, manifesto seguinte, Merkle Root seguinte, author_pubkey, revisão, nonce e validade de dois minutos. A verificação usa `sdk.verifyMessage`, sem receber chaves privadas. UPDATE exige a mesma author_pubkey do CREATE verificado, o pai atual e uma nova revisão.

O journal persistente guarda mensagem, assinatura e instante de aceitação. Ao arrancar, verifica novamente todas as provas e os manifestos. Repetição, alteração de conteúdo, autoria diferente, assinatura falsa, desafio expirado e atualização concorrente obsoleta são rejeitados. Desafios pendentes não sobrevivem a reinícios; autorizações concluídas sobrevivem.

Isto prova a autoria declarada e assinada desta publicação/linhagem. **Não prova quem criou globalmente um determinado conteúdo nem direitos de autor.** Conteúdo idêntico pode ter o mesmo root e publicações distintas. Manifestos antigos sem author_pubkey não recebem dono automaticamente; não existe prova retroativa do criador original.

## API experimental

Ativar apenas num laboratório isolado:

    CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP=true
    CELLCLOUD_OWNERSHIP_DOMAIN=http://127.0.0.1:5580

O domínio identifica o serviço assinante e deve ficar estável durante restauros. Em acesso remoto, usar HTTPS e as proteções de token/origin já exigidas pelo backend.

- Publicar novo HTML/ZIP com `author_pubkey` no query de `/api/publish`; o ID resultante inclui essa declaração, ainda sem prova de controlo da chave.
- POST `/api/ownership/challenge` recebe operação, manifesto seguinte, author_pubkey e, em UPDATE, rootManifestId. Não aceitar uma mensagem criada pelo cliente como fonte de verdade.
- Assinar exatamente o campo message na carteira compatível com KIP-5, depois de revisão humana.
- POST `/api/ownership/authorize` recebe apenas challengeId, author_pubkey e assinatura hex. A mensagem é recuperada do servidor.
- GET `/api/ownership/state` mostra as linhagens verificadas.

Os endpoints herdam token, Host e Origin da API. Por defeito estão desativados. A autorização devolve `stableAliasChanged=false` e `paymentEnabled=false`: esta fase verifica a linhagem, não altera o gateway, não transfere fundos e não desbloqueia o preço UPDATE. A integração do consentimento nas carteiras reais, proteção de todas as rotas de alteração de alias, recuperação atómica e faturação UPDATE são o próximo passo. Não basta esconder um botão na interface para autorizar versões.

As provas usam KIP-5, um domínio de assinatura diferente das transações. A compatibilidade do signMessage das versões reais KasWare/Kastle ainda não foi validada nesta fase; as assinaturas de transação já testadas não substituem esse teste. Referência: https://github.com/kaspanet/rusty-kaspa e interfaces IVerifyMessage/ISignMessage do SDK incluído.
