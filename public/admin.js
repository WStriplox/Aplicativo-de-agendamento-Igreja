const API_BASE_URL = (window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL
  ? window.APP_CONFIG.API_BASE_URL
  : "").replace(/\/$/, "");
const ADMIN_TOKEN_KEY = "agenda_pastoral_admin_token";

function apiUrl(path) {
  return `${API_BASE_URL}${path}`;
}

function getAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY) || "";
}

function getAuthHeaders() {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const loginForm = document.getElementById("loginForm");
const adminArea = document.getElementById("adminArea");
const adminMessage = document.getElementById("adminMessage");
const appointmentsEl = document.getElementById("appointments");
const reloadBtn = document.getElementById("reloadBtn");
const logoutBtn = document.getElementById("logoutBtn");

function setMessage(type, text) {
  adminMessage.classList.remove("hidden", "ok", "error");
  adminMessage.classList.add(type);
  adminMessage.textContent = text;
}

function clearMessage() {
  adminMessage.classList.add("hidden");
  adminMessage.textContent = "";
}

function getStatusOptions(selected) {
  const options = ["pendente", "confirmado", "cancelado", "concluido"];
  return options
    .map((status) => `<option value="${status}" ${selected === status ? "selected" : ""}>${status}</option>`)
    .join("");
}

function toWhatsappNumber(rawPhone) {
  const digits = String(rawPhone || "").replace(/\D/g, "");

  if (!digits) return "";
  if (digits.startsWith("55")) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;

  return digits;
}

function buildWhatsappUrl(item) {
  const number = toWhatsappNumber(item.phone);
  if (!number) return "";

  const text = [
    `Ola, ${item.name}.`,
    `Seu agendamento pastoral foi confirmado para ${item.date} as ${item.time}.`,
    "Qualquer ajuste, nos avise por aqui.",
    "Deus abencoe."
  ].join("\n");

  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

async function loadAppointments() {
  const res = await fetch(apiUrl("/api/admin/appointments"), {
    headers: getAuthHeaders()
  });

  if (res.status === 401) {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    loginForm.classList.remove("hidden");
    adminArea.classList.add("hidden");
    throw new Error("Sessao expirada. Entre novamente.");
  }

  if (!res.ok) {
    throw new Error("Nao foi possivel carregar os agendamentos");
  }

  const items = await res.json();
  if (!items.length) {
    appointmentsEl.innerHTML = "<p>Nenhum agendamento encontrado.</p>";
    return;
  }

  appointmentsEl.innerHTML = items
    .map((item) => {
      const whatsappUrl = buildWhatsappUrl(item);
      const whatsappButton = whatsappUrl
        ? `<button data-whatsapp="${whatsappUrl}" class="whatsapp-btn">Resposta via WhatsApp</button>`
        : "";

      return `
      <article class="item">
        <h3>${item.name}</h3>
        <p><strong>Telefone:</strong> ${item.phone}</p>
        <p><strong>Email:</strong> ${item.email || "Nao informado"}</p>
        <p><strong>Data:</strong> ${item.date} ${item.time}</p>
        <p><strong>Motivo:</strong> ${item.reason}</p>
        <p><strong>Status:</strong> ${item.status}</p>
        <footer>
          <select data-id="${item.id}">
            ${getStatusOptions(item.status)}
          </select>
          <button data-save="${item.id}">Salvar status</button>
          ${whatsappButton}
        </footer>
      </article>
    `;
    })
    .join("");
}

async function updateStatus(id) {
  const select = document.querySelector(`select[data-id="${id}"]`);
  const status = select.value;

  const res = await fetch(apiUrl(`/api/admin/appointments/${id}`), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders()
    },
    body: JSON.stringify({ status })
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "Erro ao atualizar");
  }

  setMessage("ok", "Status atualizado com sucesso.");
  await loadAppointments();
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessage();

  const formData = new FormData(loginForm);
  const payload = Object.fromEntries(formData.entries());

  const res = await fetch(apiUrl("/api/admin/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await res.json();

  if (!res.ok) {
    setMessage("error", data.error || "Falha no login");
    return;
  }

  localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
  loginForm.classList.add("hidden");
  adminArea.classList.remove("hidden");
  await loadAppointments();
});

reloadBtn.addEventListener("click", async () => {
  clearMessage();
  try {
    await loadAppointments();
  } catch (err) {
    setMessage("error", err.message);
  }
});

logoutBtn.addEventListener("click", async () => {
  try {
    await fetch(apiUrl("/api/admin/logout"), {
      method: "POST",
      headers: getAuthHeaders()
    });
  } finally {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    adminArea.classList.add("hidden");
    loginForm.classList.remove("hidden");
    setMessage("ok", "Sessao encerrada.");
  }
});

appointmentsEl.addEventListener("click", async (e) => {
  const whatsappBtn = e.target.closest("button[data-whatsapp]");
  if (whatsappBtn) {
    const url = whatsappBtn.getAttribute("data-whatsapp");
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  const saveButton = e.target.closest("button[data-save]");
  if (!saveButton) return;

  const id = saveButton.getAttribute("data-save");

  try {
    await updateStatus(id);
  } catch (err) {
    setMessage("error", err.message);
  }
});

if (getAdminToken()) {
  loginForm.classList.add("hidden");
  adminArea.classList.remove("hidden");
  loadAppointments().catch((err) => {
    setMessage("error", err.message);
  });
}
