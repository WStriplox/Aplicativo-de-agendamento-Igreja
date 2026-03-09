# Agenda Pastoral (sem banco de dados)

Web app para agendamento de reunioes pastorais com:
- Frontend para membros solicitarem atendimento
- Backend/painel para o pastor ver e atualizar os pedidos
- Armazenamento em arquivo JSON (sem banco no inicio)
- Disparo por WhatsApp (link) e e-mail (SMTP opcional)

## 1) Instalar dependencias

```bash
npm install
```

## 2) Configurar ambiente

Copie `.env.example` para `.env` e ajuste os dados:
- `ADMIN_PASSWORD`: senha do painel do pastor
- `PASTOR_WHATSAPP`: numero com DDI e DDD, somente numeros
- `PASTOR_EMAIL`: e-mail do pastor
- SMTP e opcional, apenas se quiser envio real de e-mail pelo servidor

## 3) Rodar o projeto

```bash
npm start
```

Acesse:
- Frontend: `http://localhost:3000`
- Painel do pastor: `http://localhost:3000/admin`

## Como funciona sem banco

Os pedidos ficam no arquivo:
- `data/appointments.json`

Isso permite comecar rapido e depois migrar para banco quando quiser.
