/* Parcha screen. Plain JavaScript, no build step.
   Voice uses the browser's own speech tools (Chrome or Safari). */
(() => {
  "use strict";

  // ---------------------------------------------------------------- text
  const T = {
    hi: {
      tagline: "आप बोलिए, लिस्ट तैयार",
      micLabel: "बोलकर ऑर्डर लिखिए",
      tapToSpeak: "दबाइए और बोलिए",
      listening: "सुन रहे हैं… बोलिए",
      thinking: "समझ रहे हैं…",
      orWrite: "या यहाँ लिखिए",
      placeholderOrder: "जैसे: सुनीता को दो ब्लाउज़ शुक्रवार तक, 300 बाकी",
      send: "भेजिए",
      no: "नं.",
      draftTitle: "क्या यह ऑर्डर सही है?",
      customer: "ग्राहक", items: "सामान", total: "कुल", paid: "मिले", balance: "बाकी", due: "तारीख",
      notSaid: "बताया नहीं",
      confirm: "हाँ, सेव करें", edit: "बदलें", cancel: "रद्द करें", saveEdit: "बदलाव सेव करें", back: "वापस",
      answerPh: "यहाँ जवाब लिखिए", answerSend: "जवाब भेजिए", answerMic: "बोलकर जवाब दीजिए",
      askTitle: "कुछ पूछना है?", askPh: "जैसे: किसका पैसा बाकी है?", ask: "पूछिए",
      toDeliver: "ग्राहक को देना है", moneyDue: "पैसे लेने हैं", pleaseConfirm: "पक्का करना है",
      emptyDeliver: "अभी कोई ऑर्डर देना नहीं है। ऊपर बोलकर नया ऑर्डर लिखिए।",
      emptyMoney: "किसी का पैसा बाकी नहीं है।",
      emptyConfirm: "कोई ऑर्डर पक्का करना बाकी नहीं है।",
      delivered: "दे दिया", gotPaid: "पैसे मिले", reminder: "रिमाइंडर", open: "खोलिए",
      howMuch: "कितने मिले?", save: "सेव",
      saved: "सेव हो गया", savedSpeak: "ऑर्डर सेव हो गया",
      paidSaved: "पैसे दर्ज हो गए", deliveredSaved: "दे दिया, दर्ज हो गया", cancelled: "रद्द हो गया",
      itemName: "सामान का नाम", qty: "गिनती", addItem: "+ सामान जोड़ें", remove: "हटाइए",
      reminderTitle: "रिमाइंडर संदेश", rLang: "भाषा", rTone: "अंदाज़", polite: "नरम", firm: "सख़्त",
      langHindi: "हिंदी",
      copy: "कॉपी करें", copied: "कॉपी हो गया", share: "भेजिए…", close: "बंद करें",
      aiWrote: "AI ने लिखा", templateMsg: "तैयार संदेश",
      notSent: "ऐप यह संदेश खुद नहीं भेजता। आप कॉपी करके भेजिए।",
      micUnsupported: "इस ब्राउज़र में बोलना नहीं चलेगा। कृपया लिखिए (Chrome में आज़माइए)।",
      noSpeech: "कुछ सुनाई नहीं दिया। माइक दबाकर फिर बोलिए।",
      micBlocked: "माइक की इजाज़त दीजिए।",
      yesNoRetry: "कृपया हाँ या नहीं कहिए।",
      okEdit: "ठीक है। बदलने के लिए बदलें दबाइए।",
      offline: "सर्वर से जुड़ नहीं पाए।",
      badInput: "जानकारी सही नहीं है।",
      generic: "कुछ गड़बड़ हो गई। फिर कोशिश कीजिए।",
      oneAnswer: "जवाब लिखिए।",
    },
    en: {
      tagline: "Speak, and the list is ready",
      micLabel: "Speak to write an order",
      tapToSpeak: "Tap and speak",
      listening: "Listening… speak now",
      thinking: "Understanding…",
      orWrite: "Or type here",
      placeholderOrder: "e.g. Sunita, two blouses by Friday, 300 pending",
      send: "Send",
      no: "No.",
      draftTitle: "Is this order correct?",
      customer: "Customer", items: "Items", total: "Total", paid: "Paid", balance: "Balance", due: "Due",
      notSaid: "Not said",
      confirm: "Yes, save it", edit: "Change", cancel: "Discard", saveEdit: "Save changes", back: "Back",
      answerPh: "Type your answer", answerSend: "Send answer", answerMic: "Speak your answer",
      askTitle: "Want to ask something?", askPh: "e.g. Who still has to pay me?", ask: "Ask",
      toDeliver: "Give to customer", moneyDue: "Get money", pleaseConfirm: "Please confirm",
      emptyDeliver: "Nothing to deliver yet. Speak above to add an order.",
      emptyMoney: "Nobody owes you anything.",
      emptyConfirm: "No orders waiting for confirmation.",
      delivered: "Delivered", gotPaid: "Got paid", reminder: "Reminder", open: "Open",
      howMuch: "How much?", save: "Save",
      saved: "Saved", savedSpeak: "The order is saved",
      paidSaved: "Payment recorded", deliveredSaved: "Marked as delivered", cancelled: "Discarded",
      itemName: "Item name", qty: "Qty", addItem: "+ Add item", remove: "Remove",
      reminderTitle: "Reminder message", rLang: "Language", rTone: "Tone", polite: "Polite", firm: "Firm",
      langHindi: "Hindi",
      copy: "Copy", copied: "Copied", share: "Share…", close: "Close",
      aiWrote: "Written by AI", templateMsg: "Ready-made message",
      notSent: "The app does not send this message. Copy it and send it yourself.",
      micUnsupported: "Speaking does not work in this browser. Please type (try Chrome).",
      noSpeech: "Could not hear anything. Tap the mic and speak again.",
      micBlocked: "Please allow the microphone.",
      yesNoRetry: "Please say yes or no.",
      okEdit: "Okay. Tap Change to fix it.",
      offline: "Could not reach the server.",
      badInput: "Some details are not valid.",
      generic: "Something went wrong. Please try again.",
      oneAnswer: "Please type an answer.",
    },
  };
  const SPEECH_LANG = { hi: "hi-IN", en: "en-IN" };
  const MONTHS = {
    hi: ["", "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
    en: ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  };
  const FIELD_LABEL_KEY = { customer_name: "customer", items: "items", total_amount: "total", amount_paid: "paid", due_date: "due" };

  // --------------------------------------------------------------- state
  const state = {
    ui: "hi",
    draft: null,
    editing: false,
    editItems: [],
    session: 0, // bumped to cancel a running voice conversation
    recog: null,
    listening: false,
    reminderTarget: null,
    reminderRequest: 0,
  };

  // ------------------------------------------------------------- helpers
  const $ = (sel, root = document) => root.querySelector(sel);
  const t = (key) => (T[state.ui][key] !== undefined ? T[state.ui][key] : key);

  // Build DOM safely: all text goes through textContent, never innerHTML.
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, "");
      else n.setAttribute(k, v);
    }
    for (const kid of kids.flat()) {
      if (kid === null || kid === undefined || kid === false) continue;
      n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return n;
  }

  const money = (n) => "₹" + Number(n).toLocaleString("en-IN");
  function fmtDate(iso) {
    if (!iso) return "";
    const [, m, d] = iso.split("-").map(Number);
    return `${d} ${MONTHS[state.ui][m]}`;
  }
  const itemsText = (items) => items.map((i) => `${i.name} ×${i.quantity}`).join(", ");
  const todayISO = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  };

  let toastTimer = null;
  function toast(message, isError) {
    const box = $("#toast");
    box.textContent = message;
    box.className = "toast" + (isError ? " error" : "");
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (box.hidden = true), 3800);
  }
  const setStatus = (text) => ($("#status").textContent = text || "");

  async function api(path, opts = {}) {
    const init = { method: opts.method || "GET", headers: {} };
    if (opts.body !== undefined) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.body);
    }
    let res;
    try {
      res = await fetch(path, init);
    } catch (e) {
      throw new Error(t("offline"));
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* no body */ }
    if (!res.ok) {
      const detail = data && data.detail;
      const err = new Error(typeof detail === "string" ? detail : t("badInput"));
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function showError(e) {
    toast(e && e.message ? e.message : t("generic"), true);
  }

  // --------------------------------------------------------------- voice
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  function setMic(stateName) {
    const mic = $("#mic");
    mic.dataset.state = stateName;
    mic.setAttribute("aria-busy", stateName === "busy" ? "true" : "false");
    $("#ask-mic").dataset.listening = stateName === "listening" ? "true" : "false";
    if (stateName === "idle") setStatus(t("tapToSpeak"));
    if (stateName === "listening") setStatus(t("listening"));
    if (stateName === "busy") setStatus(t("thinking"));
  }

  function stopAll() {
    state.session += 1;
    if (state.recog) { try { state.recog.abort(); } catch (e) { /* ignore */ } }
    state.recog = null;
    state.listening = false;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  function speak(text) {
    return new Promise((resolve) => {
      if (!text || !("speechSynthesis" in window)) return resolve();
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const lang = SPEECH_LANG[state.ui];
      u.lang = lang;
      const voice = synth.getVoices().find((v) => v.lang.replace("_", "-").toLowerCase().startsWith(lang.slice(0, 2)));
      if (voice) u.voice = voice;
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      u.onend = finish;
      u.onerror = finish;
      setTimeout(finish, 3000 + text.length * 120); // some browsers never fire onend
      synth.speak(u);
    });
  }

  // Resolves with the spoken text, or rejects with an Error whose message is a code.
  function listenOnce() {
    return new Promise((resolve, reject) => {
      if (!Recognition) return reject(new Error("unsupported"));
      const r = new Recognition();
      r.lang = SPEECH_LANG[state.ui];
      r.interimResults = false;
      r.maxAlternatives = 1;
      let heard = false;
      r.onresult = (e) => { heard = true; resolve(e.results[0][0].transcript); };
      r.onerror = (e) => reject(new Error(e.error || "error"));
      r.onend = () => {
        state.listening = false;
        if (state.recog === r) state.recog = null;
        if (!heard) reject(new Error("no-speech"));
      };
      state.recog = r;
      state.listening = true;
      setMic("listening");
      try { r.start(); } catch (e) { reject(new Error("error")); }
    });
  }

  // Like listenOnce but never throws: returns text or null, and says why in the status line.
  async function tryListen(token) {
    try {
      const text = await listenOnce();
      if (token !== state.session) return null;
      return text;
    } catch (e) {
      if (token !== state.session) return null;
      reportListenError(e);
      return null;
    } finally {
      if (token === state.session) setMic("idle");
    }
  }

  function reportListenError(e) {
    const code = e && e.message;
    if (code === "unsupported") { setStatus(t("micUnsupported")); $("#order-text").focus(); }
    else if (code === "not-allowed" || code === "service-not-allowed") setStatus(t("micBlocked"));
    else if (code === "aborted") { /* stopped on purpose */ }
    else setStatus(t("noSpeech"));
  }

  // Whole words only, so "dhanyavaad" is not read as "han" (yes).
  function classifyYesNo(text) {
    const words = (text || "").toLowerCase().split(/[\s,.!?।]+/);
    const no = ["नहीं", "नही", "nahi", "nahin", "galat", "गलत", "no", "not", "mat", "मत", "cancel", "रद्द"];
    const yes = ["हाँ", "हां", "हा", "haan", "han", "ha", "sahi", "सही", "theek", "ठीक", "yes", "ok", "okay", "correct", "confirm", "save", "सेव"];
    if (words.some((w) => no.includes(w))) return "no";
    if (words.some((w) => yes.includes(w))) return "yes";
    return null;
  }

  // -------------------------------------------------- conversation (voice)
  const questionText = (d) => (state.ui === "hi" ? d.next_question.text_hi : d.next_question.text_en);
  const readBackText = (d) => (state.ui === "hi" ? d.read_back_hi : d.read_back_en);

  async function converse(token, depth, retriedYesNo) {
    const d = state.draft;
    if (!d || token !== state.session || depth > 6) return;

    if (!d.ready_to_confirm && d.next_question) {
      await speak(questionText(d));
      if (token !== state.session) return;
      const answer = await tryListen(token);
      if (answer === null || token !== state.session) return;
      await submitAnswer(answer, token, depth);
      return;
    }

    if (d.ready_to_confirm && readBackText(d)) {
      await speak(readBackText(d));
      if (token !== state.session) return;
      const reply = await tryListen(token);
      if (reply === null || token !== state.session) return;
      const verdict = classifyYesNo(reply);
      if (verdict === "yes") await confirmDraft();
      else if (verdict === "no") { state.editing = true; renderDraft(); await speak(t("okEdit")); }
      else if (!retriedYesNo) { await speak(t("yesNoRetry")); await converse(token, depth, true); }
    }
  }

  async function submitOrderText(text, token) {
    text = (text || "").trim();
    if (!text) return;
    setMic("busy");
    try {
      state.editing = false;
      state.draft = await api("/orders/parse", { method: "POST", body: { text } });
      renderDraft();
      $("#draft").scrollIntoView({ behavior: "smooth", block: "nearest" });
      refreshDashboard();
      setMic("idle");
      await converse(token, 0, false);
    } catch (e) {
      setMic("idle");
      showError(e);
    }
  }

  async function submitAnswer(text, token, depth) {
    if (!state.draft) return;
    setMic("busy");
    try {
      state.draft = await api(`/drafts/${state.draft.draft_id}/answer`, { method: "POST", body: { text } });
      renderDraft();
      refreshDashboard();
      setMic("idle");
      await converse(token === undefined ? state.session : token, (depth || 0) + 1, false);
    } catch (e) {
      setMic("idle");
      showError(e);
    }
  }

  async function confirmDraft() {
    if (!state.draft) return;
    const box = $("#draft");
    try {
      await api(`/drafts/${state.draft.draft_id}/confirm`, { method: "POST" });
    } catch (e) { showError(e); return; }
    stopAll();
    state.draft = null;
    state.editing = false;
    box.replaceChildren(el("div", { class: "stamp-wrap" }, el("div", { class: "stamp", text: t("saved") + " ✓" })));
    box.hidden = false;
    speak(t("savedSpeak"));
    refreshDashboard();
    setMic("idle");
    setTimeout(() => { if (!state.draft) { box.hidden = true; box.replaceChildren(); } }, 2200);
  }

  async function cancelDraft() {
    if (!state.draft) return;
    stopAll();
    try { await api(`/drafts/${state.draft.draft_id}/cancel`, { method: "POST" }); } catch (e) { showError(e); return; }
    state.draft = null;
    state.editing = false;
    renderDraft();
    refreshDashboard();
    setMic("idle");
    toast(t("cancelled"));
  }

  async function saveEdit(form) {
    const f = new FormData(form);
    const items = state.editItems
      .map((it) => ({ name: it.name.trim(), quantity: parseInt(it.quantity, 10) || 1, unit_price: it.unit_price ?? null }))
      .filter((it) => it.name);
    const body = { customer_name: (f.get("customer_name") || "").trim() || null, items };
    if (!body.customer_name) delete body.customer_name;
    if (!items.length) delete body.items;
    if (f.get("total_amount") !== "") body.total_amount = parseInt(f.get("total_amount"), 10);
    if (f.get("amount_paid") !== "") body.amount_paid = parseInt(f.get("amount_paid"), 10);
    if (f.get("due_date")) body.due_date = f.get("due_date");
    try {
      state.draft = await api(`/drafts/${state.draft.draft_id}`, { method: "PATCH", body });
      state.editing = false;
      renderDraft();
      refreshDashboard();
    } catch (e) { showError(e); }
  }

  // ---------------------------------------------------------- draft slip
  function summaryList(d) {
    const missing = new Set(d.missing_fields);
    const row = (field, value, isMissing) =>
      el("div", { class: "row" },
        el("dt", { text: t(FIELD_LABEL_KEY[field]) }),
        el("dd", { class: isMissing ? "missing" : "", text: isMissing ? t("notSaid") : value }));
    const balance = d.total_amount !== null ? d.total_amount - d.amount_paid : null;
    return el("dl", { class: "summary" },
      row("customer_name", d.customer_name, !d.customer_name),
      row("items", itemsText(d.items), !d.items.length),
      row("total_amount", d.total_amount !== null ? money(d.total_amount) : "", d.total_amount === null),
      el("div", { class: "row" }, el("dt", { text: t("paid") }), el("dd", { text: money(d.amount_paid) })),
      balance !== null ? el("div", { class: "row" }, el("dt", { text: t("balance") }), el("dd", { text: money(balance) })) : null,
      d.due_date ? el("div", { class: "row" }, el("dt", { text: t("due") }), el("dd", { text: fmtDate(d.due_date) })) : null,
    );
  }

  function questionBlock(d) {
    const input = el("input", { type: "text", id: "answer-text", "aria-label": questionText(d), placeholder: t("answerPh"), autocomplete: "off" });
    const send = () => {
      const v = input.value.trim();
      if (!v) { toast(t("oneAnswer"), true); return; }
      stopAll();
      submitAnswer(v, state.session, 0);
    };
    const mic = el("button", { class: "btn icon", type: "button", "aria-label": t("answerMic"), onclick: async () => {
      stopAll();
      const token = state.session;
      const text = await tryListen(token);
      if (text !== null && token === state.session) { input.value = text; send(); }
    } }, micIcon());
    return el("div", {},
      el("p", { class: "question", text: questionText(d) }),
      el("form", { class: "answer-row", onsubmit: (e) => { e.preventDefault(); send(); } },
        input, mic, el("button", { class: "btn primary", type: "submit", text: t("answerSend") })));
  }

  function micIcon() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("width", "26"); svg.setAttribute("height", "26");
    svg.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(ns, "path");
    p.setAttribute("fill", "currentColor");
    p.setAttribute("d", "M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm-6-4a1 1 0 1 0-2 0 8 8 0 0 0 7 7.93V21H8a1 1 0 1 0 0 2h8a1 1 0 1 0 0-2h-3v-2.07A8 8 0 0 0 20 11a1 1 0 1 0-2 0 6 6 0 0 1-12 0Z");
    svg.append(p);
    return svg;
  }

  function editForm(d) {
    if (!state.editItems.length) {
      state.editItems = d.items.map((i) => ({ name: i.name, quantity: i.quantity, unit_price: i.unit_price }));
    }
    const rows = el("div", { class: "edit-grid" });
    const drawRows = () => {
      rows.replaceChildren(
        ...state.editItems.map((it, idx) =>
          el("div", { class: "item-row" },
            el("input", { type: "text", value: it.name, "aria-label": t("itemName"), placeholder: t("itemName"), oninput: (e) => (it.name = e.target.value) }),
            el("input", { type: "number", min: "1", value: String(it.quantity), "aria-label": t("qty"), oninput: (e) => (it.quantity = e.target.value) }),
            el("button", { class: "btn icon danger small", type: "button", "aria-label": t("remove"), text: "✕", onclick: () => { state.editItems.splice(idx, 1); drawRows(); } }))),
        el("button", { class: "btn small", type: "button", text: t("addItem"), onclick: () => { state.editItems.push({ name: "", quantity: 1, unit_price: null }); drawRows(); } }));
    };
    drawRows();
    const field = (label, input) => el("label", {}, label, input);
    const form = el("form", { onsubmit: (e) => { e.preventDefault(); saveEdit(e.target); } },
      el("div", { class: "edit-grid" },
        field(t("customer"), el("input", { type: "text", name: "customer_name", value: d.customer_name || "" })),
        el("div", {}, el("div", { text: t("items") }), rows),
        field(t("total"), el("input", { type: "number", name: "total_amount", min: "0", inputmode: "numeric", value: d.total_amount !== null ? String(d.total_amount) : "" })),
        field(t("paid"), el("input", { type: "number", name: "amount_paid", min: "0", inputmode: "numeric", value: String(d.amount_paid) })),
        field(t("due"), el("input", { type: "date", name: "due_date", min: todayISO(), value: d.due_date || "" }))),
      el("div", { class: "actions" },
        el("button", { class: "btn primary", type: "submit", text: t("saveEdit") }),
        el("button", { class: "btn ghost", type: "button", text: t("back"), onclick: () => { state.editing = false; state.editItems = []; renderDraft(); } })));
    return form;
  }

  function renderDraft() {
    const box = $("#draft");
    const d = state.draft;
    if (!d) { box.hidden = true; box.replaceChildren(); state.editItems = []; return; }
    box.hidden = false;
    const kids = [el("span", { class: "slip-no", text: `${t("no")} ${d.draft_id}` }), el("h2", { text: t("draftTitle") })];
    if (state.editing) {
      kids.push(editForm(d));
    } else {
      state.editItems = [];
      kids.push(summaryList(d));
      if (!d.ready_to_confirm && d.next_question) kids.push(questionBlock(d));
      else if (readBackText(d)) kids.push(el("p", { class: "readback", text: readBackText(d) }));
      kids.push(el("div", { class: "actions" },
        el("button", { class: "btn primary", type: "button", disabled: !d.ready_to_confirm, text: t("confirm"), onclick: () => confirmDraft() }),
        el("button", { class: "btn", type: "button", text: t("edit"), onclick: () => { stopAll(); setMic("idle"); state.editing = true; renderDraft(); } }),
        el("button", { class: "btn danger", type: "button", text: t("cancel"), onclick: () => cancelDraft() })));
    }
    box.replaceChildren(...kids);
  }

  // ----------------------------------------------------------- dashboard
  function renderDashboard(data) {
    // Give to customer
    const dl = $("#list-deliver");
    $("#count-deliver").textContent = data.to_deliver.length;
    dl.replaceChildren(...(data.to_deliver.length ? data.to_deliver.map((o) =>
      el("li", { class: "slip" },
        el("div", { class: "head" },
          el("span", { class: "name", text: o.customer_name }),
          o.due_date ? el("span", { class: "chip", text: fmtDate(o.due_date) }) : null),
        el("p", { class: "items", text: itemsText(o.items) }),
        el("div", { class: "foot" },
          o.balance > 0 ? el("span", { class: "chip red", text: `${t("balance")} ${money(o.balance)}` }) : el("span"),
          el("button", { class: "btn small", type: "button", text: t("delivered") + " ✓", onclick: async () => {
            try { await api(`/orders/${o.id}/deliver`, { method: "POST" }); toast(t("deliveredSaved")); refreshDashboard(); } catch (e) { showError(e); }
          } })))) : [el("li", { class: "empty", text: t("emptyDeliver") })]));

    // Get money
    const ml = $("#list-money");
    $("#count-money").textContent = data.money_due.length;
    ml.replaceChildren(...(data.money_due.length ? data.money_due.map((c) => {
      const foot = el("div", { class: "foot" });
      const li = el("li", { class: "slip" },
        el("div", { class: "head" }, el("span", { class: "name", text: c.customer_name }), el("span", { class: "amount", text: money(c.total_balance) })),
        foot);
      const buttons = [
        el("button", { class: "btn small", type: "button", text: t("gotPaid"), onclick: () => showPayForm(li, c) }),
        el("button", { class: "btn small primary", type: "button", text: t("reminder"), onclick: () => openReminder(c.customer_name) }),
      ];
      foot.replaceChildren(...buttons);
      return li;
    }) : [el("li", { class: "empty", text: t("emptyMoney") })]));

    // Please confirm
    const cl = $("#list-confirm");
    $("#count-confirm").textContent = data.please_confirm.length;
    cl.replaceChildren(...(data.please_confirm.length ? data.please_confirm.map((s) =>
      el("li", { class: "slip" },
        el("div", { class: "head" },
          el("span", { class: "name", text: s.customer_name || `${t("no")} ${s.draft_id}` }),
          el("span", { class: "chip red", text: `${t("no")} ${s.draft_id}` })),
        el("p", { class: "items", text: s.original_text }),
        el("div", { class: "foot" },
          el("span", { class: "items", text: state.ui === "hi" ? (s.next_question_hi || "") : (s.next_question_en || "") }),
          el("button", { class: "btn small primary", type: "button", text: t("open"), onclick: () => openDraft(s.draft_id) })))) : [el("li", { class: "empty", text: t("emptyConfirm") })]));
  }

  function showPayForm(li, c) {
    if ($(".payform", li)) return;
    const input = el("input", { type: "number", min: "1", max: String(c.total_balance), inputmode: "numeric", "aria-label": t("howMuch"), placeholder: t("howMuch") });
    const form = el("form", { class: "payform", onsubmit: async (e) => {
      e.preventDefault();
      const amount = parseInt(input.value, 10);
      if (!amount || amount < 1) return;
      try {
        await api("/payments", { method: "POST", body: { customer_name: c.customer_name, amount } });
        toast(t("paidSaved"));
        refreshDashboard();
      } catch (err) { showError(err); }
    } }, input, el("button", { class: "btn small primary", type: "submit", text: t("save") }));
    li.append(form);
    input.focus();
  }

  async function openDraft(id) {
    try {
      stopAll();
      state.editing = false;
      state.draft = await api(`/drafts/${id}`);
      renderDraft();
      $("#draft").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) { showError(e); }
  }

  async function refreshDashboard() {
    try { renderDashboard(await api("/dashboard")); } catch (e) { /* keep the old view */ }
  }

  // ----------------------------------------------------------------- ask
  async function askQuestion(text) {
    text = (text || "").trim();
    if (!text) return;
    const box = $("#ask-answer");
    try {
      const r = await api("/ask", { method: "POST", body: { question: text } });
      box.textContent = state.ui === "hi" ? r.answer_hi : r.answer_en;
      box.hidden = false;
      await speak(box.textContent);
    } catch (e) { showError(e); }
  }

  // ------------------------------------------------------------ reminder
  async function loadReminder() {
    const dlg = $("#reminder");
    const body = { customer_name: state.reminderTarget, language: $("#r-lang").value, tone: $("#r-tone").value };
    $("#r-message").value = "…";
    const request = ++state.reminderRequest;
    try {
      const r = await api("/reminders/draft", { method: "POST", body });
      if (request !== state.reminderRequest) return dlg;
      $("#r-message").value = r.message;
      $("#r-source").textContent = r.source === "ai" ? t("aiWrote") : t("templateMsg");
    } catch (e) { $("#r-message").value = ""; showError(e); }
    return dlg;
  }

  async function openReminder(name) {
    state.reminderTarget = name;
    $("#reminder-title").textContent = `${t("reminderTitle")}: ${name}`;
    $("#r-lang").value = state.ui === "hi" ? "hindi" : "english";
    $("#r-tone").value = "polite";
    const dlg = $("#reminder");
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    loadReminder();
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const ta = $("#r-message"); ta.select(); document.execCommand("copy");
    }
    toast(t("copied"));
  }

  // ------------------------------------------------------------ language
  function applyLanguage(code) {
    state.ui = code;
    try { localStorage.setItem("lang", code); } catch (e) {}
    document.documentElement.lang = code;
    document.querySelectorAll("[data-i18n]").forEach((n) => (n.textContent = t(n.dataset.i18n)));
    document.querySelectorAll("[data-i18n-ph]").forEach((n) => n.setAttribute("placeholder", t(n.dataset.i18nPh)));
    document.querySelectorAll("[data-i18n-label]").forEach((n) => n.setAttribute("aria-label", t(n.dataset.i18nLabel)));
    document.querySelectorAll(".lang").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === code)));
    if (state.reminderTarget) $("#reminder-title").textContent = `${t("reminderTitle")}: ${state.reminderTarget}`;
    if (!state.listening) setMic($("#mic").dataset.state || "idle");
    renderDraft();
    refreshDashboard();
  }

  // ---------------------------------------------------------------- init
  function init() {
    document.querySelectorAll(".lang").forEach((b) => b.addEventListener("click", () => { stopAll(); applyLanguage(b.dataset.lang); }));

    $("#mic").addEventListener("click", async () => {
      if (state.listening) { stopAll(); setMic("idle"); return; }
      stopAll();
      const token = state.session;
      const text = await tryListen(token);
      if (text !== null && token === state.session) await submitOrderText(text, token);
    });

    $("#text-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = $("#order-text");
      const text = input.value;
      if (!text.trim()) return;
      input.value = "";
      stopAll();
      await submitOrderText(text, state.session);
    });

    $("#ask-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("#ask-text");
      const v = input.value;
      input.value = "";
      askQuestion(v);
    });
    $("#ask-mic").addEventListener("click", async () => {
      stopAll();
      const token = state.session;
      const text = await tryListen(token);
      if (text !== null && token === state.session) { $("#ask-text").value = ""; askQuestion(text); }
    });

    $("#r-lang").addEventListener("change", loadReminder);
    $("#r-tone").addEventListener("change", loadReminder);
    $("#r-copy").addEventListener("click", () => copyText($("#r-message").value));
    $("#r-share").addEventListener("click", async () => {
      const text = $("#r-message").value;
      if (navigator.share) { try { await navigator.share({ text }); } catch (e) { /* cancelled */ } }
      else copyText(text);
    });

    if ("speechSynthesis" in window) window.speechSynthesis.getVoices(); // warm up the voice list
    let saved = "en";
    try { saved = localStorage.getItem("lang") || "en"; } catch (e) {}
    applyLanguage(saved);
    setMic("idle");
    if (!Recognition) setStatus(t("micUnsupported"));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  // exposed for the automated browser-less smoke test
  window.__parcha = { state, renderDashboard, renderDraft, applyLanguage, classifyYesNo };
})();
