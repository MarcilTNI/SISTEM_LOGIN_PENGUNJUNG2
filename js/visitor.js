import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config.js";

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const form = document.getElementById("visitor-form");
const submitButton = document.getElementById("submit-button");
const formError = document.getElementById("form-error");
const successScreen = document.getElementById("success-screen");

const fields = {
  name: {
    input: document.getElementById("visitor-name"),
    error: document.getElementById("name-error")
  },
  phone: {
    input: document.getElementById("visitor-phone"),
    error: document.getElementById("phone-error")
  },
  email: {
    input: document.getElementById("visitor-email"),
    error: document.getElementById("email-error")
  }
};

function normalizePhone(value) {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
}

function setFieldError(field, message) {
  field.error.textContent = message;
  field.input.setAttribute("aria-invalid", message ? "true" : "false");
}

function validate(name, phone, email) {
  let valid = true;

  if (name.length < 2 || name.length > 100) {
    setFieldError(fields.name, "Nama harus terdiri dari 2 sampai 100 karakter.");
    valid = false;
  } else {
    setFieldError(fields.name, "");
  }

  const phoneDigits = phone.replace(/\D/g, "");
  const supportedPhoneFormat = /^08\d+$/.test(phoneDigits) || /^628\d+$/.test(phoneDigits);
  const normalizedPhone = normalizePhone(phone);
  if (!supportedPhoneFormat || normalizedPhone.length < 10 || normalizedPhone.length > 15) {
    setFieldError(fields.phone, "Masukkan nomor telepon 08xx atau 628xx dengan 10 sampai 15 digit.");
    valid = false;
  } else {
    setFieldError(fields.phone, "");
  }

  if (
    email.length > 254 ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
  ) {
    setFieldError(fields.email, "Masukkan alamat email yang valid.");
    valid = false;
  } else {
    setFieldError(fields.email, "");
  }

  return { valid, normalizedPhone };
}

Object.values(fields).forEach((field) => {
  field.input.addEventListener("input", () => {
    setFieldError(field, "");
    formError.textContent = "";
  });
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.textContent = "";

  const name = fields.name.input.value.trim();
  const email = fields.email.input.value.trim().toLowerCase();
  const result = validate(name, fields.phone.input.value, email);

  if (!result.valid) {
    const firstInvalidField = Object.values(fields).find(
      (field) => field.input.getAttribute("aria-invalid") === "true"
    );
    firstInvalidField.input.focus();
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Mengirim...";

  try {
    const { error } = await supabase.from("visitors").insert({
      name,
      phone: result.normalizedPhone,
      email
    });

    if (error) {
      if (error.code === "23505") {
        const duplicateInfo = `${error.message || ""} ${error.details || ""}`;
        if (duplicateInfo.includes("visitors_phone_key")) {
          formError.textContent = "Nomor telepon ini sudah terdaftar.";
        } else if (duplicateInfo.includes("visitors_email_key")) {
          formError.textContent = "Email ini sudah terdaftar.";
        } else {
          formError.textContent = "Gagal mengirim, coba lagi.";
        }
      } else {
        formError.textContent = "Gagal mengirim, coba lagi.";
      }
      return;
    }

    form.hidden = true;
    successScreen.hidden = false;
  } catch {
    formError.textContent = "Gagal mengirim, coba lagi.";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Kirim";
  }
});
