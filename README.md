# Agenda Pastoral

App de agendamento pastoral com frontend publico e painel administrativo do pastor.

## Rodar localmente

```bash
npm install
# Copie .env.example para .env e configure ADMIN_PASSWORD com uma senha unica e forte.
npm start
```

Com o servidor local ativo:
- Frontend: `http://localhost:3001`
- Admin: `http://localhost:3001/admin`

## Variaveis de ambiente

Base:
- `PORT=3001`
- `ADMIN_PASSWORD` (obrigatoria; configure uma senha forte e exclusiva no ambiente ou no `.env` ignorado pelo Git; nao existe senha padrao).
- `PASTOR_NAME=Adelchi`
- `PASTOR_WHATSAPP=553193080633`
- `PASTOR_EMAIL=pastor@igreja.com`
- `FRONTEND_ORIGIN=*`

Opcionais de e-mail:
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`

## Backend separado do frontend

O backend agora aceita chamadas externas com CORS.
Quando o frontend estiver em outro dominio, ajuste:
- `FRONTEND_ORIGIN=https://seu-frontend.netlify.app`

O painel admin usa token no `localStorage`, entao nao depende mais de cookie entre dominios.

## Configurar o frontend para apontar para a API

Edite [config.js](C:\Users\wemer\Downloads\Codex Geral\agenda-pastoral-app\public\config.js):

```js
window.APP_CONFIG = {
  API_BASE_URL: "https://seu-backend.onrender.com"
};
```

## Deploy do backend no Render

1. Crie um `Web Service` apontando para este repositorio.
2. Use `npm install` como build command.
3. Use `npm start` como start command.
4. Configure as variaveis de ambiente, incluindo `ADMIN_PASSWORD`, antes de iniciar o servico. Sem ela, o servidor recusa a inicializacao. Nao reutilize senhas que tenham sido publicadas no repositorio.
5. Teste a saude em `/api/health`.

Exemplo:
- `https://seu-backend.onrender.com/api/health`

## Observacao importante

Hoje os agendamentos ficam em `data/appointments.json`.
Em hospedagem gratuita isso pode nao ser persistente entre reinicios. Para producao, o proximo passo ideal e migrar para banco.
