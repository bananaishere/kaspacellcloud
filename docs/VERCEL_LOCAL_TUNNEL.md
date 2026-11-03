# Piloto Testnet-10: Vercel com motor local

Não é necessário contratar uma VPS. A Vercel serve o frontend; este computador
conserva API, seis nós e gateway. A ponte abre endpoints HTTPS temporários com
Cloudflare Quick Tunnels. A API exige um código temporário, origens exatas e expira
após duas horas. Os links de conteúdo são públicos, em origens separadas; não
carregar dados confidenciais. Isto não torna o armazenamento permanente.

## 1. Motor local (PowerShell, terminal 1)

Na raiz do repositório, com a configuração testnet privada já preparada:

```powershell
node --env-file=.env.testnet.local scripts/dev-ownership.mjs --payments --updates
```

Se o laboratório já estiver ativo em 5191, não iniciar outra cópia. API 6070,
gateway 6071 e seis nós 6081–6086 devem permanecer ligados. Não publicar portas
dos nós. Mainnet continua bloqueada. `--updates` permite a cobrança UPDATE apenas
no laboratório testnet com autoria; omitir essa opção mantém UPDATE desativado.

## 2. Ponte HTTPS (PowerShell, terminal 2)

O script usa o executável oficial `cloudflared.exe` previamente colocado em
`.local/tools/cloudflared.exe`. Esse binário não é distribuído no Git. Numa nova
máquina, obter cloudflared através da documentação oficial:
https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/

```powershell
$env:CELLCLOUD_BRIDGE_API_PORT = '6070'
$env:CELLCLOUD_BRIDGE_GATEWAY_PORT = '6071'
$env:CELLCLOUD_BRIDGE_ORIGINS = 'https://kaspacellcloud.vercel.app'
node scripts/test-bridge.mjs --payments
```

Substituir a origem pelo endereço exato do frontend; vários endereços são separados
por vírgula, sem wildcard. Um preview Vercel diferente exige adicionar a sua origem
e reiniciar a ponte. **Sem `--payments`, a ponte bloqueia todos os broadcasts.**
Com a opção, só passa envios explícitos para drafts testnet-10 verificados pelo
motor local. Revalida a configuração testnet antes de cada envio; não muda de rede,
não assina, não envia automaticamente nem permite gerir/desligar nós.

Internamente, a API é exposta com o equivalente a:

```powershell
.local/tools/cloudflared.exe tunnel --no-autoupdate --url http://127.0.0.1:5582 --http-host-header 127.0.0.1:5582
```

Usar o script completo em vez deste comando avulso: ele gera o token, inicia o
proxy e prepara os links de gateway. O gateway conserva o Host de cada publicação,
por exemplo `--url http://127.0.0.1:6071 --http-host-header HASH.localhost:6071`.
Cada conteúdo recebe a sua própria origem HTTPS; `/gateway/HASH/` na ponte apenas
redireciona para um destino previamente preparado. Nunca serve HTML na origem da API.

O script mostra `publicApi`, `publicGateway`, validade e o painel local
http://127.0.0.1:5583/. O código de acesso só é mostrado/copiado nesse painel;
não o colocar no Git, logs partilhados ou variáveis públicas. Metadados privados
ficam em `.local/bridge/session.private.json`. Ctrl+C termina os túneis.

## 3. Variáveis de build na Vercel

Em Settings → Environment Variables, definir no ambiente a testar:

```dotenv
VITE_API_URL=https://ENDPOINT-API.trycloudflare.com
VITE_GATEWAY_URL=https://ENDPOINT-API.trycloudflare.com
```

Usar o valor real de `publicApi` nos dois campos. Nesta ponte, `VITE_GATEWAY_URL`
é a origem do resolvedor HTTP, não uma origem onde se serve o HTML dos sites.
`CELLCLOUD_PUBLIC_API_URL` continua suportada como nome anterior; remover um valor
antigo ou mantê-lo igual a `VITE_API_URL`, pois conflitos são rejeitados no build.
São URLs públicas de build; nenhuma chave/token deve ser incluída. Apesar dos
nomes VITE, o projeto usa esbuild e valida explicitamente estas variáveis.

Executar **Redeploy** após alterar as URLs. Quick Tunnels mudam de URL ao reiniciar;
nesse caso atualizar as duas variáveis e reconstruir. Uploads, manifestos e origens
devem ser preparados novamente na sessão do túnel. O serviço não funciona com o
computador desligado. Publicar o Git não cria o túnel nem configura estes valores.

## 4. Ensaio pela Vercel

1. Abrir o link no Chrome com KasWare/Kastle em testnet-10.
2. Em “Acesso ao serviço”, introduzir o código copiado do painel **local** 5583.
3. Confirmar o aviso “Kaspa Testnet-10 · Piloto de Infraestrutura” e seis nós online.
4. Publicar um ficheiro novo de teste, conferir o escalão e preparar o pagamento.
5. Rever os outputs 95/5 e a taxa; assinar na extensão. A assinatura não envia.
6. Confirmar explicitamente “Enviar na testnet-10”, uma vez, e aguardar o recibo
   do manifesto correto. Em caso de timeout de envio, consultar o recibo; não pagar
   novamente. Só abrir o conteúdo pelo recibo depois da confirmação RPC fresca.
7. Confirmar site/Drive e ZIP original. Testar recusa da assinatura, rede incorreta,
   código errado, expiração da ponte e recuperação do mesmo recibo após reinício.

O registo de autoria atual está vinculado a `http://127.0.0.1:5191`. Não reescrever
esse domínio nem as provas para fazer autorizações na Vercel. Para este ensaio,
os pagamentos e links imutáveis funcionam pela ponte; criação/UPDATE/rollback de
endereços assinados continuam na página local 5191. A migração para um domínio
de autoria público exige uma etapa própria e dados isolados. O teste remoto com
extensão e túnel real ainda tem de ser executado pelo utilizador.
