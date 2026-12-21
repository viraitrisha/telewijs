const API_BASE = "http://localhost:8000";

// ============================================================
// FALLBACK DEMO-DATA
// ============================================================
const FALLBACK_DATA = {
    regel: "Goedkoopste pakket dat zowel de gevraagde data als belminuten dekt",
    test_profielen: [
        { profiel_id: "P01", data_mb: 3000, minuten: 100, budget_srd: 150,
          beste_pakket: "Midden Plus",
          top3: ["Midden Plus", "Basis Plus", "Data+"],
          afstand_top1: 0.12, top3_binnen_budget: true, beste_in_top3: true },
        { profiel_id: "P02", data_mb: 500, minuten: 400, budget_srd: 80,
          beste_pakket: "Bel",
          top3: ["Bel", "Basis", "Midden Plus"],
          afstand_top1: 0.08, top3_binnen_budget: true, beste_in_top3: true },
        { profiel_id: "P03", data_mb: 20000, minuten: 50, budget_srd: 40,
          beste_pakket: "geen", top3: [], afstand_top1: null,
          top3_binnen_budget: true, beste_in_top3: false },
        { profiel_id: "P04", data_mb: 1500, minuten: 200, budget_srd: 60,
          beste_pakket: "Basis",
          top3: ["Basis", "Midden Plus", "Bel"],
          afstand_top1: 0.05, top3_binnen_budget: false, beste_in_top3: true }
    ],
    randgevallen: [
        { profiel_id: "R01", data_mb: 0, minuten: 0, budget_srd: 50,
          bot_reactie: "Geen data en minuten opgegeven — vraag om verduidelijking.",
          correct_afgehandeld: true },
        { profiel_id: "R02", data_mb: -500, minuten: 100, budget_srd: 80,
          bot_reactie: "Negatieve data genegeerd; advies op basis van 0 MB en 100 min.",
          correct_afgehandeld: true },
        { profiel_id: "R03", data_mb: 2000, minuten: null, budget_srd: 90,
          bot_reactie: "Minuten ontbreken — 0 aangenomen.",
          correct_afgehandeld: false }
    ],
    live_logs: [
        { tijdstip: "2026-12-15T10:23:00Z", data_mb: 2000, minuten: 80, budget_srd: 120,
          top1: "Midden Plus", binnen_budget: true },
        { tijdstip: "2026-12-15T14:11:00Z", data_mb: 5000, minuten: 150, budget_srd: 200,
          top1: "Data+", binnen_budget: true },
        { tijdstip: "2026-12-16T09:45:00Z", data_mb: 800, minuten: 300, budget_srd: 90,
          top1: "Bel", binnen_budget: true }
    ],
    historie_per_maand: []
};

// ============================================================
// STATE
// ============================================================
let currentData = FALLBACK_DATA;
let chartBeste, chartBudget, chartPackages, chartActivity, chartHistory;

// ============================================================
// THEME
// ============================================================
const COLORS = {
    blue:      "#10069f",
    blueLight: "#4f46e5",
    yellow:    "#ffd700",
    green:     "#16a34a",
    red:       "#dc2626",
    gray:      "#e5e7eb",
    grayLight: "#f0f0ff"
};

// ============================================================
// HELPERS
// ============================================================
function escapeHTML(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

/** "geen" is een geldige waarde die "geen match" betekent. */
function hasBestPackage(p) {
    return !!(p.beste_pakket && p.beste_pakket !== "geen");
}

function formatNullable(value, fallback = "<em>leeg</em>") {
    if (value === null || value === undefined || value === "") return fallback;
    return value;
}

function formatTimestamp(iso) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleString("nl-NL", {
        day: "2-digit", month: "2-digit",
        hour: "2-digit", minute: "2-digit"
    });
}

// ============================================================
// CHART.JS INIT
// ============================================================
function initCharts() {
    if (typeof Chart === "undefined") {
        console.warn("Chart.js niet geladen — grafieken worden overgeslagen.");
        return;
    }

    Chart.defaults.font.family = "'Poppins', sans-serif";
    Chart.defaults.font.size = 11;
    Chart.defaults.color = "#666";

    // --- 80% regel donut ---
    chartBeste = new Chart(document.getElementById("chart-beste"), {
        type: "doughnut",
        data: {
            labels: ["Geslaagd", "Gefaald"],
            datasets: [{
                data: [0, 1],
                backgroundColor: [COLORS.green, COLORS.gray],
                borderWidth: 0,
                cutout: "72%",
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "72%",
            plugins: { legend: { display: false } }
        }
    });

    // --- Budget donut ---
    chartBudget = new Chart(document.getElementById("chart-budget"), {
        type: "doughnut",
        data: {
            labels: ["Binnen budget", "Buiten budget"],
            datasets: [{
                data: [0, 1],
                backgroundColor: [COLORS.blue, COLORS.gray],
                borderWidth: 0,
                cutout: "72%",
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "72%",
            plugins: { legend: { display: false } }
        }
    });

    // --- Populaire pakketten (bar) ---
    chartPackages = new Chart(document.getElementById("chart-packages"), {
        type: "bar",
        data: {
            labels: [],
            datasets: [{
                label: "Aantal keer in top 3",
                data: [],
                backgroundColor: COLORS.yellow,
                borderColor: COLORS.blue,
                borderWidth: 1.5,
                borderRadius: 6,
                borderSkipped: false,
                maxBarThickness: 46
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: ctx => `${ctx.parsed.y}× in top 3`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { precision: 0, stepSize: 1 },
                    grid: { color: COLORS.grayLight }
                },
                x: {
                    grid: { display: false },
                    ticks: { maxRotation: 30, minRotation: 0 }
                }
            }
        }
    });

    // --- Chat activiteit (line) ---
    chartActivity = new Chart(document.getElementById("chart-activity"), {
        type: "line",
        data: {
            labels: [],
            datasets: [{
                label: "Aanvragen",
                data: [],
                borderColor: COLORS.blue,
                backgroundColor: "rgba(16, 6, 159, 0.12)",
                fill: true,
                tension: 0.35,
                pointBackgroundColor: COLORS.yellow,
                pointBorderColor: COLORS.blue,
                pointBorderWidth: 2,
                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { precision: 0 },
                    grid: { color: COLORS.grayLight }
                },
                x: { grid: { display: false } }
            }
        }
    });

    // --- Historie 24 maanden (dual-axis line) ---
    chartHistory = new Chart(document.getElementById("chart-history"), {
        type: "line",
        data: {
            labels: [],
            datasets: [
                {
                    label: "Data (MB)",
                    data: [],
                    borderColor: COLORS.blue,
                    backgroundColor: "rgba(16, 6, 159, 0.12)",
                    fill: true,
                    tension: 0.3,
                    yAxisID: "y",
                    pointRadius: 2,
                    pointHoverRadius: 4
                },
                {
                    label: "Minuten",
                    data: [],
                    borderColor: "#d97706",
                    backgroundColor: "rgba(255, 215, 0, 0.15)",
                    borderDash: [5, 3],
                    fill: false,
                    tension: 0.3,
                    yAxisID: "y1",
                    pointRadius: 2,
                    pointHoverRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: {
                    position: "bottom",
                    labels: { boxWidth: 12, font: { size: 10 }, padding: 12 }
                }
            },
            scales: {
                y:  {
                    position: "left",
                    beginAtZero: true,
                    title: { display: true, text: "MB" },
                    grid: { color: COLORS.grayLight }
                },
                y1: {
                    position: "right",
                    beginAtZero: true,
                    title: { display: true, text: "minuten" },
                    grid: { drawOnChartArea: false }
                },
                x: { grid: { display: false } }
            }
        }
    });
}

// ============================================================
// DATA LOADEN
// ============================================================
async function loadAdminData() {
    const banner = document.getElementById("status-banner");
    const note = document.getElementById("data-source-note");
    const refreshBtn = document.getElementById("refresh-btn");

    refreshBtn.classList.add("spinning");
    banner.classList.remove("ok", "warn");

    try {
        const res = await fetch(`${API_BASE}/admin/overzicht`);
        if (!res.ok) throw new Error("HTTP " + res.status);
        currentData = await res.json();
        note.textContent = "Live data geladen vanaf localhost:8000/admin/overzicht.";
        banner.classList.add("ok");
    } catch (e) {
        currentData = FALLBACK_DATA;
        note.textContent = "Kon geen verbinding maken met localhost:8000/admin/overzicht — demo-data wordt getoond.";
        banner.classList.add("warn");
    } finally {
        refreshBtn.classList.remove("spinning");
    }

    document.getElementById("last-updated").textContent =
        "Laatst bijgewerkt: " + new Date().toLocaleTimeString("nl-NL");

    renderAdmin();
}

// ============================================================
// RENDER ALLES
// ============================================================
function renderAdmin() {
    const profielen = currentData.test_profielen || [];
    const rand      = currentData.randgevallen  || [];
    const logs      = currentData.live_logs     || [];
    const historie  = currentData.historie_per_maand || [];

    renderKPI(profielen, logs);
    updateCharts(profielen, logs, historie);
    renderInsights(profielen, logs, rand);
    renderProfiles(profielen);
    renderEdgeCases(rand);
    renderLogs(logs);

    document.getElementById("rule-box").textContent = currentData.regel || "-";
}

// ============================================================
// KPI's
// ============================================================
function renderKPI(profielen, logs) {
    const totaal     = profielen.length;
    const besteOk    = profielen.filter(p => p.beste_in_top3).length;
    const budgetOk   = profielen.filter(p => p.top3_binnen_budget).length;
    const geenMatch  = profielen.filter(p => !hasBestPackage(p)).length;
    const pctBeste   = totaal ? Math.round((besteOk / totaal) * 100) : 0;
    const pctBudget  = totaal ? Math.round((budgetOk / totaal) * 100) : 0;
    const doel       = Math.ceil(totaal * 0.8);

    document.getElementById("kpi-grid").innerHTML = `
        <div class="kpi-card">
            <div class="kpi-card-header">
                <div class="kpi-icon"><i class="fa-solid fa-database"></i></div>
                <h3>Totaal testprofielen</h3>
            </div>
            <div class="value">${totaal}</div>
            <small>${geenMatch} zonder match (geen)</small>
        </div>

        <div class="kpi-card ${pctBeste >= 80 ? 'success' : 'fail'}">
            <div class="kpi-card-header">
                <div class="kpi-icon"><i class="fa-solid fa-bullseye"></i></div>
                <h3>80%-regel (beste in top 3)</h3>
            </div>
            <div class="value">${pctBeste}% <small>(${besteOk}/${totaal})</small></div>
            <small>Doel: minimaal ${doel} van ${totaal}</small>
        </div>

        <div class="kpi-card ${pctBudget === 100 ? 'success' : 'fail'}">
            <div class="kpi-card-header">
                <div class="kpi-icon"><i class="fa-solid fa-sack-dollar"></i></div>
                <h3>100%-regel (binnen budget)</h3>
            </div>
            <div class="value">${pctBudget}% <small>(${budgetOk}/${totaal})</small></div>
            <small>Doel: 100% binnen budget</small>
        </div>

        <div class="kpi-card">
            <div class="kpi-card-header">
                <div class="kpi-icon"><i class="fa-solid fa-comments"></i></div>
                <h3>Live chat logs</h3>
            </div>
            <div class="value">${logs.length}</div>
            <small>Aanvragen via TeleWijs</small>
        </div>
    `;
}

// ============================================================
// CHARTS UPDATEN
// ============================================================
function updateCharts(profielen, logs, historie) {
    if (typeof Chart === "undefined" || !chartBeste) return;

    const totaal    = profielen.length;
    const besteOk   = profielen.filter(p => p.beste_in_top3).length;
    const besteFail = totaal - besteOk;
    const budgetOk  = profielen.filter(p => p.top3_binnen_budget).length;
    const budgetFail = totaal - budgetOk;

    // --- 80% donut ---
    chartBeste.data.datasets[0].data = totaal > 0 ? [besteOk, besteFail] : [0, 1];
    chartBeste.update();

    const pctB = totaal ? Math.round((besteOk / totaal) * 100) : 0;
    document.getElementById("donut-beste-center").innerHTML =
        `<div class="big">${pctB}%</div><div class="small">${besteOk}/${totaal}</div>`;

    // --- Budget donut ---
    chartBudget.data.datasets[0].data = totaal > 0 ? [budgetOk, budgetFail] : [0, 1];
    chartBudget.update();

    const pctBud = totaal ? Math.round((budgetOk / totaal) * 100) : 0;
    document.getElementById("donut-budget-center").innerHTML =
        `<div class="big">${pctBud}%</div><div class="small">${budgetOk}/${totaal}</div>`;

    // --- Populaire pakketten (skip "geen") ---
    const packageCounts = {};
    profielen.forEach(p => {
        (p.top3 || []).forEach(name => {
            if (name && name !== "geen") {
                packageCounts[name] = (packageCounts[name] || 0) + 1;
            }
        });
    });
    const sorted = Object.entries(packageCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6);

    const packagesEmpty = document.getElementById("packages-empty");
    if (sorted.length === 0) {
        chartPackages.data.labels = [];
        chartPackages.data.datasets[0].data = [];
        packagesEmpty.hidden = false;
    } else {
        chartPackages.data.labels = sorted.map(s => s[0]);
        chartPackages.data.datasets[0].data = sorted.map(s => s[1]);
        packagesEmpty.hidden = true;
    }
    chartPackages.update();

    // --- Chat activiteit per dag ---
    const byDay = {};
    logs.forEach(l => {
        if (!l.tijdstip) return;
        const date = new Date(l.tijdstip);
        if (isNaN(date.getTime())) return;
        const key = date.toISOString().split("T")[0];
        byDay[key] = (byDay[key] || 0) + 1;
    });
    const days = Object.keys(byDay).sort().slice(-7);

    const activityEmpty = document.getElementById("activity-empty");
    if (days.length === 0) {
        chartActivity.data.labels = [];
        chartActivity.data.datasets[0].data = [];
        activityEmpty.hidden = false;
    } else {
        chartActivity.data.labels = days.map(d => {
            const [, m, day] = d.split("-");
            return `${day}/${m}`;
        });
        chartActivity.data.datasets[0].data = days.map(d => byDay[d]);
        activityEmpty.hidden = true;
    }
    chartActivity.update();

    // --- Historie 24 maanden ---
    const historyEmpty = document.getElementById("history-empty");
    if (!historie || historie.length === 0) {
        chartHistory.data.labels = [];
        chartHistory.data.datasets[0].data = [];
        chartHistory.data.datasets[1].data = [];
        historyEmpty.hidden = false;
    } else {
        chartHistory.data.labels = historie.map(h => h.maand);
        chartHistory.data.datasets[0].data = historie.map(h => h.gem_data_mb ?? 0);
        chartHistory.data.datasets[1].data = historie.map(h => h.gem_minuten ?? 0);
        historyEmpty.hidden = true;
    }
    chartHistory.update();
}

// ============================================================
// INZICHTEN
// ============================================================
function renderInsights(profielen, logs, rand) {
    const insights = [];
    const totaal = profielen.length;

    if (totaal > 0) {
        const besteOk   = profielen.filter(p => p.beste_in_top3).length;
        const pctBeste  = Math.round((besteOk / totaal) * 100);
        const doel      = Math.ceil(totaal * 0.8);

        if (pctBeste >= 80) {
            insights.push(`<i class="fa-solid fa-check-circle"></i>
                <div><strong>80%-regel gehaald</strong> — ${besteOk}/${totaal} (${pctBeste}%) heeft het beste pakket in top 3.</div>`);
        } else {
            insights.push(`<i class="fa-solid fa-triangle-exclamation"></i>
                <div><strong>80%-regel niet gehaald</strong> — ${besteOk}/${totaal} (${pctBeste}%). Doel is ${doel}/${totaal}.</div>`);
        }

        const budgetOk  = profielen.filter(p => p.top3_binnen_budget).length;
        const pctBudget = Math.round((budgetOk / totaal) * 100);
        if (pctBudget === 100) {
            insights.push(`<i class="fa-solid fa-check-circle"></i>
                <div><strong>Budget-regel 100%</strong> — alle top 3 vallen binnen budget.</div>`);
        } else {
            insights.push(`<i class="fa-solid fa-triangle-exclamation"></i>
                <div><strong>Budget-regel niet 100%</strong> — ${budgetOk}/${totaal} (${pctBudget}%) binnen budget.</div>`);
        }

        const geenMatch = profielen.filter(p => !hasBestPackage(p)).length;
        if (geenMatch > 0) {
            insights.push(`<i class="fa-solid fa-circle-question"></i>
                <div><strong>${geenMatch}</strong> profiel(en) zonder match — geen pakket dekt de vraag volledig.</div>`);
        }

        const dists = profielen
            .map(p => p.afstand_top1)
            .filter(d => typeof d === "number" && Number.isFinite(d));
        if (dists.length) {
            const avg = dists.reduce((a, b) => a + b, 0) / dists.length;
            insights.push(`<i class="fa-solid fa-ruler"></i>
                <div>Gemiddelde afstand tot top 1: <strong>${avg.toFixed(2)}</strong>.</div>`);
        }

        // Meest aanbevolen pakket (skip "geen")
        const counts = {};
        profielen.forEach(p => (p.top3 || []).forEach(t => {
            if (t && t !== "geen") counts[t] = (counts[t] || 0) + 1;
        }));
        const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
        if (top) {
            insights.push(`<i class="fa-solid fa-trophy"></i>
                <div><strong>${escapeHTML(top[0])}</strong> wordt het vaakst aanbevolen (${top[1]}× in top 3).</div>`);
        }
    } else {
        insights.push(`<i class="fa-solid fa-circle-info"></i>
            <div>Nog geen testprofielen geladen.</div>`);
    }

    if (rand && rand.length) {
        const correct = rand.filter(r => r.correct_afgehandeld === true).length;
        const pct = Math.round((correct / rand.length) * 100);
        insights.push(`<i class="fa-solid fa-shield-halved"></i>
            <div><strong>${correct}/${rand.length}</strong> randgevallen (${pct}%) correct afgehandeld.</div>`);
    }

    if (logs.length === 0) {
        insights.push(`<i class="fa-solid fa-comment-slash"></i>
            <div>Nog geen live chat aanvragen ontvangen.</div>`);
    } else {
        const okCount = logs.filter(l => l.binnen_budget).length;
        const pct = Math.round((okCount / logs.length) * 100);
        insights.push(`<i class="fa-solid fa-comments"></i>
            <div><strong>${logs.length}</strong> live aanvragen, ${pct}% binnen budget.</div>`);
    }

    document.getElementById("insights-list").innerHTML =
        insights.map(i => `<li>${i}</li>`).join("");
}

// ============================================================
// PROFIELEN TABEL
// ============================================================
function renderProfiles(profielen) {
    const filter = document.getElementById("filter-select").value;
    let filtered = profielen;

    if (filter === "fail-beste")  filtered = profielen.filter(p => !p.beste_in_top3);
    if (filter === "fail-budget") filtered = profielen.filter(p => !p.top3_binnen_budget);
    if (filter === "no-match")    filtered = profielen.filter(p => !hasBestPackage(p));

    document.getElementById("filter-count").textContent =
        `${filtered.length} van ${profielen.length} profielen`;

    const tbody = document.getElementById("profiles-tbody");
    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9">
            <div class="empty-state">
                <i class="fa-solid fa-inbox"></i>
                Geen profielen voor dit filter.
            </div>
        </td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(p => {
        const match = hasBestPackage(p);
        const top3 = Array.isArray(p.top3) ? p.top3.filter(t => t && t !== "geen") : [];
        return `
            <tr>
                <td>${escapeHTML(p.profiel_id)}</td>
                <td>${p.data_mb}</td>
                <td>${p.minuten}</td>
                <td>${p.budget_srd}</td>
                <td>${match ? escapeHTML(p.beste_pakket) : "<em>Geen match</em>"}</td>
                <td>${top3.length ? escapeHTML(top3.join(", ")) : "<em>Geen</em>"}</td>
                <td>${typeof p.afstand_top1 === "number" ? p.afstand_top1.toFixed(2) : "-"}</td>
                <td><span class="badge ${p.beste_in_top3 ? 'ok' : 'fail'}">
                    ${p.beste_in_top3 ? "Ja" : "Nee"}</span></td>
                <td><span class="badge ${p.top3_binnen_budget ? 'ok' : 'fail'}">
                    ${p.top3_binnen_budget ? "Ja" : "Nee"}</span></td>
            </tr>
        `;
    }).join("");
}

// ============================================================
// RANDGEVALLEN TABEL
// ============================================================
function renderEdgeCases(randgevallen) {
    const countEl = document.getElementById("edge-count");
    const tbody   = document.getElementById("edge-tbody");

    if (!randgevallen || randgevallen.length === 0) {
        countEl.textContent = "0 randgevallen";
        tbody.innerHTML = `<tr><td colspan="6">
            <div class="empty-state">
                <i class="fa-solid fa-inbox"></i>
                Nog geen randgevallen getest.
            </div>
        </td></tr>`;
        return;
    }

    countEl.textContent =
        `${randgevallen.length} randgeval${randgevallen.length === 1 ? "" : "len"}`;

    tbody.innerHTML = randgevallen.map(r => {
        let statusClass, statusText;
        if (r.correct_afgehandeld === true) {
            statusClass = "ok";   statusText = "Correct";
        } else if (r.correct_afgehandeld === false) {
            statusClass = "fail"; statusText = "Fout";
        } else {
            statusClass = "warn"; statusText = "Onbekend";
        }

        return `
            <tr>
                <td><strong>${escapeHTML(r.profiel_id)}</strong></td>
                <td>${formatNullable(r.data_mb)}</td>
                <td>${formatNullable(r.minuten)}</td>
                <td>${formatNullable(r.budget_srd)}</td>
                <td class="wrap">${escapeHTML(r.bot_reactie || "-")}</td>
                <td><span class="badge ${statusClass}">${statusText}</span></td>
            </tr>
        `;
    }).join("");
}

// ============================================================
// LIVE LOGS TABEL
// ============================================================
function renderLogs(logs) {
    document.getElementById("log-count").textContent =
        `${logs.length} aanvra${logs.length === 1 ? "ag" : "gen"}`;

    const tbody = document.getElementById("logs-tbody");
    if (logs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6">
            <div class="empty-state">
                <i class="fa-solid fa-comment-slash"></i>
                Nog geen live logs ontvangen.
            </div>
        </td></tr>`;
        return;
    }

    tbody.innerHTML = logs.map(l => `
        <tr>
            <td>${formatTimestamp(l.tijdstip)}</td>
            <td>${l.data_mb}</td>
            <td>${l.minuten}</td>
            <td>${l.budget_srd}</td>
            <td>${l.top1 ? escapeHTML(l.top1) : "-"}</td>
            <td><span class="badge ${l.binnen_budget ? 'ok' : 'fail'}">
                ${l.binnen_budget ? "Ja" : "Nee"}</span></td>
        </tr>
    `).join("");
}

// ============================================================
// CSV EXPORT
// ============================================================
function exportData() {
    const profielen = currentData.test_profielen || [];
    const rand      = currentData.randgevallen  || [];
    const logs      = currentData.live_logs     || [];
    const historie  = currentData.historie_per_maand || [];

    const esc = (v) => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    let csv = "# TELESUR TELEWIJS – EVALUATIE EXPORT\n";
    csv += `# Gegenereerd: ${new Date().toISOString()}\n`;
    csv += `# Regel: ${currentData.regel || "-"}\n\n`;

    // Profielen
    csv += "profiel_id,data_mb,minuten,budget_srd,beste_pakket,top3,afstand_top1,beste_in_top3,top3_binnen_budget\n";
    profielen.forEach(p => {
        csv += [
            esc(p.profiel_id),
            p.data_mb, p.minuten, p.budget_srd,
            esc(p.beste_pakket ?? ""),
            esc((p.top3 || []).join(" | ")),
            p.afstand_top1 ?? "",
            p.beste_in_top3 ?? "",
            p.top3_binnen_budget ?? ""
        ].join(",") + "\n";
    });

    // Randgevallen
    csv += "\n\n# RANDGEVALLEN\n";
    csv += "profiel_id,data_mb,minuten,budget_srd,bot_reactie,correct_afgehandeld\n";
    rand.forEach(r => {
        csv += [
            esc(r.profiel_id),
            r.data_mb ?? "", r.minuten ?? "", r.budget_srd ?? "",
            esc(r.bot_reactie ?? ""),
            r.correct_afgehandeld ?? ""
        ].join(",") + "\n";
    });

    // Logs
    csv += "\n\n# LIVE LOGS\n";
    csv += "tijdstip,data_mb,minuten,budget_srd,top1,binnen_budget\n";
    logs.forEach(l => {
        csv += [
            esc(l.tijdstip), l.data_mb, l.minuten, l.budget_srd,
            esc(l.top1 ?? ""), l.binnen_budget ?? ""
        ].join(",") + "\n";
    });

    // Historie
    if (historie.length) {
        csv += "\n\n# HISTORIE PER MAAND\n";
        csv += "maand,gem_data_mb,gem_minuten\n";
        historie.forEach(h => {
            csv += [
                esc(h.maand), h.gem_data_mb ?? "", h.gem_minuten ?? ""
            ].join(",") + "\n";
        });
    }

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `telewijjs-evaluatie-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
}

// ============================================================
// EVENT LISTENERS + INIT
// ============================================================
document.getElementById("filter-select").addEventListener("change", () => {
    renderProfiles(currentData.test_profielen || []);
});

document.getElementById("refresh-btn").addEventListener("click", loadAdminData);
document.getElementById("export-btn").addEventListener("click", exportData);

initCharts();
loadAdminData();