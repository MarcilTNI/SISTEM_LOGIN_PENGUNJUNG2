import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config.js";

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const loginView = document.getElementById("login-view");
const dashboardView = document.getElementById("dashboard-view");
const loginForm = document.getElementById("login-form");
const loginButton = document.getElementById("login-button");
const loginError = document.getElementById("login-error");
const logoutButton = document.getElementById("logout-button");
const dashboardError = document.getElementById("dashboard-error");
const searchInput = document.getElementById("visitor-search");
const refreshButton = document.getElementById("refresh-button");
const exportButton = document.getElementById("export-button");
const totalVisitors = document.getElementById("total-visitors");
const todayVisitors = document.getElementById("today-visitors");
const visitorTableBody = document.getElementById("visitor-table-body");
const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Jakarta"
});
const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Jakarta"
});

let activeUserId = null;
let visitors = [];
let loadGeneration = 0;
let activeLoadCount = 0;

function getJakartaDateKey(date) {
  const parts = dateKeyFormatter.formatToParts(date);
  const year = parts.find((part) => part.type === "year").value;
  const month = parts.find((part) => part.type === "month").value;
  const day = parts.find((part) => part.type === "day").value;
  return `${year}-${month}-${day}`;
}

function formatRegistrationTime(value) {
  return `${dateFormatter.format(new Date(value))} WIB`;
}

function updateSummary() {
  const today = getJakartaDateKey(new Date());
  totalVisitors.textContent = String(visitors.length);
  todayVisitors.textContent = String(
    visitors.filter((visitor) => getJakartaDateKey(new Date(visitor.created_at)) === today).length
  );
}

function createCell(value) {
  const cell = document.createElement("td");
  cell.textContent = value;
  return cell;
}

function renderVisitors() {
  const searchTerm = searchInput.value.trim().toLocaleLowerCase("id-ID");
  const matchingVisitors = visitors.filter((visitor) =>
    [visitor.name, visitor.phone, visitor.email]
      .some((value) => value.toLocaleLowerCase("id-ID").includes(searchTerm))
  );
  visitorTableBody.replaceChildren();

  if (matchingVisitors.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.textContent = visitors.length === 0
      ? "Belum ada data pengunjung."
      : "Tidak ada pengunjung yang cocok.";
    row.append(cell);
    visitorTableBody.append(row);
    return;
  }

  matchingVisitors.forEach((visitor, index) => {
    const row = document.createElement("tr");
    row.append(
      createCell(String(index + 1)),
      createCell(visitor.name),
      createCell(visitor.phone),
      createCell(visitor.email),
      createCell(formatRegistrationTime(visitor.created_at))
    );

    const actionCell = document.createElement("td");
    const deleteButton = document.createElement("button");
    deleteButton.className = "button button-danger";
    deleteButton.type = "button";
    deleteButton.textContent = "Hapus";
    deleteButton.setAttribute("aria-label", `Hapus data ${visitor.name}`);
    deleteButton.addEventListener("click", () => deleteVisitor(visitor, deleteButton));
    actionCell.append(deleteButton);
    row.append(actionCell);
    visitorTableBody.append(row);
  });
}

async function loadVisitors() {
  if (!activeUserId) {
    return;
  }

  const requestingUserId = activeUserId;
  const requestingGeneration = ++loadGeneration;
  activeLoadCount += 1;
  refreshButton.disabled = true;
  dashboardError.textContent = "";

  try {
    const { data, error } = await supabase
      .from("visitors")
      .select("id, name, phone, email, created_at")
      .order("created_at", { ascending: false });

    if (activeUserId !== requestingUserId || loadGeneration !== requestingGeneration) {
      return;
    }

    if (error) {
      dashboardError.textContent = "Data pengunjung gagal dimuat. Coba Refresh.";
      return;
    }

    visitors = data;
    updateSummary();
    renderVisitors();
  } catch {
    if (activeUserId === requestingUserId && loadGeneration === requestingGeneration) {
      dashboardError.textContent = "Data pengunjung gagal dimuat. Coba Refresh.";
    }
  } finally {
    activeLoadCount -= 1;
    refreshButton.disabled = activeLoadCount > 0;
  }
}

async function deleteVisitor(visitor, deleteButton) {
  const requestingUserId = activeUserId;
  if (!requestingUserId) {
    return;
  }

  if (!window.confirm(`Hapus data pengunjung ${visitor.name}?`)) {
    return;
  }

  deleteButton.disabled = true;
  dashboardError.textContent = "";

  try {
    const { error } = await supabase
      .from("visitors")
      .delete()
      .eq("id", visitor.id);

    if (activeUserId !== requestingUserId) {
      return;
    }

    if (error) {
      dashboardError.textContent = "Data pengunjung gagal dihapus. Coba lagi.";
      deleteButton.disabled = false;
      return;
    }

    visitors = visitors.filter((item) => item.id !== visitor.id);
    updateSummary();
    renderVisitors();
    await loadVisitors();
  } catch {
    if (activeUserId === requestingUserId) {
      dashboardError.textContent = "Data pengunjung gagal dihapus. Coba lagi.";
      deleteButton.disabled = false;
    }
  }
}

function escapeCsvValue(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function exportVisitors() {
  const rows = [
    ["No", "Nama", "Telepon", "Email", "Waktu daftar"],
    ...visitors.map((visitor, index) => [
      String(index + 1),
      visitor.name,
      visitor.phone,
      visitor.email,
      formatRegistrationTime(visitor.created_at)
    ])
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(escapeCsvValue).join(",")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `pengunjung-${getJakartaDateKey(new Date())}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showSession(session) {
  const isLoggedIn = Boolean(session);
  loginView.hidden = isLoggedIn;
  dashboardView.hidden = !isLoggedIn;

  if (isLoggedIn) {
    loginError.textContent = "";
    if (activeUserId !== session.user.id) {
      activeUserId = session.user.id;
      visitors = [];
      updateSummary();
      renderVisitors();
      loadVisitors();
    }
  } else {
    activeUserId = null;
    loadGeneration += 1;
    visitors = [];
    updateSummary();
    renderVisitors();
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.textContent = "";
  loginButton.disabled = true;
  loginButton.textContent = "Memeriksa...";

  try {
    const formData = new FormData(loginForm);
    const { error } = await supabase.auth.signInWithPassword({
      email: formData.get("email").trim(),
      password: formData.get("password")
    });

    if (error) {
      loginError.textContent = "Email atau password salah.";
    }
  } catch {
    loginError.textContent = "Email atau password salah.";
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Masuk";
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  dashboardError.textContent = "";

  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      dashboardError.textContent = "Tidak dapat keluar. Coba lagi.";
    }
  } catch {
    dashboardError.textContent = "Tidak dapat keluar. Coba lagi.";
  } finally {
    logoutButton.disabled = false;
  }
});

searchInput.addEventListener("input", renderVisitors);
refreshButton.addEventListener("click", loadVisitors);
exportButton.addEventListener("click", exportVisitors);

supabase.auth.onAuthStateChange((_event, session) => {
  showSession(session);
});

try {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    showSession(null);
    loginError.textContent = "Sesi tidak dapat diperiksa. Muat ulang halaman.";
  } else {
    showSession(data.session);
  }
} catch {
  showSession(null);
  loginError.textContent = "Sesi tidak dapat diperiksa. Muat ulang halaman.";
}