if (location.hostname === "127.0.0.1") location.replace(location.href.replace("127.0.0.1", "localhost"));
// Sign-in: a full page of its own, asking one thing at a time. Every API call waits for it.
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

  let lang = "en";
  try { lang = localStorage.getItem("lang") === "hi" ? "hi" : "en"; } catch (e) {}
  const t = (en, hi) => (lang === "hi" ? hi : en);

  const style = document.createElement("style");
  style.textContent = `
  .signin-page{position:fixed;inset:0;z-index:50;overflow:auto;background:#f3f1ea;color:#172321;font:20px Inter,system-ui,"Noto Sans Devanagari",sans-serif}
  .signin-page *{box-sizing:border-box}.signin-page [hidden]{display:none!important}
  .signin-page header{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 20px}
  .signin-page header a{font-size:28px;font-weight:800;color:#233d3b;text-decoration:none}
  .signin-page main{width:min(640px,100%);margin:0 auto;padding:24px 20px 60px;display:grid;gap:18px}
  .signin-page h1{margin:0;font-size:clamp(34px,7vw,52px);line-height:1.3;font-weight:800}
  .signin-page p{margin:0}.signin-page form,.signin-page section,.signin-page .step{display:grid;gap:18px}
  .signin-page input{width:100%;font:inherit;font-size:34px;padding:10px 2px;border:0;border-bottom:4px solid #233d3b;border-radius:0;background:transparent;color:inherit}
  .signin-page input:focus{outline:0;border-bottom-color:#b08d3c}
  .signin-page button{font:inherit;font-weight:700;min-height:64px;padding:0 26px;border:2px solid #233d3b;border-radius:16px;background:#fff;color:#233d3b;cursor:pointer}
  .signin-page button.main{background:#233d3b;color:#fff;font-size:24px}
  .signin-page button.link{border:0;background:none;text-decoration:underline;min-height:48px;padding:0;justify-self:start;font-weight:600}
  .signin-page .choices{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
  .signin-page .choices button{font-size:24px;min-height:84px}.signin-page .choices button[aria-pressed=true]{background:#d9bd73}
  .signin-page .count{color:#6d7772;font-size:18px}.signin-page #msg:not(:empty){background:#ffe39a;border-radius:12px;padding:12px 16px;font-weight:700}`;
  document.head.append(style);

  const gate = document.createElement("div");
  gate.className = "signin-page";
  // Cover the app at once, so nothing of it shows before we know who is here.
  document.documentElement.append(gate);
  gate.innerHTML = `<header><a href="/">ListIt</a><button type="button" id="lang"></button></header>
    <main>
      <p id="msg" role="alert"></p>
      <section id="ask-section" hidden>
        <p class="count" id="count"></p>
        <form novalidate>
          <div class="step" data-step="name"><h1></h1><input name="name" autocomplete="name" maxlength="100" required></div>
          <div class="step" data-step="business_name"><h1></h1><input name="business_name" maxlength="100"></div>
          <div class="step" data-step="business_type"><h1></h1><input name="business_type" type="hidden" value=""><div class="choices"></div></div>
          <div class="step" data-step="state"><h1></h1><input name="state" autocomplete="address-level1" minlength="2" maxlength="60" required></div>
          <div class="step" data-step="phone"><h1></h1><input name="phone" type="tel" autocomplete="tel-national" pattern="[6-9][0-9]{9}" maxlength="10"></div>
          <div class="step" data-step="email"><h1></h1><input name="email" type="email" autocomplete="email" required></div>
          <div class="step" data-step="password"><h1></h1><input name="password" type="password" minlength="6" required><button type="button" class="link" id="forgot"></button></div>
          <button class="main" id="next"></button>
          <button type="button" class="link" id="back"></button>
        </form>
        <button type="button" id="google"></button>
        <button type="button" class="link" id="switch-mode"></button>
      </section>
      <section id="already" hidden><h1></h1><p id="who"></p><button type="button" class="main" id="keep"></button><button type="button" id="fresh"></button></section>
      <section id="verify" hidden><h1></h1><p></p><button type="button" class="main" id="verified"></button><button type="button" id="resend"></button><button type="button" class="link" id="other"></button></section>
    </main>`;

  const $ = (q) => gate.querySelector(q);
  const say = (text) => ($("#msg").textContent = text);
  const form = $("form");
  const signupSteps = ["name", "business_name", "business_type", "state", "phone", "email", "password"];
  const profileFields = ["name", "business_name", "business_type", "state", "phone"];
  const wanted = new URLSearchParams(location.search).get("mode");
  let mode = wanted === "in" ? "in" : "up";
  let step = 0;
  const steps = () => (mode === "in" ? ["email", "password"] : signupSteps);

  const questions = () => ({
    name: t("What is your name?", "आपका नाम क्या है?"),
    business_name: t("Your shop or business name?", "आपकी दुकान या काम का नाम?"),
    business_type: t("What work do you do?", "आप क्या काम करती हैं?"),
    state: t("Which state do you live in?", "आप किस राज्य में रहती हैं?"),
    phone: t("Your mobile number?", "आपका मोबाइल नंबर?"),
    email: t("Your email?", "आपका ईमेल?"),
    password: mode === "in" ? t("Your password?", "आपका पासवर्ड?") : t("Make a password (6 or more letters)", "पासवर्ड बनाइए (कम से कम 6 अक्षर)"),
  });

  function paint() {
    const list = steps();
    const current = list[step];
    gate.querySelectorAll(".step").forEach((el) => (el.hidden = el.dataset.step !== current));
    gate.querySelectorAll(".step").forEach((el) => (el.querySelector("h1").textContent = questions()[el.dataset.step]));
    $("#count").textContent = `${step + 1} / ${list.length}`;
    const optional = (current === "business_name" || current === "phone") && !form.elements[current].value;
    $("#next").textContent = step < list.length - 1 ? (optional ? t("Skip", "छोड़ें") : t("Next", "आगे")) : mode === "in" ? t("Log in", "लॉग इन") : t("Create account", "खाता बनाएँ");
    $("#next").hidden = current === "business_type";
    $("#back").textContent = t("Back", "पीछे");
    $("#back").hidden = step === 0;
    $("#forgot").textContent = t("Forgot password?", "पासवर्ड भूल गईं?");
    $("#forgot").hidden = mode !== "in";
    $("#google").textContent = t("Continue with Google", "Google से आगे बढ़ें");
    $("#google").hidden = step !== 0;
    $("#switch-mode").textContent = mode === "in" ? t("New here? Create an account", "नई हैं? खाता बनाएँ") : t("Already have an account? Log in", "खाता है? लॉग इन करें");
    $("#lang").textContent = lang === "hi" ? "English" : "हिंदी";
    const choices = $(".choices");
    choices.replaceChildren(...[["tailor", t("Tailor", "दर्ज़ी")], ["baker", t("Home baker", "बेकर")], ["tiffin", t("Tiffin service", "टिफ़िन")], ["other", t("Other work", "अन्य काम")]].map(([value, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.setAttribute("aria-pressed", String(form.elements.business_type.value === value));
      button.addEventListener("click", () => { form.elements.business_type.value = value; go(step + 1); });
      return button;
    }));
    $("#already h1").textContent = t("You are already signed in", "आप पहले से लॉग इन हैं");
    $("#keep").textContent = t("Continue", "आगे बढ़ें");
    $("#fresh").textContent = t("Create a new account", "नया खाता बनाएँ");
    $("#verify h1").textContent = t("Check your email", "अपना ईमेल देखिए");
    $("#verify p").textContent = t("We sent a link. Open it, then come back. Check spam too.", "हमने एक लिंक भेजा है। उसे खोलिए, फिर वापस आइए। Spam भी देखिए।");
    $("#verified").textContent = t("I have verified", "मैंने कर दिया");
    $("#resend").textContent = t("Send again", "फिर भेजें");
    $("#other").textContent = t("Use another account", "दूसरा खाता");
  }

  function go(next) {
    step = Math.max(0, Math.min(next, steps().length - 1));
    say("");
    paint();
    form.elements[steps()[step]].focus?.();
  }

  const show_only = (id) => ["#ask-section", "#already", "#verify"].forEach((q) => ($(q).hidden = q !== id));

  const reasons = () => ({
    "auth/invalid-credential": t("Wrong email or password.", "ईमेल या पासवर्ड गलत है।"),
    "auth/email-already-in-use": t("This email already has an account. Please log in.", "इस ईमेल से खाता पहले से है। लॉग इन करें।"),
    "auth/invalid-email": t("That email does not look right.", "ईमेल सही नहीं लगता।"),
    "auth/weak-password": t("Use at least 6 characters.", "कम से कम 6 अक्षर रखें।"),
    "auth/popup-blocked": t("Your browser blocked the Google window. Allow pop-ups and try again.", "ब्राउज़र ने Google की विंडो रोक दी। Pop-up की अनुमति दें।"),
    "auth/popup-closed-by-user": t("Google sign-in was closed.", "Google की विंडो बंद हो गई।"),
    "auth/too-many-requests": t("Too many tries. Please wait a little.", "बहुत बार कोशिश हुई। थोड़ा रुकिए।"),
  });
  const run = (job) => job().catch((e) => say(reasons()[e.code] || "Something went wrong: " + e.code));

  async function start() {
    const conf = await (await plainFetch("/auth/config")).json();
    if (!conf.enabled) { gate.remove(); return ready(); }
    say(t("Loading…", "रुकिए…"));
    const base = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";
    await load(base + "app-compat.js");
    await load(base + "auth-compat.js");
    firebase.initializeApp(conf);
    const service = firebase.auth();
    say("");
    paint();
    let ask = wanted === "up";
    let entered = false;
    let creating = false;

    const unverified = (user) => !user.emailVerified && user.providerData.every((p) => p.providerId === "password");
    async function show(user) {
      if (entered) return location.reload();
      if (!user) { ask = false; return show_only("#ask-section"); }
      if (unverified(user)) return show_only("#verify");
      if (ask) {
        // Already signed in, but "Create account" was pressed: ask instead of skipping.
        ask = false;
        $("#who").textContent = user.email;
        return show_only("#already");
      }
      entered = true;
      auth = service;
      await saveSignupDetails(user);
      gate.remove();
      history.replaceState(null, "", "/app");
      const out = document.createElement("button");
      out.type = "button"; out.className = "signout"; out.textContent = t("Sign out", "लॉग आउट");
      out.addEventListener("click", () => service.signOut());
      document.querySelector("header.top")?.append(out);
      ready();
    }

    // Answers given at sign-up are saved as the profile once the email is verified.
    async function saveSignupDetails(user) {
      try {
        const key = "signup:" + user.email.toLowerCase();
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

    form.addEventListener("input", paint);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const field = form.elements[steps()[step]];
      if (field.type !== "password") field.value = field.value.trim();
      if (!field.checkValidity()) {
        return say(field.name === "phone" ? t("Enter a 10 digit mobile number, or leave it empty.", "10 अंकों का नंबर लिखें, या खाली छोड़ें।")
          : field.name === "email" ? t("Please write your email.", "अपना ईमेल लिखिए।")
          : field.name === "password" ? t("Use at least 6 characters.", "कम से कम 6 अक्षर रखें।")
          : t("Please write an answer.", "जवाब लिखिए।"));
      }
      if (step < steps().length - 1) return go(step + 1);
      say(t("Please wait…", "रुकिए…"));
      const { name, email, password } = form.elements;
      const details = Object.fromEntries(profileFields.map((f) => [f, form.elements[f].value]));
      run(async () => {
        if (mode === "in") return service.signInWithEmailAndPassword(email.value, password.value);
        if (creating) return;
        creating = true;
        try {
          const { user } = await service.createUserWithEmailAndPassword(email.value, password.value);
          try { localStorage.setItem("signup:" + user.email.toLowerCase(), JSON.stringify(details)); } catch (e) {}
          await user.updateProfile({ displayName: name.value });
          await user.sendEmailVerification();
          say("");
          await show(user);
        } finally { creating = false; }
      });
    });
    const setMode = (next) => { mode = next; go(0); };
    $("#back").addEventListener("click", () => go(step - 1));
    $("#switch-mode").addEventListener("click", () => setMode(mode === "up" ? "in" : "up"));
    $("#lang").addEventListener("click", () => {
      lang = lang === "hi" ? "en" : "hi";
      try { localStorage.setItem("lang", lang); } catch (e) {}
      window.dispatchEvent(new Event("langchange"));
      say(""); paint();
    });
    $("#google").addEventListener("click", () => { say(t("Opening Google…", "Google खुल रहा है…")); run(() => service.signInWithPopup(new firebase.auth.GoogleAuthProvider())); });
    $("#forgot").addEventListener("click", () => run(async () => {
      await service.sendPasswordResetEmail(form.elements.email.value);
      say(t("If that email has an account, a reset link is on its way.", "अगर इस ईमेल से खाता है, तो लिंक भेज दिया गया है।"));
    }));
    $("#keep").addEventListener("click", () => show(service.currentUser));
    $("#fresh").addEventListener("click", () => run(async () => { await service.signOut(); setMode("up"); }));
    $("#verified").addEventListener("click", () => run(async () => {
      await service.currentUser.reload();
      if (!service.currentUser.emailVerified) return say(t("Not verified yet. Open the link in the email.", "अभी verify नहीं हुआ। ईमेल का लिंक खोलिए।"));
      await service.currentUser.getIdToken(true);
      say("");
      show(service.currentUser);
    }));
    $("#resend").addEventListener("click", () => run(async () => {
      await service.currentUser.sendEmailVerification();
      say(t("Sent again.", "फिर भेज दिया।"));
    }));
    $("#other").addEventListener("click", () => service.signOut().then(() => location.reload()));
    service.onAuthStateChanged((user) => { if (!creating) show(user); });
  }

  start().catch(() => say(t("Could not start sign-in. Check your connection and refresh.", "साइन-इन शुरू नहीं हुआ। इंटरनेट जाँचकर दोबारा खोलिए।")));
})();
