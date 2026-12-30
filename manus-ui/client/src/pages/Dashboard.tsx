import { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, MessageCircle, MessageSquare, Check, Clock3, LayoutDashboard, Mic, Search, ShieldCheck, Store, UserRound, Volume2, WalletCards, X } from "lucide-react";
import { schemesFor } from "./schemes";

const api = async (url: string, body?: unknown, method = body ? "POST" : "GET") => {
  const r = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(typeof data?.detail === "string" ? data.detail : "Something went wrong. Please try again.");
  return data;
};
const money = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const items = (o: any) => (o.items || []).map((i: any) => `${i.quantity} × ${i.name}`).join(", ");
const stored = (k: string) => localStorage.getItem(k) || "";
const QUESTION = /(\bkis(ka|ki|ko|ke|se)?\b|kitn[aei]|\bkaun\b|\bkab\b|\bkya\b|किस|कितन|कौन|कब|क्या|how much|how many|^(who|what|when|which) )/i;
// Server messages are in English; these are the ones a seller can meet.
const HINDI_ERRORS: [RegExp, string][] = [
  [/AI service|AI reply|GEMINI/i, "अभी समझ नहीं पाए। थोड़ी देर में फिर कोशिश करें।"],
  [/sign in/i, "फिर से लॉग इन करें।"],
  [/more than|exceeds|balance/i, "रकम बकाया से ज़्यादा है।"],
  [/not found/i, "यह नहीं मिला।"],
];

export default function Dashboard() {
  const [lang, setLang] = useState(stored("lang") === "hi" ? "hi" : "en");
  const t = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const [tab, setTab] = useState("today");
  const [data, setData] = useState<any>({ to_deliver: [], money_due: [], please_confirm: [] });
  const [debts, setDebts] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState("");
  const [sheet, setSheet] = useState(false);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<any>(null);
  const [answer, setAnswer] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [micLang, setMicLang] = useState("");
  const [pending, setPending] = useState<string[]>([]);
  const recogniser = useRef<any>(null);
  const [search, setSearch] = useState("");
  const [owe, setOwe] = useState({ person: "", amount: "" });
  const [remind, setRemind] = useState<any>(null);
  const [ledger, setLedger] = useState("");
  const [alerts, setAlerts] = useState(false);
  const [openDue, setOpenDue] = useState<number | null>(null);
  const [told, setTold] = useState<number[]>([]);
  const alerted = useRef(false);
  // Saved names and items, rewritten for the language on screen. The saved data itself is unchanged.
  const [spelt, setSpelt] = useState<Record<string, string>>(() => { try { return JSON.parse(stored("spelt") || "{}"); } catch { return {}; } });
  const asked = useRef(new Set<string>());
  const [asking, setAsking] = useState(0);
  const [voiceSearch, setVoiceSearch] = useState(false);
  const [heardName, setHeardName] = useState("");
  const micHero = useRef<HTMLElement>(null);
  // Searching by voice: bring the big mic into view while it listens, then go back up.
  useEffect(() => { if (voiceSearch) micHero.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [voiceSearch]);
  useEffect(() => { if (voiceSearch && !listening) { setVoiceSearch(false); window.scrollTo({ top: 0, behavior: "smooth" }); } }, [voiceSearch, listening]);

  const load = useCallback(async () => {
    const [d, o, h, p] = await Promise.all([api("/dashboard"), api("/debts"), api("/history"), api("/profile")]);
    setData(d); setDebts(o); setHistory(h); setProfile(p); setLoaded(true);
  }, []);
  useEffect(() => { load().catch((e) => setNotice(errorText(e.message))); }, [load]);
  useEffect(() => { localStorage.setItem("lang", lang); document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { window.speechSynthesis?.cancel(); window.scrollTo(0, 0); }, [tab, lang]);
  // The sign-in page has its own language button, and adds the sign-out button.
  useEffect(() => {
    const follow = () => setLang(stored("lang") === "hi" ? "hi" : "en");
    window.addEventListener("langchange", follow);
    return () => window.removeEventListener("langchange", follow);
  }, []);
  useEffect(() => { const out = document.querySelector(".signout"); if (out) out.textContent = t("Sign out", "लॉग आउट"); });

  const say = (words: string) => {
    const s = window.speechSynthesis;
    if (!s) return;
    s.cancel();
    const u = new SpeechSynthesisUtterance(words);
    u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    const voice = s.getVoices().find((v) => v.lang === u.lang);
    if (voice) u.voice = voice;
    s.speak(u);
  };
  const speak = (words: string) => {
    if (!window.speechSynthesis) return setNotice(t("This browser cannot read aloud.", "यह ब्राउज़र पढ़कर नहीं सुना सकता।"));
    if (window.speechSynthesis.speaking) return window.speechSynthesis.cancel();
    say(words);
  };
  const listenButton = (words: string) => <button type="button" className="listen-button" onClick={() => speak(words)}><Volume2 size={24} /> {t("Listen", "सुनिए")}</button>;

  // heard() gets the words as they are spoken, so the seller can see she is being understood.
  const listen = (done: (s: string) => void, heard: (s: string) => void, language = micLang || (lang === "hi" ? "hi-IN" : "en-IN")) => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return setNotice(t("This browser cannot listen. Use Chrome, or type.", "यह ब्राउज़र सुन नहीं सकता। Chrome खोलें, या लिखें।"));
    window.speechSynthesis?.cancel();
    recogniser.current?.abort();
    const r = new SR();
    recogniser.current = r;
    r.lang = language;
    r.interimResults = true;
    r.onresult = (e: any) => {
      const words = Array.from(e.results as ArrayLike<any>).map((x: any) => x[0].transcript).join(" ").trim();
      heard(words);
      if (e.results[e.results.length - 1].isFinal) done(words);
    };
    r.onerror = (e: any) => {
      if (e.error === "aborted") return;
      setNotice(e.error === "not-allowed" ? t("Allow the microphone in your browser.", "ब्राउज़र में माइक की अनुमति दें।")
        : e.error === "no-speech" ? t("I did not hear anything. Press and speak again.", "कुछ सुनाई नहीं दिया। दबाकर फिर बोलें।")
        : t("Mic did not work. Please type.", "माइक नहीं चला। लिखिए।"));
    };
    r.onend = () => { if (recogniser.current === r) setListening(false); };
    setListening(true);
    r.start();
  };

  const errorText = (message: string) => lang !== "hi" || /[\u0900-\u097F]/.test(message) ? message
    : HINDI_ERRORS.find(([pattern]) => pattern.test(message))?.[1] || "कुछ गड़बड़ हुई। फिर कोशिश करें।";
  const run = async (job: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setNotice("");
    try { await job(); } catch (e: any) { setNotice(errorText(e.message)); } finally { setBusy(false); }
  };

  // One entry point for typed and spoken words: a question is answered, anything else becomes a draft.
  const send = (words: string, current: any = draft) => run(async () => {
    setAnswer(null);
    if (!current && QUESTION.test(words)) {
      const got = await api("/ask", { question: words });
      setAnswer(got);
      setText("");
      say(lang === "hi" ? got.answer_hi : got.answer_en);
      return;
    }
    try {
      const next = current ? await api(`/drafts/${current.draft_id}/answer`, { text: words }) : await api("/orders/parse", { text: words });
      setDraft(next);
      setText("");
      say((lang === "hi" ? next.read_back_hi || next.next_question?.text_hi : next.read_back_en || next.next_question?.text_en) || "");
    } catch (e: any) {
      if (!e.message.includes("YOU have to give")) throw e;
      setOwe({ person: (words.match(/(\S+)\s+(?:ko|को)(?=\s)/i) || [])[1] || "", amount: (words.match(/\d{2,}/) || [""])[0] });
      setSheet(false); setTab("today");
      setNotice(t("This is money you have to give. Check the red form below and save.", "यह पैसे आपको देने हैं। नीचे लाल फ़ॉर्म जाँचकर सेव करें।"));
    }
  });
  const speakOrder = (current: any = null, language?: string) => {
    setSheet(true); setNotice(""); setText(""); setAnswer(null); setDraft(current);
    listen((words) => send(words, current), setText, language);
  };
  const searchByVoice = () => {
    setTab("today"); setSearch(""); setHeardName(""); setNotice(""); setVoiceSearch(true);
    listen((words) => {
      if (QUESTION.test(words)) { setSheet(true); setDraft(null); setText(words); send(words, null); }
      else setSearch(words.replace(/[.।?]+$/, ""));
    }, setHeardName, lang === "hi" ? "hi-IN" : "en-IN");
  };
  const closeSheet = () => { recogniser.current?.abort(); window.speechSynthesis?.cancel(); setSheet(false); setNotice(""); load().catch(() => {}); };
  const confirm = () => run(async () => { await api(`/drafts/${draft.draft_id}/confirm`, {}); setSheet(false); await load(); setNotice(t("Saved", "सेव हो गया")); });
  // Change the screen at once, save behind it, then reload the true state.
  const quietly = (key: string, job: () => Promise<unknown>) => {
    setPending((list) => [...list, key]); setNotice("");
    job().then(load).catch((e) => setNotice(errorText(e.message))).finally(() => setPending((list) => list.filter((k) => k !== key)));
  };
  const discard = (id: number) => { setSheet(false); setDraft(null); window.speechSynthesis?.cancel(); quietly("x" + id, () => api(`/drafts/${id}/cancel`, {})); };
  const paid = (name: string, balance: number) => {
    const amount = Number(window.prompt(t(`How much did ${tr(name)} pay?`, `${tr(name)} ने कितने पैसे दिए?`), String(balance)));
    if (amount > 0) run(async () => { await api("/payments", { customer_name: name, amount }); await load(); });
  };
  const originals = [...new Set([
    ...history.flatMap((o) => [o.customer, ...o.lines.map((l: any) => l.name)]),
    ...debts.map((d) => d.person), profile?.name, profile?.business_name,
    draft?.customer_name, ...(draft?.items || []).map((i: any) => i.name),
    ...data.please_confirm.map((d: any) => d.customer_name),
  ].filter(Boolean) as string[])].sort((a, b) => b.length - a.length);
  const otherScript = { en: /[\u0900-\u097F]/, hi: /[A-Za-z]/ };
  // Works on a single word and on a sentence that contains saved words.
  const tr = (text: string, code: "en" | "hi" = lang) => originals.reduce((out, w) => {
    const to = spelt[`${code}:${w}`];
    return to ? out.split(w).join(to) : out;
  }, String(text ?? ""));
  const match = (n: string) => `${n} ${tr(n, "en")} ${tr(n, "hi")}`.toLowerCase().includes(search.trim().toLowerCase());
  const remindCode: "en" | "hi" | null = remind ? (remind.language === "hindi" ? "hi" : "en") : null;
  useEffect(() => {
    [...new Set([lang, remindCode || lang])].forEach((code) => {
      const need = originals.filter((w) => otherScript[code].test(w) && !spelt[`${code}:${w}`] && !asked.current.has(`${code}:${w}`)).slice(0, 100);
      if (!need.length) return;
      need.forEach((w) => asked.current.add(`${code}:${w}`));
      setAsking((n) => n + 1);
      api("/words", { script: code === "en" ? "latin" : "devanagari", words: need })
        .then((r) => setSpelt((old) => {
          const next = { ...old };
          Object.entries(r.words as Record<string, string>).forEach(([w, to]) => { next[`${code}:${w}`] = to; });
          localStorage.setItem("spelt", JSON.stringify(next));
          return next;
        }))
        .catch(() => {}) // the saved spelling stays on screen; asked again next time the app opens
        .finally(() => setAsking((n) => n - 1));
    });
  }, [originals.join("|"), lang, remindCode, spelt]);
  const reminderText = (name: string, language: string) => {
    const balance = data.money_due.find((c: any) => c.customer_name === name)?.total_balance || 0;
    const what = history.filter((h) => h.customer === name && h.balance > 0).flatMap((h) => h.lines.map((l: any) => `${l.quantity} ${l.name}`)).join(", ");
    const code = language === "hindi" ? "hi" : "en";
    const from = tr([profile?.name, profile?.business_name].filter(Boolean).join(", "), code);
    const who = tr(name, code), list = tr(what, code);
    const body = language === "hindi" ? `नमस्ते ${who} जी, आपके ऑर्डर (${list}) के ${money(balance)} बाकी हैं। जब हो सके, भेज दीजिए। धन्यवाद।`
      : language === "hinglish" ? `Namaste ${who} ji, aapke order (${list}) ke ${money(balance)} baaki hain. Jab ho sake, bhej dijiye. Dhanyavaad.`
      : `Hello ${who}, this is a gentle reminder that ${money(balance)} is pending for your order (${list}). Please pay when you can. Thank you.`;
    return from ? `${body}\n- ${from}` : body;
  };
  const deliveryText = (order: any, language: string) => {
    const name = order.customer_name, what = order.items.map((i: any) => `${i.quantity} ${i.name}`).join(", ");
    const code = language === "hindi" ? "hi" : "en";
    const from = tr([profile?.name, profile?.business_name].filter(Boolean).join(", "), code);
    const who = tr(name, code), list = tr(what, code);
    const late = order.due_date < day(0), now = order.due_date === day(0), next = order.due_date === day(1);
    const date = (locale: string) => new Date(order.due_date + "T00:00").toLocaleDateString(locale, { day: "numeric", month: "long" });
    const owed = order.balance > 0 ? money(order.balance) : "";
    const body = language === "hindi" ? `नमस्ते ${who} जी, आपके ऑर्डर (${list}) की तारीख ${late ? `${date("hi-IN")} थी` : now ? "आज है" : next ? "कल है" : `${date("hi-IN")} है`}।${owed ? ` ${owed} बाकी हैं।` : ""} कब ले जाएँगे, बता दीजिए। धन्यवाद।`
      : language === "hinglish" ? `Namaste ${who} ji, aapke order (${list}) ki date ${late ? `${date("en-IN")} thi` : now ? "aaj hai" : next ? "kal hai" : `${date("en-IN")} hai`}.${owed ? ` ${owed} baaki hain.` : ""} Kab le jaayenge, bata dijiye. Dhanyavaad.`
      : `Hello ${who}, your order (${list}) ${late ? `was due on ${date("en-IN")}` : now ? "is due today" : next ? "is due tomorrow" : `is due on ${date("en-IN")}`}.${owed ? ` ${owed} is pending.` : ""} Please tell me when you can collect it. Thank you.`;
    return from ? `${body}\n- ${from}` : body;
  };
  const reminder = (name: string, language = lang === "hi" ? "hindi" : "english", order: any = null) =>
    setRemind((old: any) => ({ name, language, order, edited: null, phone: old?.name === name ? old.phone : stored("phone:" + name) }));
  const sendTo = (kind: "wa" | "sms") => {
    if (!/^[6-9]\d{9}$/.test(remind.phone)) return window.alert(t("Enter a 10 digit mobile number.", "10 अंकों का मोबाइल नंबर लिखें।"));
    localStorage.setItem("phone:" + remind.name, remind.phone);
    if (remind.order) setTold((list) => [...list, remind.order.id]);
    const m = encodeURIComponent(message);
    if (kind === "wa") window.open(`https://wa.me/91${remind.phone}?text=${m}`, "_blank");
    else window.location.href = `sms:+91${remind.phone}?&body=${m}`;
  };
  const saveProfile = (e: any) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => { setProfile(await api("/profile", body, "PUT")); setEditing(false); setNotice(t("Profile saved", "प्रोफ़ाइल सेव हो गई")); });
  };

  const get = data.money_due.reduce((s: number, c: any) => s + c.total_balance, 0);
  const give = debts.reduce((s, d) => s + d.amount, 0);

  // The last six months, including months with nothing, so the graph is always there.
  const now = new Date();
  const months = [5, 4, 3, 2, 1, 0].map((back) => {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", { month: "short" }), value: 0 };
  });
  const sold: Record<string, number> = {};
  history.forEach((o) => {
    o.events.forEach((e: any) => {
      const m = e.what.match(/^Received ₹(\d+)/);
      if (!m) return;
      const d = new Date(e.at);
      const month = months.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
      if (month) month.value += +m[1];
    });
    o.lines.forEach((l: any) => { const name = tr(l.name).trim().toLowerCase(); sold[name] = (sold[name] || 0) + l.quantity; });
  });
  const top = Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const thisMonth = months[5].value;
  const lastMonth = months[4].value;
  const delivered = history.filter((o) => o.delivered).length;

  const receivedWords = t(
    `This month you received ${money(thisMonth)}. Last month you received ${money(lastMonth)}.`,
    `इस महीने आपको ${money(thisMonth)} मिले। पिछले महीने ${money(lastMonth)} मिले थे।`);
  const balanceWords = t(
    `Customers still have to give you ${money(get)}. You have to give others ${money(give)}.`,
    `ग्राहकों से ${money(get)} मिलने बाकी हैं। आपको दूसरों को ${money(give)} देने हैं।`);
  const topWords = top.length
    ? t(`Ordered most: ${top[0][0]}, ${top[0][1]} pieces.`, `सबसे ज़्यादा ऑर्डर ${top[0][0]} का है, ${top[0][1]} नग।`)
    : t("No orders saved yet.", "अभी कोई ऑर्डर सेव नहीं है।");
  const workWords = t(`You saved ${history.length} orders. ${delivered} are delivered and ${history.length - delivered} are still to deliver.`,
    `आपने ${history.length} ऑर्डर सेव किए। ${delivered} दे दिए, ${history.length - delivered} देने बाकी हैं।`);

  const chartBox = (title: string, words: string, chart: any) => <section className="li-box chart-box"><div className="chart-head"><h3>{title}</h3>{listenButton(words)}</div><p>{words}</p>{chart}</section>;
  const columns = () => {
    const max = Math.max(1, ...months.map((m) => m.value));
    return <div className="columns">{months.map((m) => <div className="column" key={m.key} title={`${m.label}: ${money(m.value)}`}><b>{m.value ? money(m.value) : "0"}</b><i style={{ height: `${(m.value / max) * 130}px` }} /><span>{m.label}</span></div>)}</div>;
  };
  const bars = (rows: [string, number, string][], show: (n: number) => string) => {
    const max = Math.max(1, ...rows.map((r) => r[1]));
    return <div>{rows.map(([k, v, tone]) => <div className="hbar" key={k}><span>{k}</span><div><i className={`tone-${tone}`} style={{ width: `${(v / max) * 100}%` }} /></div><b>{show(v)}</b></div>)}</div>;
  };
  const receivedChart = () => chartBox(t("Money received, month by month", "हर महीने मिले पैसे"), receivedWords, columns());

  const card = (key: string, name: string, direction: "get" | "give" | "deliver", line: string, amount: number, actions: any) => (
    <article className="customer-card" key={key}>
      <div className="avatar">{tr(name).slice(0, 2).toUpperCase()}</div>
      <div className="customer-main"><div className="customer-name-row"><h3>{direction === "give" ? tr(name) : <button type="button" className="name-link" onClick={() => setLedger(name)}>{tr(name)}</button>}</h3><span className={`direction-pill direction-pill--${direction === "give" ? "give" : "get"}`}>{direction === "get" ? t("Money to get", "पैसे लेने हैं") : direction === "give" ? t("Money to give", "पैसे देने हैं") : t("Give to customer", "सामान देना है")}</span></div><p className="customer-order">{tr(line)}</p></div>
      <div className="customer-balance"><span>{direction === "give" ? t("You owe", "आप देंगे") : t("Balance", "बकाया")}</span><strong>{money(amount)}</strong></div>
      <div className="customer-actions">{actions}</div>
    </article>
  );
  const getCards = data.money_due.filter((c: any) => match(c.customer_name)).map((c: any) => card("g" + c.customer_name, c.customer_name, "get",
    history.filter((h) => h.customer === c.customer_name && h.balance > 0).map((h) => h.items).join(", "), c.total_balance,
    <><div className="reminder-group"><span><BellRing size={20} /> {t("Send reminder", "याद दिलाएँ")}</span><div><button className="action-button send-wa" onClick={() => reminder(c.customer_name)}><MessageCircle size={20} /> WhatsApp</button><button className="action-button send-sms" onClick={() => reminder(c.customer_name)}><MessageSquare size={20} /> SMS</button></div></div><button className="action-button action-button--paid" onClick={() => paid(c.customer_name, c.total_balance)}><Check size={20} /> {t("Got paid", "पैसे मिले")}</button></>));
  const deliverCards = data.to_deliver.filter((o: any) => match(o.customer_name) && !pending.includes("d" + o.id)).map((o: any) => card("d" + o.id, o.customer_name, "deliver",
    items(o) + (o.due_date ? ` • ${new Date(o.due_date + "T00:00").toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short" })}` : ""), o.balance,
    <button className="action-button action-button--paid" onClick={() => quietly("d" + o.id, () => api(`/orders/${o.id}/deliver`, {}))}><Check size={20} /> {t("Delivered", "दे दिया")}</button>));
  const giveCards = debts.filter((d) => match(d.person) && !pending.includes("o" + d.id)).map((d) => card("o" + d.id, d.person, "give", "", d.amount,
    <button className="action-button action-button--paid" onClick={() => quietly("o" + d.id, () => api(`/debts/${d.id}/paid`, {}))}><Check size={20} /> {t("I paid", "मैंने दे दिए")}</button>));
  const list = (title: string, cards: any[], empty: string) => <><section className="section-heading"><h2>{title}</h2></section><section className="customer-list">{cards.length ? cards : <p>{search ? t("No match.", "कोई नाम नहीं मिला।") : empty}</p>}</section></>;

  const day = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const dueSoon = data.to_deliver.filter((o: any) => o.due_date && o.due_date <= day(2) && !pending.includes("d" + o.id));
  const when = (due: string) => due < day(0) ? t("late", "देर हो गई") : due === day(0) ? t("today", "आज") : due === day(1) ? t("tomorrow", "कल") : t("day after tomorrow", "परसों");
  const dueWords = t("Deliver soon: ", "जल्दी देना है: ") + dueSoon.map((o: any) => `${tr(o.customer_name)}, ${tr(items(o))}, ${when(o.due_date)}`).join(". ");
  const message: string = remind ? remind.edited ?? (remind.order ? deliveryText(remind.order, remind.language) : reminderText(remind.name, remind.language)) : "";
  const changing = asking > 0 && remind?.edited == null;
  const searching = search.trim() !== "";
  // Show the alert once, each time the app is opened.
  if (loaded && !alerted.current) { alerted.current = true; if (dueSoon.length) setAlerts(true); }
  const people = [...new Set([...history.map((o) => o.customer as string), ...debts.map((d) => d.person as string)])].filter(match);
  const personRow = (name: string) => { const theirs = history.filter((o) => o.customer === name); const owed = debts.filter((d) => d.person === name).reduce((s, d) => s + d.amount, 0); return <button className="li-box person-row" key={name} onClick={() => setLedger(name)}><h3>{tr(name)}</h3><span>{theirs.length} {t("orders", "ऑर्डर")} • {t("To get", "लेने हैं")} {money(theirs.reduce((s, o) => s + o.balance, 0))}{owed ? ` • ${t("To give", "देने हैं")} ${money(owed)}` : ""}</span></button>; };
  const searchBar = <div className="search-field"><Search size={24} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search a name", "नाम खोजें")} aria-label={t("Search a name", "नाम खोजें")} />{search && <button className="icon-button" aria-label="Clear" onClick={() => setSearch("")}><X size={20} /></button>}<button className="search-voice" onClick={searchByVoice}><Mic size={24} /> {t("Speak", "बोलिए")}</button></div>;

  const nav: [string, string, any][] = [["today", t("Today", "आज"), LayoutDashboard], ["customers", t("Customers", "ग्राहक"), UserRound], ["history", t("History", "हिसाब"), Clock3], ["business", t("My business", "मेरा काम"), WalletCards], ["schemes", t("Schemes", "योजनाएँ"), ShieldCheck], ["profile", t("Profile", "प्रोफ़ाइल"), Store]];
  const navButton = (key: string, active: string) => { const [k, label, Icon] = nav.find((n) => n[0] === key)!; return <button key={k} className={tab === k ? active : ""} onClick={() => setTab(k)}><Icon size={24} /><span>{label}</span></button>; };
  const heading = (title: string) => <section className="page-heading"><h1>{title}</h1></section>;
  const initials = tr(profile?.name || "?").split(/\s+/).map((w: string) => w[0]).join("").slice(0, 2).toUpperCase();
  const types: Record<string, string> = { baker: t("Home baker", "बेकर"), tailor: t("Tailor", "दर्ज़ी"), tiffin: t("Tiffin service", "टिफ़िन"), other: t("Other work", "अन्य काम") };
  const event = (what: string) => what.replace("Order saved", t("Order saved", "ऑर्डर सेव हुआ")).replace("Received", t("Received", "पैसे मिले")).replace("Delivered", t("Delivered", "सामान दिया"));
  const orderBox = (o: any, i: number) => <article className="li-box" key={i}><h3>{tr(o.customer)}</h3><p>{tr(o.items)} • {t("Total", "कुल")} {money(o.total)} • {t("Balance", "बकाया")} {money(o.balance)}</p>{o.events.map((e: any, j: number) => <small key={j}>{new Date(e.at).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short" })} : {event(e.what)}</small>)}</article>;

  const readBack = draft && tr((lang === "hi" ? draft.read_back_hi : draft.read_back_en) || (lang === "hi" ? draft.next_question?.text_hi : draft.next_question?.text_en));
  const reply = answer && tr(lang === "hi" ? answer.answer_hi : answer.answer_en);

  return (
    <div className="app-shell">
      <aside className="side-rail">
        <a className="brand-lockup" href="/"><div className="brand-mark">L<span>✓</span></div><div><div className="brand-name">ListIt</div>{lang === "hi" && <div className="brand-hindi">लिस्टइट</div>}</div></a>
        <nav className="rail-nav">{nav.map(([k]) => <span key={k} className="rail-slot">{navButton(k, "rail-nav-item--active")}</span>)}</nav>
        <div className="rail-bottom">
          <div className="rail-note"><ShieldCheck size={20} /><span>{t("Nothing is saved without your yes.", "आपकी हाँ के बिना कुछ सेव नहीं होता।")}</span></div>
          <button className="profile-mini" onClick={() => setTab("profile")}><div className="avatar">{initials}</div><div><strong>{profile?.name ? tr(profile.name) : t("Your profile", "आपकी प्रोफ़ाइल")}</strong><span>{profile ? tr(profile.business_name) || types[profile.business_type] : t("Tap to complete", "भरने के लिए दबाएँ")}</span></div></button>
        </div>
      </aside>
      <main className="main-content">
        <header className="top-bar top"><a className="mobile-brand" href="/">ListIt{lang === "hi" && <span className="mobile-brand-hindi">लिस्टइट</span>}</a><div className="top-bar-actions"><div className="language-switch"><button className={lang === "en" ? "language-active" : ""} onClick={() => setLang("en")}>EN</button><button className={lang === "hi" ? "language-active" : ""} onClick={() => setLang("hi")}>हिं</button></div>{dueSoon.length > 0 && <button className="due-bell" aria-label={t("Deliver soon", "जल्दी देना है")} onClick={() => setAlerts(true)}><BellRing size={22} /><span>{dueSoon.length}</span></button>}<button className="avatar avatar-button" aria-label={t("Profile", "प्रोफ़ाइल")} onClick={() => setTab("profile")}>{initials}</button></div></header>
        <div className="content-wrap">
          {notice && !sheet && <p className="li-notice" role="alert">{notice}</p>}
          {loaded && !profile && tab !== "profile" && <button className="li-notice" onClick={() => setTab("profile")}>{t("Complete your profile", "अपनी प्रोफ़ाइल पूरी करें")}</button>}
          {tab === "today" && <>
            <section className="welcome-row"><div><h1>{t("Hello", "नमस्ते")}{profile ? `, ${tr(profile.name)}` : ""}</h1><p className="subheading">{t("Your orders and money, in one place.", "आपके ऑर्डर और पैसे, एक जगह।")}</p></div></section>
            {searchBar}
            {searching ? <section className="search-results">{people.length ? people.map(personRow) : <p>{t("No name found.", "कोई नाम नहीं मिला।")}</p>}</section> : <>
            {dueSoon.length > 0 && <section className="li-box due-box" role="status"><div className="chart-head"><h3><BellRing size={24} /> {t("Deliver soon", "जल्दी देना है")}</h3>{listenButton(dueWords)}</div>{dueSoon.map((o: any) => <p key={o.id}><strong>{tr(o.customer_name)}</strong>: {tr(items(o))} • {when(o.due_date)}</p>)}<button className="due-open" onClick={() => setAlerts(true)}>{t("Open and send reminders", "खोलिए और याद दिलाइए")}</button>{profile?.phone && <a className="scheme-link" target="_blank" rel="noopener" href={`https://wa.me/91${profile.phone}?text=${encodeURIComponent(dueWords)}`}>{t("Send this to my WhatsApp", "यह मेरे WhatsApp पर भेजें")}</a>}</section>}
            <section className="mic-hero" ref={micHero}><button className={`mic-hero-button ${listening ? "is-listening" : ""}`} onClick={() => voiceSearch ? recogniser.current?.stop() : speakOrder()}><Mic size={64} /></button><h2>{listening ? t("Listening…", "सुन रहे हैं…") : t("Press and speak", "दबाइए और बोलिए")}</h2><p aria-live="polite">{voiceSearch ? heardName || t("Say a name, or ask a question.", "नाम बोलिए, या सवाल पूछिए।") : t("Say an order, or ask “Who owes me money?”", "ऑर्डर बोलिए, या पूछिए “किसका पैसा बाकी है?”")}</p><button className="type-link" onClick={() => { setSheet(true); setDraft(null); setAnswer(null); setText(""); setNotice(""); }}>{t("Or type instead", "या लिखिए")}</button></section>
            <section className="totals-grid"><article className="total-card total-card--get"><span className="total-label">{t("You will get", "आपको मिलेंगे")}</span><div className="total-amount">{money(get)}</div></article><article className="total-card total-card--give"><span className="total-label">{t("You will give", "आपको देने हैं")}</span><div className="total-amount">{money(give)}</div></article></section>
            {receivedChart()}
            </>}
            {!searching && <>
            {data.please_confirm.length > 0 && <section className="section-heading"><h2>{t("Please confirm", "पक्का कीजिए")}</h2></section>}
            {data.please_confirm.map((d: any) => <div className="li-row" key={d.draft_id}><span>{(lang === "hi" ? d.read_back_hi : d.read_back_en) || d.original_text}</span><button disabled={busy} onClick={() => run(async () => { setDraft(await api(`/drafts/${d.draft_id}`)); setText(""); setAnswer(null); setSheet(true); })}>{t("Check", "जाँचें")}</button><button onClick={() => discard(d.draft_id)}>{t("Discard", "हटाएँ")}</button></div>)}
            {list(t("Get money", "पैसे लेने हैं"), getCards, t("Nothing pending.", "कुछ बाकी नहीं।"))}
            {list(t("Give to customer", "ग्राहक को देना है"), deliverCards, t("Nothing to deliver.", "देने को कुछ नहीं।"))}
            {list(t("Give money", "पैसे देने हैं"), giveCards, t("You owe nothing.", "आपको किसी को पैसे नहीं देने।"))}
            <form className="li-row owe-form" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/debts", { person: owe.person, amount: Number(owe.amount) }); setOwe({ person: "", amount: "" }); await load(); }); }}><input required placeholder={t("Whom to pay?", "किसको देना है?")} value={owe.person} onChange={(e) => setOwe({ ...owe, person: e.target.value })} /><input required type="number" min="1" placeholder="₹" value={owe.amount} onChange={(e) => setOwe({ ...owe, amount: e.target.value })} /><button>{t("Save", "सेव करें")}</button></form>
            </>}
          </>}
          {tab === "customers" && <>{heading(t("Customers", "ग्राहक"))}{searchBar}<p>{t("Press a name to see everything about that customer.", "किसी ग्राहक का पूरा हिसाब देखने के लिए नाम दबाइए।")}</p><section className="customer-list">{people.map(personRow)}{!history.length && <p>{t("No customers yet.", "अभी कोई ग्राहक नहीं।")}</p>}</section></>}
          {tab === "history" && <>{heading(t("History", "पुराना हिसाब"))}{history.map(orderBox)}{!history.length && <p>{t("No orders yet.", "अभी कोई ऑर्डर नहीं।")}</p>}</>}
          {tab === "business" && <>{heading(t("My business", "मेरा काम"))}
            {receivedChart()}
            {chartBox(t("Money still to move", "बाकी पैसे"), balanceWords, bars([[t("To get", "लेने हैं"), get, "get"], [t("To give", "देने हैं"), give, "give"]], money))}
            {chartBox(t("Ordered most", "सबसे ज़्यादा ऑर्डर"), topWords, bars(top.map(([k, v]) => [k, v, "plain"]), String))}
            {chartBox(t("Your orders", "आपके ऑर्डर"), workWords, bars([[t("Delivered", "दे दिए"), delivered, "get"], [t("To deliver", "देने बाकी"), history.length - delivered, "plain"]], String))}
            <p className="small-note">{t("ListIt does not record your costs, so it cannot show profit or loss. Graphs use your latest 200 orders.", "लिस्टइट आपकी लागत नहीं रखता, इसलिए नफ़ा-नुकसान नहीं दिखाता। ग्राफ़ आपके ताज़ा 200 ऑर्डर से बने हैं।")}</p></>}
          {tab === "schemes" && <>{heading(t("Schemes for you", "आपके लिए योजनाएँ"))}<p>{t("Picked from your type of work and your saved orders. You may be eligible; the official site decides.", "आपके काम और सेव किए ऑर्डर देखकर चुनी गई हैं। आप पात्र हो सकते हैं; फ़ैसला सरकारी वेबसाइट के नियमों से होगा।")}</p>
            {schemesFor(profile, history, get, give).map((s) => <article className="li-box" key={s.name}><div className="chart-head"><h3>{s.name}</h3>{listenButton(`${s.name}. ${t(...s.about)} ${t(...s.why)}`)}</div><p>{t(...s.about)}</p><p className="scheme-why">{t("Why you see this: ", "आपको क्यों दिख रही है: ")}{t(...s.why)}</p><a className="scheme-link" href={s.url} target="_blank" rel="noopener">{t("Open official site", "सरकारी वेबसाइट खोलें")}</a></article>)}</>}
          {tab === "profile" && loaded && <>{heading(t("Profile", "प्रोफ़ाइल"))}
            <button className="phone-signout" onClick={() => document.querySelector<HTMLButtonElement>(".signout")?.click()}>{t("Sign out", "लॉग आउट")}</button>
            {profile && !editing ? <div className="li-box">
              {([[t("Your name", "आपका नाम"), profile.name], [t("Business name", "दुकान का नाम"), profile.business_name], [t("Mobile", "मोबाइल"), profile.phone], [t("State", "राज्य"), profile.state], [t("Type of work", "काम का प्रकार"), types[profile.business_type]]]).map(([k, v]) => <p key={k}>{k}: <strong>{(v && tr(v)) || t("Not added", "नहीं भरा")}</strong></p>)}
              <button className="primary-button" onClick={() => setEditing(true)}>{t("Edit", "बदलें")}</button></div>
            : <form className="li-box" onSubmit={saveProfile}>
              {([["name", t("Your name", "आपका नाम")], ["business_name", t("Business name", "दुकान का नाम")], ["phone", t("Mobile (optional)", "मोबाइल (वैकल्पिक)")], ["state", t("State", "राज्य")]] as const).map(([k, label]) => <label key={k}>{label}<input name={k} defaultValue={profile?.[k] || ""} required={k === "name" || k === "state"} pattern={k === "phone" ? "[6-9][0-9]{9}" : undefined} /></label>)}
              <label>{t("Type of work", "काम का प्रकार")}<select name="business_type" defaultValue={profile?.business_type || "other"}>{Object.entries(types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <button className="primary-button">{t("Save", "सेव करें")}</button></form>}</>}
        </div>
      </main>
      {tab !== "today" && <button className="floating-mic" onClick={() => speakOrder()}><Mic size={30} /><span>{t("Speak an order", "ऑर्डर बोलिए")}</span></button>}
      <nav className="bottom-tabs">{navButton("today", "bottom-tab--active")}{navButton("history", "bottom-tab--active")}<button className="tab-mic" onClick={() => speakOrder()}><Mic size={34} /><span>{t("Speak", "बोलिए")}</span></button>{navButton("business", "bottom-tab--active")}{navButton("schemes", "bottom-tab--active")}</nav>

      {alerts && dueSoon.length > 0 && <div className="modal-backdrop"><section className="capture-sheet" role="alertdialog" aria-label={t("Deliver soon", "जल्दी देना है")}>
        <div className="sheet-header"><h2>{t(`${dueSoon.length} ${dueSoon.length === 1 ? "order" : "orders"} to deliver soon`, `${dueSoon.length} ऑर्डर जल्दी देने हैं`)}</h2><button className="icon-button" aria-label="Close" onClick={() => setAlerts(false)}><X size={24} /></button></div>
        {listenButton(dueWords)}
        {dueSoon.map((o: any) => <div className={`li-box due-item ${o.due_date < day(0) ? "due-item--late" : ""}`} key={o.id}>
          <button className="due-row" aria-expanded={openDue === o.id} onClick={() => setOpenDue(openDue === o.id ? null : o.id)}><strong>{tr(o.customer_name)}</strong><span>{when(o.due_date)}{told.includes(o.id) ? " ✓" : ""}</span></button>
          {openDue === o.id && <><p>{tr(items(o))}</p><p>{t("Delivery date", "देने की तारीख")}: {new Date(o.due_date + "T00:00").toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long" })}</p><p>{t("Total", "कुल")} {money(o.total_amount)} • {t("Paid", "मिल गए")} {money(o.amount_paid)} • {t("To get", "लेने हैं")} {money(o.balance)}</p>
            {told.includes(o.id) && <p>{t("Message opened. Did you press send?", "संदेश खोला गया। भेजें दबाया?")}</p>}
            <div className="li-row due-actions"><button className="due-send" onClick={() => reminder(o.customer_name, undefined, o)}><MessageCircle size={20} /> {t("Send reminder", "याद दिलाएँ")}</button><button className="due-done" onClick={() => quietly("d" + o.id, () => api(`/orders/${o.id}/deliver`, {}))}><Check size={20} /> {t("Delivered", "दे दिया")}</button></div></>}
        </div>)}
      </section></div>}

      {ledger && <div className="modal-backdrop"><section className="capture-sheet" role="dialog">
        <div className="sheet-header"><h2>{tr(ledger)}</h2><button className="icon-button" aria-label="Close" onClick={() => setLedger("")}><X size={24} /></button></div>
        {history.filter((o) => o.customer === ledger).map(orderBox)}
      </section></div>}

      {sheet && <div className="modal-backdrop"><section className="capture-sheet" role="dialog">
        <div className="sheet-header"><h2>{listening ? t("Listening…", "सुन रहे हैं…") : t("Say it your way", "अपने तरीके से बोलिए")}</h2><button className="icon-button" aria-label="Close" onClick={closeSheet}><X size={24} /></button></div>
        {notice && <p className="li-notice">{notice}</p>}
        {!draft?.ready_to_confirm && <div className="mic-language"><span>{t("I will speak in", "मैं बोलूँगी")}</span>{[["hi-IN", t("Hindi", "हिंदी")], ["en-IN", t("English", "अंग्रेज़ी")]].map(([code, label]) => <button key={code} aria-pressed={(micLang || (lang === "hi" ? "hi-IN" : "en-IN")) === code} onClick={() => { setMicLang(code); speakOrder(draft, code); }}>{label}</button>)}{listening && <button onClick={() => recogniser.current?.stop()}>{t("Stop", "रुकें")}</button>}</div>}
        {busy && <p className="li-notice" role="status">{t("Understanding… please wait.", "समझ रहे हैं… रुकिए।")}</p>}
        {(readBack || reply) && <div className="li-box"><h3>{readBack || reply}</h3>{listenButton(readBack || reply)}</div>}
        {!draft?.ready_to_confirm && <><div className="capture-input-wrap"><textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Two blouses for Sunita by Friday, 300 pending", "सुनीता को दो ब्लाउज़ शुक्रवार तक, 300 बाकी")} /><button className={`voice-button ${listening ? "is-listening" : ""}`} onClick={() => speakOrder(draft)}><Mic size={28} /><span>{t("Speak", "बोलिए")}</span></button></div><button className="primary-button" disabled={!text.trim() || busy} onClick={() => send(text)}>{busy ? "…" : t("Make a note", "नोट बनाएँ")}</button></>}
        {draft?.ready_to_confirm && <div className="sheet-footer"><button className="secondary-button" onClick={() => discard(draft.draft_id)}>{t("Discard", "हटाएँ")}</button><button className="primary-button" disabled={busy} onClick={confirm}>{t("Yes, save it", "हाँ, सेव करें")}</button></div>}
      </section></div>}

      {remind && <div className="modal-backdrop"><section className="capture-sheet" role="dialog">
        <div className="sheet-header"><h2>{t("Send reminder", "याद दिलाएँ")}</h2><button className="icon-button" aria-label="Close" onClick={() => setRemind(null)}><X size={24} /></button></div>
        <div className="li-row"><select value={remind.language} onChange={(e) => reminder(remind.name, e.target.value, remind.order)}><option value="hindi">{t("Hindi", "हिंदी")}</option><option value="hinglish">{t("Hinglish", "हिंग्लिश")}</option><option value="english">{t("English", "अंग्रेज़ी")}</option></select><input type="tel" maxLength={10} placeholder={t("Customer mobile", "ग्राहक का मोबाइल")} value={remind.phone} onChange={(e) => setRemind({ ...remind, phone: e.target.value })} /></div>
        <textarea className="li-message" value={message} readOnly={changing} onChange={(e) => setRemind({ ...remind, edited: e.target.value })} />{changing && <p className="small-note" role="status">{t("Changing the language of names…", "नाम की भाषा बदल रहे हैं…")}</p>}
        <div className="li-row send-row"><button className="send-wa" disabled={changing} onClick={() => sendTo("wa")}>{t("Send on WhatsApp", "WhatsApp पर भेजें")}</button><button className="send-sms" disabled={changing} onClick={() => sendTo("sms")}>{t("Send SMS", "SMS भेजें")}</button></div>
        <p className="small-note">{t("Your phone opens with the message ready. You press send.", "आपके फ़ोन में संदेश तैयार खुलेगा। भेजें आप दबाएँगी।")}</p>
      </section></div>}
    </div>
  );
}
