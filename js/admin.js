import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config.js";

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const loginView = document.getElementById("login-view");
const dashboardView = document.getElementById("dashboard-view");
const loginForm = document.getElementById("login-form");
const loginButton = document.getElementById("login-button");
const loginError = document.getElementById("login-error");
const logoutButton = document.getElementById("logout-button");
const dashboardError = document.getElementById("dashboard-error");

function showSession(session) {
  const isLoggedIn = Boolean(session);
  loginView.hidden = isLoggedIn;
  dashboardView.hidden = !isLoggedIn;

  if (isLoggedIn) {
    loginError.textContent = "";
    dashboardError.textContent = "";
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