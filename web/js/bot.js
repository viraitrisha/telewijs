const API_BASE = "http://localhost:8000";

// ---------- Elementen ----------
const aiBtn        = document.getElementById("ai-chat-trigger");
const teaser       = document.getElementById("ai-teaser");
const teaserMsg    = document.getElementById("teaser-message");
const teaserClose  = document.getElementById("teaser-close");
const chatWidget   = document.getElementById("chat-widget");
const chatCloseBtn = document.getElementById("chat-close-btn");
const chatMessages = document.getElementById("chat-messages");
const chatForm     = document.getElementById("chat-form");
const chatInput    = document.getElementById("chat-input");

// Quick form
const quickToggle = document.getElementById("quick-toggle");
const quickFields = document.getElementById("quick-fields");
const qData       = document.getElementById("q-data");
const qMin        = document.getElementById("q-min");
const qBudget     = document.getElementById("q-budget");
const qSend       = document.getElementById("q-send");

// ---------- Teaser bubbel ----------
const teaserBerichten = [
    "Hallo! Ik ben TeleWijs, de AI-pakketadviseur van Telesur.",
    "Vragen over welk pakket het beste bij jou past?",
    "Vul je data, minuten en budget in — ik adviseer je top 3!"
];

let teaserIndex = 0;
let teaserInterval = null;

function showTeaser() {
    if (chatWidget.classList.contains("open")) return;
    teaser.classList.add("visible");
}

// Eerste keer na 1.2s tonen
setTimeout(showTeaser, 1200);

// Daarna elke 6s een nieuw bericht (alleen als chat dicht is)
teaserInterval = setInterval(() => {
    if (chatWidget.classList.contains("open")) return;
    teaserIndex = (teaserIndex + 1) % teaserBerichten.length;
    teaserMsg.textContent = teaserBerichten[teaserIndex];
    // opnieuw triggeren van de fade-in bij nieuw bericht
    if (teaser.classList.contains("visible")) {
        teaser.classList.remove("visible");
        void teaser.offsetWidth; // reflow
        teaser.classList.add("visible");
    } else {
        teaser.classList.add("visible");
    }
}, 6000);

teaserClose.addEventListener("click", (e) => {
    e.stopPropagation();
    teaser.classList.remove("visible");
    clearInterval(teaserInterval); // niet meer opdringen na handmatig sluiten
});

teaser.addEventListener("click", () => openChat());
teaser.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openChat();
    }
});

// ---------- Chat open/dicht ----------
function openChat() {
    chatWidget.classList.add("open");
    chatWidget.setAttribute("aria-hidden", "false");
    teaser.classList.remove("visible");
    setTimeout(() => chatInput.focus(), 150);
}

function closeChat() {
    chatWidget.classList.remove("open");
    chatWidget.setAttribute("aria-hidden", "true");
}

aiBtn.addEventListener("click", () => {
    chatWidget.classList.contains("open") ? closeChat() : openChat();
});

chatCloseBtn.addEventListener("click", closeChat);

// ESC sluit chat
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && chatWidget.classList.contains("open")) closeChat();
});

// ---------- Quick invulformulier ----------
quickToggle.addEventListener("click", () => {
    const isHidden = quickFields.hidden;
    quickFields.hidden = !isHidden;
    quickToggle.setAttribute("aria-expanded", String(isHidden));
});

function parsePositiveNumber(val) {
    if (val === "" || val == null) return 0;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return NaN;
    return n;
}

qSend.addEventListener("click", () => {
    const d = parsePositiveNumber(qData.value.trim());
    const m = parsePositiveNumber(qMin.value.trim());
    const b = parsePositiveNumber(qBudget.value.trim());

    if ([d, m, b].some(v => Number.isNaN(v))) {
        addBotMessage("Voer geldige (niet-negatieve) getallen in voor data, minuten en budget.");
        return;
    }
    if (d === 0 && m === 0 && b === 0) {
        addBotMessage("Vul eerst je data, minuten en/of budget in.");
        return;
    }

    const bericht =
        `Ik wil graag een pakketadvies: ${d} MB data, ${m} belminuten, budget SRD ${b}.`;
    quickFields.hidden = true;
    quickToggle.setAttribute("aria-expanded", "false");
    sendUserMessage(bericht);
});

// ---------- Berichten renderen ----------
function addUserMessage(text) {
    const div = document.createElement("div");
    div.className = "msg user-msg";
    div.textContent = text;
    chatMessages.appendChild(div);
    scrollToBottom();
}

function addBotMessage(html) {
    const div = document.createElement("div");
    div.className = "msg bot-msg";
    div.innerHTML = html;
    chatMessages.appendChild(div);
    scrollToBottom();
}

function addTyping() {
    const div = document.createElement("div");
    div.className = "msg bot-msg typing-indicator";
    div.id = "typing-indicator";
    div.textContent = "TeleWijs is aan het typen...";
    chatMessages.appendChild(div);
    scrollToBottom();
    return div;
}

function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ---------- Top 3 tabel HTML ----------
function buildAdviceHTML(antwoord, resultaat) {
    let html = `<p>${escapeHTML(antwoord || "")}</p>`;

    if (!resultaat) return html;

    // Waarschuwing edge case (bv. geen pakket dekt data/minuten)
    if (resultaat.waarschuwing) {
        html += `<div class="msg-warning">${escapeHTML(resultaat.waarschuwing)}</div>`;
    }

    // Top 3 tabel
    const top3 = Array.isArray(resultaat.top3) ? resultaat.top3 : [];
    if (top3.length > 0) {
        html += `<div class="advice-table-wrap"><table class="advice-table">
            <thead><tr><th>#</th><th>Pakket</th><th>Data</th><th>Min</th><th>Prijs</th></tr></thead><tbody>`;
        top3.forEach((p, i) => {
            html += `<tr>
                <td>${i + 1}</td>
                <td>${escapeHTML(p.pakket ?? "-")}</td>
                <td>${p.data_mb ?? "-"} MB</td>
                <td>${p.minuten ?? "-"}</td>
                <td>SRD ${p.prijs_srd ?? "-"}</td>
            </tr>`;
        });
        html += `</tbody></table></div>`;

        if (Array.isArray(resultaat.reden_per_pakket)) {
            resultaat.reden_per_pakket.forEach((r, i) => {
                if (r) {
                    html += `<p class="advice-reason"><strong>${i + 1}.</strong> ${escapeHTML(r)}</p>`;
                }
            });
        }
    } else if (resultaat.binnen_budget !== false) {
        // Geen top3 én geen budget-probleem → waarschijnlijk gewoon niets gevonden
        html += `<div class="msg-warning">Ik vond geen pakketten die aan je wensen voldoen. Probeer je data/minuten wat bij te stellen.</div>`;
    }

    // Geen pakket binnen budget → toon goedkoopste als info + CTA
    if (resultaat.binnen_budget === false && resultaat.goedkoopste_info) {
        const g = resultaat.goedkoopste_info;
        html += `<p style="margin-top:8px;">Goedkoopste pakket ter informatie:
            <strong>${escapeHTML(g.pakket)}</strong>
            (${g.data_mb} MB, ${g.minuten} min, SRD ${g.prijs_srd}).</p>`;
        html += `<button type="button" class="btn-primary"
            style="margin-top:8px;padding:8px 16px;font-size:0.8rem;border:none;"
            onclick="document.getElementById('chat-input').focus();">
            Budget vergroten / opnieuw proberen</button>`;
    }

    return html;
}

function escapeHTML(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// ---------- Verzenden naar API ----------
async function sendUserMessage(text) {
    addUserMessage(text);
    const typing = addTyping();

    try {
        const res = await fetch(`${API_BASE}/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bericht: text })
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        typing.remove();

        const html = buildAdviceHTML(data.antwoord || "Geen antwoord ontvangen.", data.resultaat);
        addBotMessage(html);

    } catch (err) {
        typing.remove();
        addBotMessage(
            `<p>Ik kan momenteel geen verbinding maken met de TeleWijs-server
             (<code>${API_BASE}</code>).</p>
             <p class="advice-reason">Controleer of het AI-team de API op
             <code>localhost:8000</code> heeft draaien en of CORS is ingeschakeld.</p>`
        );
    }
}

chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    chatInput.value = "";
    sendUserMessage(text);
});