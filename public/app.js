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
    const res = await fetch("/api/config");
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
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (!res.ok) {
      showMessage("error", data.error || "Nao foi possivel enviar.");
      return;
    }

    let links = "";
    if (data.notify.whatsappUrl) {
      links += `<p><a href="${data.notify.whatsappUrl}" target="_blank" rel="noreferrer">Abrir WhatsApp do pastor</a></p>`;
    }
    if (data.notify.mailtoUrl) {
      links += `<p><a href="${data.notify.mailtoUrl}">Abrir e-mail para o pastor</a></p>`;
    }

    showMessage(
      "ok",
      `<strong>Pedido enviado com sucesso.</strong><br />A equipe pastoral entrara em contato.<br />${links}`
    );

    form.reset();
  } catch {
    showMessage("error", "Erro de conexao com o servidor.");
  }
});

loadConfig();
