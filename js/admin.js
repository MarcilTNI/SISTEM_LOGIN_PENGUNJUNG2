import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const appEl = document.getElementById("admin-app");

let visitorsData = [];
let filteredData = [];

function formatWibDate(isoString) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(new Date(isoString));
}

function getLocalDateKey(dateObj) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(dateObj);
}

function renderLoginView(errorMessage = "") {
  appEl.replaceChildren();

  const wrap = document.createElement("section");
  wrap.className = "card";
  wrap.style.maxWidth = "440px";
  wrap.style.margin = "32px auto";

  const heading = document.createElement("h1");
  heading.textContent = "Login Admin";

  const desc = document.createElement("p");
  desc.className = "lead";
  desc.textContent = "Masuk untuk melihat dan mengekspor data pengunjung stand.";

  const form = document.createElement("form");
  form.id = "login-form";

  const emailField = document.createElement("div");
  emailField.className = "field";
  const emailLabel = document.createElement("label");
  emailLabel.htmlFor = "admin-email";
  emailLabel.textContent = "Email";
  const emailInput = document.createElement("input");
  emailInput.id = "admin-email";
  emailInput.type = "email";
  emailInput.className = "input";
  emailInput.autocomplete = "email";
  emailInput.required = true;
  emailField.append(emailLabel, emailInput);

  const passField = document.createElement("div");
  passField.className = "field";
  const passLabel = document.createElement("label");
  passLabel.htmlFor = "admin-password";
  passLabel.textContent = "Password";
  const passInput = document.createElement("input");
  passInput.id = "admin-password";
  passInput.type = "password";
  passInput.className = "input";
  passInput.autocomplete = "current-password";
  passInput.required = true;
  passField.append(passLabel, passInput);

  const errText = document.createElement("p");
  errText.className = "error-message";
  errText.setAttribute("aria-live", "polite");
  errText.textContent = errorMessage;

  const submitBtn = document.createElement("button");
  submitBtn.type = "submit";
  submitBtn.className = "button button-primary";
  submitBtn.textContent = "Masuk";

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errText.textContent = "";
    submitBtn.disabled = true;
    submitBtn.textContent = "Masuk...";

    const { error } = await supabaseClient.auth.signInWithPassword({
      email: emailInput.value.trim(),
      password: passInput.value
    });

    if (error) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Masuk";
      renderLoginView("Email atau password salah.");
    }
  });

  form.append(emailField, passField, errText, submitBtn);
  wrap.append(heading, desc, form);
  appEl.append(wrap);
}

function exportCsv() {
  const todayKey = getLocalDateKey(new Date());
  const headers = ["No", "Nama", "NIM / NIP", "Waktu daftar"];
  const escapeCsv = (val) => `"${String(val ?? "").replaceAll('"', '""')}"`;

  const rows = filteredData.map((row, idx) => [
    escapeCsv(idx + 1),
    escapeCsv(row.name),
    escapeCsv(row.nim_nip),
    escapeCsv(formatWibDate(row.created_at))
  ].join(","));

  const csvContent = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `pengunjung-${todayKey}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function renderDashboardView() {
  appEl.replaceChildren();

  const header = document.createElement("header");
  header.style.display = "flex";
  header.style.justifyContent = "space-between";
  header.style.alignItems = "center";
  header.style.gap = "12px";
  header.style.marginBottom = "20px";

  const title = document.createElement("h1");
  title.style.margin = "0";
  title.textContent = "Rekap Pengunjung";

  const logoutBtn = document.createElement("button");
  logoutBtn.type = "button";
  logoutBtn.className = "button button-secondary";
  logoutBtn.textContent = "Keluar";
  logoutBtn.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
  });

  header.append(title, logoutBtn);

  const summaryWrap = document.createElement("section");
  summaryWrap.style.display = "grid";
  summaryWrap.style.gridTemplateColumns = "repeat(auto-fit, minmax(200px, 1fr))";
  summaryWrap.style.gap = "12px";
  summaryWrap.style.marginBottom = "16px";

  const totalCard = document.createElement("div");
  totalCard.className = "card";
  const totalLabel = document.createElement("p");
  totalLabel.className = "lead";
  totalLabel.style.margin = "0 0 4px";
  totalLabel.textContent = "Total pengunjung";
  const totalValue = document.createElement("strong");
  totalValue.style.fontSize = "24px";
  totalValue.style.color = "var(--navy-900)";
  totalValue.textContent = "0";
  totalCard.append(totalLabel, totalValue);

  const todayCard = document.createElement("div");
  todayCard.className = "card";
  const todayLabel = document.createElement("p");
  todayLabel.className = "lead";
  todayLabel.style.margin = "0 0 4px";
  todayLabel.textContent = "Pengunjung hari ini";
  const todayValue = document.createElement("strong");
  todayValue.style.fontSize = "24px";
  todayValue.style.color = "var(--navy-900)";
  todayValue.textContent = "0";
  todayCard.append(todayLabel, todayValue);

  summaryWrap.append(totalCard, todayCard);

  const toolbar = document.createElement("section");
  toolbar.style.display = "flex";
  toolbar.style.flexWrap = "wrap";
  toolbar.style.gap = "10px";
  toolbar.style.marginBottom = "16px";

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "input";
  searchInput.style.flex = "1 1 220px";
  searchInput.placeholder = "Cari nama atau NIM / NIP...";

  const refreshBtn = document.createElement("button");
  refreshBtn.type = "button";
  refreshBtn.className = "button button-secondary";
  refreshBtn.textContent = "Refresh";

  const exportBtn = document.createElement("button");
  exportBtn.type = "button";
  exportBtn.className = "button button-secondary";
  exportBtn.textContent = "Export CSV";
  exportBtn.addEventListener("click", exportCsv);

  toolbar.append(searchInput, refreshBtn, exportBtn);

  const tableWrap = document.createElement("div");
  tableWrap.className = "table-container admin-table-card";

  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  ["No", "Nama", "NIM / NIP", "Waktu daftar", "Aksi"].forEach((col) => {
    const th = document.createElement("th");
    th.textContent = col;
    headRow.append(th);
  });
  thead.append(headRow);

  const tbody = document.createElement("tbody");
  table.append(thead, tbody);
  tableWrap.append(table);

  appEl.append(header, summaryWrap, toolbar, tableWrap);

  function paintTableAndStats() {
    const todayKey = getLocalDateKey(new Date());
    const todayCount = visitorsData.filter(
      (item) => getLocalDateKey(new Date(item.created_at)) === todayKey
    ).length;

    totalValue.textContent = String(visitorsData.length);
    todayValue.textContent = String(todayCount);

    tbody.replaceChildren();
    filteredData.forEach((row, index) => {
      const tr = document.createElement("tr");

      const tdNo = document.createElement("td");
      tdNo.textContent = String(index + 1);

      const tdName = document.createElement("td");
      tdName.textContent = row.name;

      const tdNimNip = document.createElement("td");
      tdNimNip.textContent = row.nim_nip || "";

      const tdTime = document.createElement("td");
      tdTime.textContent = formatWibDate(row.created_at);

      const tdAction = document.createElement("td");
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "button button-danger";
      delBtn.textContent = "Hapus";
      delBtn.addEventListener("click", async () => {
        const ok = window.confirm(`Hapus data pengunjung "${row.name}"?`);
        if (!ok) return;

        const { error } = await supabaseClient
          .from("visitors")
          .delete()
          .eq("id", row.id);

        if (!error) {
          await loadVisitors();
        }
      });
      tdAction.append(delBtn);

      tr.append(tdNo, tdName, tdNimNip, tdTime, tdAction);
      tbody.append(tr);
    });
  }

  function applySearch() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      filteredData = [...visitorsData];
    } else {
      filteredData = visitorsData.filter(
        (item) =>
          String(item.name || "").toLowerCase().includes(q) ||
          String(item.nim_nip || "").toLowerCase().includes(q)
      );
    }
    paintTableAndStats();
  }

  async function loadVisitors() {
    const { data, error } = await supabaseClient
      .from("visitors")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      visitorsData = data;
      applySearch();
    }
  }

  searchInput.addEventListener("input", applySearch);
  refreshBtn.addEventListener("click", loadVisitors);

  await loadVisitors();
}

async function init() {
  const { data } = await supabaseClient.auth.getSession();
  if (data.session) {
    await renderDashboardView();
  } else {
    renderLoginView();
  }

  supabaseClient.auth.onAuthStateChange(async (_event, session) => {
    if (session) {
      await renderDashboardView();
    } else {
      renderLoginView();
    }
  });
}

init();