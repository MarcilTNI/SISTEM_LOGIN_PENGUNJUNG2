import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const form = document.getElementById("visitor-form");
const formCard = document.getElementById("form-card");
const successCard = document.getElementById("success-card");
const submitBtn = document.getElementById("submit-btn");

const nameInput = document.getElementById("name");
const nimNipInput = document.getElementById("nim-nip");

const nameError = document.getElementById("name-error");
const nimNipError = document.getElementById("nim-nip-error");
const formError = document.getElementById("form-error");

function normalizeNimNip(rawValue) {
  return rawValue.trim().replace(/\D+/g, "");
}

function clearErrors() {
  nameError.textContent = "";
  nimNipError.textContent = "";
  formError.textContent = "";
  nameInput.removeAttribute("aria-invalid");
  nimNipInput.removeAttribute("aria-invalid");
}

function validateForm(name, nimNip) {
  let isValid = true;

  if (name.length < 2 || name.length > 100) {
    nameError.textContent = "Nama wajib diisi (2 sampai 100 karakter).";
    nameInput.setAttribute("aria-invalid", "true");
    isValid = false;
  }

  if (!/^[0-9]{5,25}$/.test(nimNip)) {
    nimNipError.textContent = "NIM / NIP wajib diisi berupa angka (5 sampai 25 digit).";
    nimNipInput.setAttribute("aria-invalid", "true");
    isValid = false;
  }

  return isValid;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearErrors();

  const name = nameInput.value.trim();
  const normalizedNimNip = normalizeNimNip(nimNipInput.value);

  if (!validateForm(name, normalizedNimNip)) {
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Mengirim...";

  try {
    const { error } = await supabaseClient
      .from("visitors")
      .insert([{ name, nim_nip: normalizedNimNip }]);

    if (error) {
      const detailText = `${error.message || ""} ${error.details || ""}`;
      if (error.code === "23505" && detailText.includes("visitors_nim_nip_key")) {
        nimNipError.textContent = "NIM / NIP ini sudah terdaftar.";
        nimNipInput.setAttribute("aria-invalid", "true");
      } else {
        formError.textContent = "Gagal mengirim, coba lagi.";
      }
      submitBtn.disabled = false;
      submitBtn.textContent = "Kirim";
      return;
    }

    formCard.hidden = true;
    successCard.hidden = false;
  } catch {
    formError.textContent = "Gagal mengirim, coba lagi.";
    submitBtn.disabled = false;
    submitBtn.textContent = "Kirim";
  }
});