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
const adminToolbar = document.querySelector(".admin-toolbar");
const totalVisitors = document.getElementById("total-visitors");
const todayVisitors = document.getElementById("today-visitors");
const visitorTableBody = document.getElementById("visitor-table-body");
const realtimeStatus = document.createElement("span");
const realtimeStatusDot = document.createElement("span");
const realtimeStatusText = document.createElement("span");
realtimeStatus.className = "admin-realtime-status";
realtimeStatus.setAttribute("role", "status");
realtimeStatus.setAttribute("aria-live", "polite");
realtimeStatusDot.className = "admin-realtime-dot";
realtimeStatus.append(realtimeStatusDot, realtimeStatusText);
adminToolbar.append(realtimeStatus);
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
let realtimeChannel = null;
let realtimeReloadTimer = null;
let realtimeRemoval = Promise.resolve(true);
let realtimeLifecycleGeneration = 0;
let disconnectedSinceSubscribe = false;
const highlightedVisitorIds = new Set();
const highlightTimers = new Map();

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
    row.dataset.visitorId = visitor.id;
    if (highlightedVisitorIds.has(visitor.id)) {
      row.classList.add("admin-live-highlight");
    }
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
    return false;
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
      return false;
    }

    if (error) {
      dashboardError.textContent = "Data pengunjung gagal dimuat. Coba Refresh.";
      return false;
    }

    visitors = data;
    updateSummary();
    renderVisitors();
    return true;
  } catch {
    if (activeUserId === requestingUserId && loadGeneration === requestingGeneration) {
      dashboardError.textContent = "Data pengunjung gagal dimuat. Coba Refresh.";
    }
    return false;
  } finally {
    activeLoadCount -= 1;
    refreshButton.disabled = activeLoadCount > 0;
  }
}

function updateRealtimeStatus(isConnected) {
  realtimeStatus.classList.toggle("is-live", isConnected);
  realtimeStatusDot.classList.toggle("is-live", isConnected);
  realtimeStatusText.textContent = isConnected ? "Live" : "Menyambung ulang...";
}

function clearVisitorHighlight(visitorId) {
  const timer = highlightTimers.get(visitorId);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    highlightTimers.delete(visitorId);
  }
  highlightedVisitorIds.delete(visitorId);
}

function clearVisitorHighlights() {
  highlightTimers.forEach((timer) => window.clearTimeout(timer));
  highlightTimers.clear();
  highlightedVisitorIds.clear();
}

function highlightVisitor(visitorId) {
  clearVisitorHighlight(visitorId);
  highlightedVisitorIds.add(visitorId);
  const timer = window.setTimeout(() => {
    highlightedVisitorIds.delete(visitorId);
    highlightTimers.delete(visitorId);
    const row = Array.from(visitorTableBody.querySelectorAll("tr"))
      .find((item) => item.dataset.visitorId === visitorId);
    if (row) {
      row.classList.remove("admin-live-highlight");
    }
  }, 4000);
  highlightTimers.set(visitorId, timer);
}

function handleRealtimeInsert(record) {
  if (
    !record
    || typeof record.id !== "string"
    || typeof record.name !== "string"
    || typeof record.phone !== "string"
    || typeof record.email !== "string"
    || typeof record.created_at !== "string"
    || visitors.some((visitor) => visitor.id === record.id)
  ) {
    return;
  }

  visitors.unshift(record);
  highlightVisitor(record.id);
  updateSummary();
  renderVisitors();
}

function handleRealtimeDelete(record) {
  if (!record || typeof record.id !== "string") {
    return;
  }

  const previousCount = visitors.length;
  visitors = visitors.filter((visitor) => visitor.id !== record.id);
  if (visitors.length !== previousCount) {
    clearVisitorHighlight(record.id);
    updateSummary();
    renderVisitors();
  }
}

function stopRealtime() {
  realtimeLifecycleGeneration += 1;
  if (realtimeReloadTimer !== null) {
    window.clearInterval(realtimeReloadTimer);
    realtimeReloadTimer = null;
  }

  disconnectedSinceSubscribe = false;
  updateRealtimeStatus(false);
  const channel = realtimeChannel;
  realtimeChannel = null;
  if (channel) {
    realtimeRemoval = supabase.removeChannel(channel).then((status) => {
      if (status !== "ok" && activeUserId) {
        dashboardError.textContent = "Koneksi realtime gagal dihentikan dengan benar.";
      }
      return status === "ok";
    }).catch(() => {
      if (activeUserId) {
        dashboardError.textContent = "Koneksi realtime gagal dihentikan dengan benar.";
      }
      return false;
    });
  }
}

function startRealtime(userId) {
  if (!activeUserId || activeUserId !== userId || realtimeChannel) {
    return;
  }

  const lifecycleGeneration = ++realtimeLifecycleGeneration;
  updateRealtimeStatus(false);
  realtimeRemoval.then((removed) => {
    if (
      lifecycleGeneration !== realtimeLifecycleGeneration
      || activeUserId !== userId
      || realtimeChannel
    ) {
      return;
    }

    realtimeReloadTimer = window.setInterval(() => {
      if (activeUserId === userId) {
        loadVisitors();
      }
    }, 60000);

    if (!removed) {
      return;
    }

    let channel;
    channel = supabase
      .channel("admin-visitors")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "visitors" },
        (payload) => {
          if (realtimeChannel === channel && activeUserId === userId) {
            handleRealtimeInsert(payload.new);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "visitors" },
        (payload) => {
          if (realtimeChannel === channel && activeUserId === userId) {
            handleRealtimeDelete(payload.old);
          }
        }
      )
      .subscribe((status) => {
        if (realtimeChannel !== channel || activeUserId !== userId) {
          return;
        }

        if (status === "SUBSCRIBED") {
          const shouldReload = disconnectedSinceSubscribe;
          disconnectedSinceSubscribe = false;
          updateRealtimeStatus(true);
          if (shouldReload) {
            loadVisitors();
          }
        } else if (
          status === "CHANNEL_ERROR"
          || status === "TIMED_OUT"
          || status === "CLOSED"
        ) {
          disconnectedSinceSubscribe = true;
          updateRealtimeStatus(false);
        }
      });
    realtimeChannel = channel;
  });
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
    clearVisitorHighlight(visitor.id);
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
      stopRealtime();
      clearVisitorHighlights();
      activeUserId = session.user.id;
      visitors = [];
      updateSummary();
      renderVisitors();
      loadVisitors().then(() => {
        startRealtime(session.user.id);
      });
    }
  } else {
    stopRealtime();
    clearVisitorHighlights();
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