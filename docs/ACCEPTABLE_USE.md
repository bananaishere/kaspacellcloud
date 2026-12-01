# Uso aceitável

A CellCloud é um piloto de publicação verificável na Kaspa Testnet-10. Não é um
serviço de armazenamento anónimo, permanente ou imune a abuso.

## Conteúdo proibido

Não publiques, e os operadores não devem aceitar:

- conteúdo ilegal, incluindo abuso sexual de menores;
- malware, phishing, fraudes ou instruções para atacar sistemas;
- material que viole direitos de autor, marcas ou outros direitos;
- imagens íntimas não consensuais ou dados pessoais sem autorização;
- spam, conteúdo enganoso em massa ou campanhas de abuso;
- conteúdo que viole a lei aplicável ao operador ou ao deployer.

## Responsabilidades de quem publica

- Confirmar que tem direitos sobre o conteúdo.
- Compreender que uma publicação pública pode ser copiada por terceiros.
- Manter uma cópia local do original.
- Não publicar segredos, chaves, `.env`, dados pessoais ou conteúdo privado sem cifra.
- Usar Cofres para conteúdo privado e guardar a carteira e a palavra-passe.

## Responsabilidades do operador

- Aceitar apenas conteúdo que esteja disposto a alojar.
- Definir quotas, desativar uploads ou correr em modo privado/só leitura.
- Bloquear carteiras abusivas com `blockedAuthors`.
- Remover uma publicação com `node bin/cellcloud-node.mjs remove --config FILE --manifest ID` ou em **Publicações no nó** no `.exe`.
- Se a publicação estiver na Vitrine, retirar também a entrada dessa lista.
- Responder a denúncias e remover conteúdo quando necessário.
- Manter o software atualizado e o token privado.
- Não prometer retenção, disponibilidade ou pagamento que não consiga cumprir.

## Denúncias

- Conteúdo abusivo: abre uma issue com o prefixo `[Abuse]` em
  <https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node/issues/new?template=abuse.yml>.
- Vulnerabilidades: segue [SECURITY.md](../SECURITY.md); não publiques detalhes
  exploráveis numa issue pública.

Inclui apenas o link, o motivo e os factos necessários. Não incluas dados
pessoais, palavras-passe, chaves ou conteúdo sensível na denúncia.

## Limites

A CellCloud não garante retenção, disponibilidade, remuneração ou remoção global.
Cada operador controla o seu nó. A Vitrine é revista, mas os links públicos podem
existir fora dela. O piloto é Testnet-10 e não deve ser usado para produção.
