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
  .card .tabs2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .card [aria-pressed=true]{background:var(--night);color:#fff}
  .card .link{border:0;background:none;color:inherit;text-decoration:underline;cursor:pointer;font:inherit}
  .card form,.card .verify{display:grid;gap:10px}.card [hidden]{display:none}`;
  document.head.append(style);

  const gate = document.createElement("div");
  gate.className = "gate";
  gate.innerHTML = `<div class="card" role="dialog" aria-label="Sign in">
    <h2>Welcome to ListIt</h2>
    <div class="main">
      <div class="tabs2"><button type="button" class="btn" data-mode="in" aria-pressed="true">Sign in</button><button type="button" class="btn" data-mode="up" aria-pressed="false">Create account</button></div>
      <form>
        <input name="name" placeholder="Your name (नाम)" autocomplete="name" hidden>
        <input name="email" type="email" placeholder="Email (ईमेल)" autocomplete="email" required>
        <input name="password" type="password" placeholder="Password, 6+ characters (पासवर्ड)" minlength="6" autocomplete="current-password" required>
        <button class="btn primary" id="go">Sign in</button>
      </form>
      <button type="button" class="link" id="forgot">Forgot password?</button>
      <p>or</p>
      <button type="button" class="btn" id="google">Continue with Google</button>
    </div>
    <div class="verify" hidden>
      <p>We sent a verification link to your email. Open it, then come back. Check spam too.</p>
      <button type="button" class="btn primary" id="verified">I have verified</button>
      <button type="button" class="link" id="resend">Send again</button>
      <button type="button" class="link" id="other">Use another account</button>
    </div>
    <p role="alert" id="msg"></p>
    <a href="/" style="color:inherit">Back to home</a>
  </div>`;
  const $ = (q) => gate.querySelector(q);
  const say = (text) => ($("#msg").textContent = text);
  const reasons = {
    "auth/invalid-credential": "Wrong email or password.",
    "auth/email-already-in-use": "This email already has an account. Please sign in.",
    "auth/weak-password": "Use at least 6 characters.",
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
    let mode = "in";
    let entered = false;
    let creating = false;

    const unverified = (user) => !user.emailVerified && user.providerData.every((p) => p.providerId === "password");
    function show(user) {
      if (entered) return location.reload();
      const waiting = Boolean(user && unverified(user));
      $(".main").hidden = waiting;
      $(".verify").hidden = !waiting;
      if (!user || waiting) return;
      entered = true;
      auth = service;
      gate.remove();
      const out = document.createElement("button");
      out.type = "button"; out.className = "lang"; out.textContent = "Sign out";
      out.addEventListener("click", () => service.signOut());
      document.querySelector("header.top").append(out);
      ready();
    }

    gate.querySelectorAll("[data-mode]").forEach((tab) => tab.addEventListener("click", () => {
      mode = tab.dataset.mode;
      gate.querySelectorAll("[data-mode]").forEach((t) => t.setAttribute("aria-pressed", String(t === tab)));
      form.elements.name.hidden = mode === "in";
      form.elements.name.required = mode === "up";
      $("#go").textContent = mode === "in" ? "Sign in" : "Create account";
      $("#forgot").hidden = mode === "up";
      say("");
    }));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      say("");
      const { name, email, password } = form.elements;
      run(async () => {
        if (mode === "in") return service.signInWithEmailAndPassword(email.value, password.value);
        creating = true;
        try {
          const { user } = await service.createUserWithEmailAndPassword(email.value, password.value);
          await user.updateProfile({ displayName: name.value.trim() });
          await user.sendEmailVerification();
          show(user);
        } finally { creating = false; }
      });
    });
    $("#google").addEventListener("click", () => run(() => service.signInWithPopup(new firebase.auth.GoogleAuthProvider())));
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
