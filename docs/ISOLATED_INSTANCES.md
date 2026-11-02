# Duas instâncias locais, seis nós lógicos

Executar a partir da raiz do projeto:

    node scripts/verify-isolated-instances.mjs

O ensaio cria dois processos do sistema operativo. Cada um contém três nós
lógicos em workers isolados, usando o motor existente sem alterar o codec.
São mantidos os seis papéis de distribuição, células de 128 KiB e Reed–Solomon
10+20. Cada nó tem diretório, porta e credencial Bearer próprios. Estas
credenciais autenticam o acesso ao nó; não são identidades de consenso Kaspa.

As pastas `instance-a` e `instance-b` ficam num diretório novo sob
`.local/isolated-instances/`. Os ficheiros `*.private.json` contêm credenciais
descartáveis e ficam excluídos do Git. API 6240, gateway 6241, nós 6251–6256;
usar portas livres. O laboratório do utilizador em 5191/6070/6071 não é alterado.
O teste termina ambos os processos e conserva os dados e `result.json` para
inspeção. A função exportada permite selecionar outras portas e diretório.

## O que é verificado

1. Credenciais diferentes e recusa de acesso anónimo ou com token de outro nó.
2. Publicação que atravessa uma stripe, criação e UPDATE assinados; rejeição de
   assinatura com outra chave pública.
3. Com B desligado, reconstrução exata pelo gateway A usando três nós restantes,
   incluindo recuperação do manifesto depois de apagar a cache de teste.
4. Regresso de B e reparação de uma célula e réplica de manifesto eliminadas.
5. Com A desligado, B permanece acessível. O gateway, alojado em A, fica
   indisponível: este ensaio não implementa failover de gateways.
6. Reinício de A, recuperação da versão e provas persistidas, rollback assinado
   e verificação criptográfica das três provas guardadas.

Usa chaves públicas de fixtures sem fundos. RPC e pagamentos estão desligados.
Não há descoberta P2P autónoma: a replicação usa os endpoints HTTP autenticados
do motor atual e é coordenada pelo laboratório. Os dois processos continuam a
partilhar computador, disco e rede; não demonstram tolerância à perda da máquina.
É uma etapa local útil antes de testar operadores e equipamentos independentes.
