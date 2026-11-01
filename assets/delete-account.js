(function () {
  const SUPABASE_URL = "https://exlcrsifebjjawzcdutk.supabase.co";
  const PUBLISHABLE_KEY = "sb_publishable_FXtPs7W2HFgapJc12pGzIA_bnyYmZ_W";

  const loginForm = document.getElementById("login-form");
  const loginBtn = document.getElementById("login-btn");
  const loginMsg = document.getElementById("login-msg");
  const email = document.getElementById("email");
  const password = document.getElementById("password");
  const forgotLink = document.getElementById("forgot-link");
  const deletePanel = document.getElementById("delete-panel");
  const signedInAs = document.getElementById("signed-in-as");
  const confirm = document.getElementById("confirm");
  const deleteBtn = document.getElementById("delete-btn");
  const deleteMsg = document.getElementById("delete-msg");

  let accessToken = null;
  let accountDeleted = false;
  let deleteInProgress = false;

  function show(el, ok) {
    el.classList.remove("hidden");
    el.classList.toggle("ok", ok === true);
    el.classList.toggle("error", ok === false);
  }

  function hide(el) {
    el.textContent = "";
  }

  async function postJson(url, body, headers) {
    const res = await fetch(url, {
      method: "POST",
      headers: Object.assign(
        { "Content-Type": "application/json", apikey: PUBLISHABLE_KEY },
        headers || {}
      ),
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    let data = null;
    try { data = await res.json(); } catch (_) { /* non-JSON */ }
    return { status: res.status, data };
  }

  function setBusy(btn, busy, label) {
    btn.disabled = busy;
    btn.setAttribute("aria-busy", String(busy));
    btn.textContent = label;
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hide(loginMsg);
    setBusy(loginBtn, true, "Signing in…");

    try {
      const { status, data } = await postJson(
        SUPABASE_URL + "/auth/v1/token?grant_type=password",
        { email: email.value.trim(), password: password.value }
      );
      if (status !== 200 || !data?.access_token) {
        show(loginMsg, false);
        loginMsg.textContent = "Sign-in failed. Check your email and password.";
        return;
      }
      accessToken = data.access_token;
      signedInAs.textContent = "Signed in as " + email.value.trim() + ".";
      hide(loginMsg);
      loginForm.classList.add("hidden");
      deletePanel.classList.remove("hidden");
      email.disabled = true;
      password.value = "";
      confirm.focus();
    } catch (err) {
      show(loginMsg, false);
      loginMsg.textContent = "Something went wrong. Please try again.";
    } finally {
      password.value = "";
      setBusy(loginBtn, false, "Sign in");
    }
  });

  forgotLink.addEventListener("click", async (e) => {
    e.preventDefault();
    hide(loginMsg);
    const addr = email.value.trim();
    if (!addr) {
      show(loginMsg, false);
      loginMsg.textContent = "Enter your email address first.";
      email.focus();
      return;
    }
    try {
      const { status } = await postJson(
        SUPABASE_URL + "/auth/v1/recover",
        { email: addr }
      );
      if (status < 200 || status >= 300) throw new Error("Recovery unavailable");
      show(loginMsg, true);
      loginMsg.textContent = "If an account exists for " + addr + ", a password reset link is on its way. Follow it in the app.";
    } catch (_) {
      show(loginMsg, false);
      loginMsg.textContent = "Something went wrong. Please try again.";
    }
  });

  confirm.addEventListener("input", () => {
    deleteBtn.disabled = accountDeleted || deleteInProgress || !accessToken || confirm.value.trim() !== "DELETE";
  });

  deleteBtn.addEventListener("click", async () => {
    if (accountDeleted || deleteInProgress || confirm.value.trim() !== "DELETE" || !accessToken) return;
    deleteInProgress = true;
    hide(deleteMsg);
    setBusy(deleteBtn, true, "Deleting…");

    try {
      const { status, data } = await postJson(
        SUPABASE_URL + "/functions/v1/delete-account",
        null,
        { Authorization: "Bearer " + accessToken }
      );
      if (status === 200 && data?.ok === true) {
        accountDeleted = true;
        accessToken = null;
        deleteBtn.disabled = true;
        confirm.disabled = true;
        show(deleteMsg, true);
        deleteMsg.textContent = "Your Pace account has been deleted. The privacy policy explains any limited records retained separately.";
        deleteMsg.focus();
        return;
      }
      if (status === 401) {
        accessToken = null;
        confirm.value = "";
        signedInAs.textContent = "";
        deletePanel.classList.add("hidden");
        loginForm.classList.remove("hidden");
        email.disabled = false;
        show(loginMsg, false);
        loginMsg.textContent = "Your sign-in expired. Please sign in again; deletion has not been confirmed.";
        password.focus();
        return;
      }
      show(deleteMsg, false);
      deleteMsg.textContent = "Deletion could not be confirmed. Please retry or contact support@pace-online.de.";
    } catch (err) {
      show(deleteMsg, false);
      deleteMsg.textContent = "Could not reach the deletion service. Check your connection and try again.";
    } finally {
      deleteInProgress = false;
      setBusy(deleteBtn, false, "Delete account");
      deleteBtn.disabled = accountDeleted || !accessToken || confirm.value.trim() !== "DELETE";
    }
  });
})();
