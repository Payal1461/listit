// Google sign-in. Every API call waits for it and carries the user's token.
(() => {
  const plainFetch = window.fetch.bind(window);
  let ready;
  const signedIn = new Promise((resolve) => (ready = resolve));
  let auth = null;

  window.fetch = async (input, init = {}) => {
    if (typeof input !== "string" || !input.startsWith("/")) return plainFetch(input, init);
    await signedIn;
    if (!auth) return plainFetch(input, init);
    const headers = new Headers(init.headers);
    headers.set("Authorization", "Bearer " + (await auth.currentUser.getIdToken()));
    return plainFetch(input, { ...init, headers });
  };

  const load = (src) => new Promise((ok, fail) => {
    const tag = document.createElement("script");
    tag.src = src; tag.onload = ok; tag.onerror = fail;
    document.head.append(tag);
  });

  const style = document.createElement("style");
  style.textContent = `
  .gate{position:fixed;inset:0;z-index:50;display:grid;place-items:center;overflow:auto;padding:16px;background:#14201fcc}
  .card{width:min(400px,100%);display:grid;gap:12px;padding:28px;background:#fff;color:#141414;border-radius:20px;box-shadow:0 30px 60px #0006;text-align:center}
  .card h2,.card p{margin:0}.card .btn{min-height:52px;font-size:1.05rem}
  .card{margin:auto}.card input,.card select{min-height:48px}
  .card .link{border:0;background:none;color:inherit;text-decoration:underline;cursor:pointer;font:inherit}
  .card form,.card .verify{display:grid;gap:10px}.card [hidden]{display:none}`;
  document.head.append(style);

  const gate = document.createElement("div");
  gate.className = "gate";
  gate.innerHTML = `<div class="card" role="dialog" aria-label="Sign in">
    <h2 id="title">Create your account</h2>
    <p role="alert" id="msg" style="font-weight:700;color:#8c2f45">Loading sign-in…</p>
    <div class="main">
      <form>
        <input name="name" placeholder="Your name (नाम)" autocomplete="name" required>
        <input name="email" type="email" placeholder="Email (ईमेल)" autocomplete="email" required>
        <input name="password" type="password" placeholder="Password, 6+ characters (पासवर्ड)" minlength="6" autocomplete="new-password" required>
        <input name="business_name" placeholder="Business name (दुकान का नाम)" maxlength="100">
        <select name="business_type" aria-label="Type of work"><option value="baker">Home baker (बेकर)</option><option value="tailor">Tailor (दर्ज़ी)</option><option value="tiffin">Tiffin service (टिफ़िन)</option><option value="other">Other (अन्य)</option></select>
        <input name="state" placeholder="State (राज्य)" minlength="2" maxlength="60" required>
        <input name="phone" type="tel" placeholder="Mobile, optional (मोबाइल)" pattern="[6-9][0-9]{9}" maxlength="10">
        <button class="btn primary" id="go">Create account</button>
      </form>
      <button type="button" class="link" id="forgot" hidden>Forgot password?</button>
      <p>or</p>
      <button type="button" class="btn" id="google">Continue with Google</button>
      <p><span id="ask">Already have an account?</span> <button type="button" class="link" id="switch-mode">Log in</button></p>
    </div>
    <div class="verify" hidden>
      <p>We sent a verification link to your email. Open it, then come back. Check spam too.</p>
      <button type="button" class="btn primary" id="verified">I have verified</button>
      <button type="button" class="link" id="resend">Send again</button>
      <button type="button" class="link" id="other">Use another account</button>
    </div>
    <a href="/" style="color:inherit">Back to home</a>
  </div>`;
  const $ = (q) => gate.querySelector(q);
  const say = (text) => ($("#msg").textContent = text);
  const reasons = {
    "auth/invalid-credential": "Wrong email or password.",
    "auth/email-already-in-use": "This email already has an account. Please sign in.",
    "auth/weak-password": "Use at least 6 characters.",
    "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
    "auth/popup-closed-by-user": "Google sign-in was closed.",
    "auth/too-many-requests": "Too many tries. Please wait a little.",
  };
  const run = (job) => job().catch((e) => say(reasons[e.code] || "Something went wrong: " + e.code));

  async function start() {
    const conf = await (await plainFetch("/auth/config")).json();
    if (!conf.enabled) return ready();
    document.body.append(gate);
    const base = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";
    await load(base + "app-compat.js");
    await load(base + "auth-compat.js");
    firebase.initializeApp(conf);
    const service = firebase.auth();
    const form = $("form");
    say("");
    let mode = "up";
    let entered = false;
    let creating = false;
    const signupOnly = ["name", "business_name", "business_type", "state", "phone"];

    const unverified = (user) => !user.emailVerified && user.providerData.every((p) => p.providerId === "password");
    async function show(user) {
      if (entered) return location.reload();
      const waiting = Boolean(user && unverified(user));
      $(".main").hidden = waiting;
      $(".verify").hidden = !waiting;
      $("#title").textContent = waiting ? "Check your email" : mode === "up" ? "Create your account" : "Log in";
      if (!user || waiting) return;
      entered = true;
      auth = service;
      await saveSignupDetails(user);
      gate.remove();
      const out = document.createElement("button");
      out.type = "button"; out.className = "lang"; out.textContent = "Sign out";
      out.addEventListener("click", () => service.signOut());
      document.querySelector("header.top").append(out);
      ready();
    }

    // Details typed at sign-up are saved as the profile once the email is verified.
    async function saveSignupDetails(user) {
      const key = "signup:" + user.email.toLowerCase();
      try {
        const details = localStorage.getItem(key);
        if (!details) return;
        const response = await plainFetch("/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + (await user.getIdToken()) },
          body: details,
        });
        if (response.ok) localStorage.removeItem(key);
      } catch (e) { /* the profile can be completed later */ }
    }

    $("#switch-mode").addEventListener("click", () => {
      mode = mode === "up" ? "in" : "up";
      const login = mode === "in";
      for (const field of signupOnly) {
        form.elements[field].hidden = login;
        form.elements[field].disabled = login;
      }
      form.elements.password.autocomplete = login ? "current-password" : "new-password";
      $("#title").textContent = login ? "Log in" : "Create your account";
      $("#go").textContent = login ? "Log in" : "Create account";
      $("#forgot").hidden = !login;
      $("#ask").textContent = login ? "New to ListIt?" : "Already have an account?";
      $("#switch-mode").textContent = login ? "Create account" : "Log in";
      say("");
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      say("");
      const { name, email, password } = form.elements;
      const details = Object.fromEntries(signupOnly.map((field) => [field, form.elements[field].value.trim()]));
      run(async () => {
        if (mode === "in") return service.signInWithEmailAndPassword(email.value, password.value);
        creating = true;
        try {
          const { user } = await service.createUserWithEmailAndPassword(email.value, password.value);
          try { localStorage.setItem("signup:" + user.email.toLowerCase(), JSON.stringify(details)); } catch (e) {}
          await user.updateProfile({ displayName: name.value.trim() });
          await user.sendEmailVerification();
          await show(user);
        } finally { creating = false; }
      });
    });
    $("#google").addEventListener("click", () => { say("Opening Google… If no window appears, allow pop-ups."); run(() => service.signInWithPopup(new firebase.auth.GoogleAuthProvider())); });
    $("#forgot").addEventListener("click", () => run(async () => {
      const email = form.elements.email.value;
      if (!email) return say("Type your email first.");
      await service.sendPasswordResetEmail(email);
      say("If that email has an account, a reset link is on its way.");
    }));
    $("#verified").addEventListener("click", () => run(async () => {
      await service.currentUser.reload();
      if (!service.currentUser.emailVerified) return say("Not verified yet. Open the link in the email.");
      await service.currentUser.getIdToken(true);
      show(service.currentUser);
    }));
    $("#resend").addEventListener("click", () => run(async () => {
      await service.currentUser.sendEmailVerification();
      say("Sent again.");
    }));
    $("#other").addEventListener("click", () => service.signOut().then(() => location.reload()));
    service.onAuthStateChanged((user) => { if (!creating) show(user); });
  }

  start().catch(() => {
    document.body.append(gate);
    say("Could not start sign-in. Check your connection and refresh.");
  });
})();
