require("dotenv").config();

const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "data", "appointments.json");
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "*";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (typeof ADMIN_PASSWORD !== "string" || ADMIN_PASSWORD.trim().length === 0) {
  console.error("ADMIN_PASSWORD deve ser configurada antes de iniciar o servidor.");
  process.exit(1);
}
const PASTOR_NAME = process.env.PASTOR_NAME || "Pastor";
const PASTOR_EMAIL = process.env.PASTOR_EMAIL || "";
const PASTOR_WHATSAPP = (process.env.PASTOR_WHATSAPP || "").replace(/\D/g, "");

const sessions = new Map();

function applyCors(res) {
  res.setHeader("Access-Control-Allow-Origin", FRONTEND_ORIGIN);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS");
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use((req, res, next) => {
  applyCors(res);
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

function readAppointments() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, "[]", "utf8");
    }

    const raw = fs.readFileSync(DATA_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveAppointments(items) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(items, null, 2), "utf8");
}

function createEmailTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });
}

async function notifyPastor(appointment) {
  const text = [
    "Novo agendamento pastoral",
    `Nome: ${appointment.name}`,
    `Telefone: ${appointment.phone}`,
    `Email: ${appointment.email || "Nao informado"}`,
    `Data desejada: ${appointment.date}`,
    `Horario desejado: ${appointment.time}`,
    `Motivo: ${appointment.reason}`
  ].join("\n");

  const encodedText = encodeURIComponent(text);
  const whatsappUrl = PASTOR_WHATSAPP
    ? `https://wa.me/${PASTOR_WHATSAPP}?text=${encodedText}`
    : "";

  let emailSent = false;
  let emailError = "";

  const transporter = createEmailTransport();

  if (transporter && PASTOR_EMAIL) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: PASTOR_EMAIL,
        subject: `Novo agendamento: ${appointment.name}`,
        text
      });
      emailSent = true;
    } catch (err) {
      emailError = err.message || "Falha ao enviar e-mail";
    }
  }

  return {
    whatsappUrl,
    emailSent,
    emailError,
    mailtoUrl: PASTOR_EMAIL
      ? `mailto:${PASTOR_EMAIL}?subject=${encodeURIComponent(
          `Novo agendamento: ${appointment.name}`
        )}&body=${encodedText}`
      : ""
  };
}

function adminOnly(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";

  if (!token || !sessions.has(token)) {
    return res.status(401).json({ error: "Nao autenticado" });
  }

  req.adminToken = token;
  next();
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "agenda-pastoral-backend" });
});

app.get("/api/config", (req, res) => {
  res.json({
    pastorName: PASTOR_NAME,
    hasWhatsapp: Boolean(PASTOR_WHATSAPP),
    hasEmail: Boolean(PASTOR_EMAIL),
    frontendOrigin: FRONTEND_ORIGIN
  });
});

app.post("/api/appointments", async (req, res) => {
  const { name, phone, email, date, time, reason } = req.body;

  if (!name || !phone || !date || !time || !reason) {
    return res.status(400).json({ error: "Preencha os campos obrigatorios." });
  }

  const items = readAppointments();
  const appointment = {
    id: crypto.randomUUID(),
    name: String(name).trim(),
    phone: String(phone).trim(),
    email: String(email || "").trim(),
    date: String(date),
    time: String(time),
    reason: String(reason).trim(),
    status: "pendente",
    createdAt: new Date().toISOString()
  };

  items.unshift(appointment);
  saveAppointments(items);

  const notifyResult = await notifyPastor(appointment);

  res.status(201).json({
    message: "Pedido enviado com sucesso.",
    appointment,
    notify: notifyResult
  });
});

app.post("/api/admin/login", (req, res) => {
  const { password } = req.body;

  if (password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Senha invalida" });
  }

  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, { createdAt: Date.now() });

  res.json({ ok: true, token });
});

app.post("/api/admin/logout", adminOnly, (req, res) => {
  sessions.delete(req.adminToken);
  res.json({ ok: true });
});

app.get("/api/admin/appointments", adminOnly, (req, res) => {
  const items = readAppointments();
  res.json(items);
});

app.patch("/api/admin/appointments/:id", adminOnly, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const allowed = new Set(["pendente", "confirmado", "cancelado", "concluido"]);

  if (!allowed.has(status)) {
    return res.status(400).json({ error: "Status invalido" });
  }

  const items = readAppointments();
  const index = items.findIndex((x) => x.id === id);

  if (index < 0) {
    return res.status(404).json({ error: "Agendamento nao encontrado" });
  }

  items[index].status = status;
  items[index].updatedAt = new Date().toISOString();
  saveAppointments(items);

  res.json(items[index]);
});

app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
