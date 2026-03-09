const API_BASE_URL = (window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL
  ? window.APP_CONFIG.API_BASE_URL
  : "").replace(/\/$/, "");

function apiUrl(path) {
  return `${API_BASE_URL}${path}`;
}

const form = document.getElementById("appointmentForm");
const result = document.getElementById("result");
const subtitle = document.getElementById("subtitle");

function showMessage(type, html) {
  result.classList.remove("hidden", "ok", "error");
  result.classList.add(type);
  result.innerHTML = html;
}

async function loadConfig() {
  try {
    const res = await fetch(apiUrl("/api/config"));
    const data = await res.json();
    subtitle.textContent = `Pedido enviado para ${data.pastorName}.`;
  } catch {
    subtitle.textContent = "Preencha o formulario para solicitar um horario.";
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());

  try {
    const res = await fetch(apiUrl("/api/appointments"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (!res.ok) {
      showMessage("error", data.error || "Nao foi possivel enviar.");
      return;
    }

    showMessage(
      "ok",
      "<strong>Pedido enviado com sucesso.</strong><br />A equipe pastoral entrara em contato."
    );

    form.reset();
  } catch {
    showMessage("error", "Erro de conexao com o servidor.");
  }
});

loadConfig();
