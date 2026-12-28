import { useCallback, useEffect, useState } from "react";
import { BellRing, Check, Clock3, LayoutDashboard, Mic, Phone, Search, ShieldCheck, Store, UserRound, Volume2, WalletCards, X } from "lucide-react";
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
const QUESTION = /(kiska|kisko|kitn[aei]|kaun|किसका|किसको|कितन|कौन|how much|how many|^who |^what )/i;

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
  const [search, setSearch] = useState("");
  const [owe, setOwe] = useState({ person: "", amount: "" });
  const [remind, setRemind] = useState<any>(null);
  const [ledger, setLedger] = useState("");

  const load = useCallback(async () => {
    const [d, o, h, p] = await Promise.all([api("/dashboard"), api("/debts"), api("/history"), api("/profile")]);
    setData(d); setDebts(o); setHistory(h); setProfile(p); setLoaded(true);
  }, []);
  useEffect(() => { load().catch((e) => setNotice(e.message)); }, [load]);
  useEffect(() => { localStorage.setItem("lang", lang); document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { window.speechSynthesis?.cancel(); window.scrollTo(0, 0); }, [tab, lang]);

  const speak = (words: string) => {
    const s = window.speechSynthesis;
    if (!s) return setNotice(t("This browser cannot read aloud.", "यह ब्राउज़र पढ़कर नहीं सुना सकता।"));
    if (s.speaking) return s.cancel();
    const u = new SpeechSynthesisUtterance(words);
    u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    u.rate = 0.9;
    const voice = s.getVoices().find((v) => v.lang === u.lang);
    if (voice) u.voice = voice;
    s.speak(u);
  };
  const listenButton = (words: string) => <button type="button" className="listen-button" onClick={() => speak(words)}><Volume2 size={24} /> {t("Listen", "सुनिए")}</button>;

  const listen = (done: (s: string) => void) => {
    const fail = () => { setListening(false); setNotice(t("Mic did not work. Please type.", "माइक नहीं चला। लिखिए।")); };
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return fail();
    window.speechSynthesis?.cancel();
    const r = new SR();
    r.lang = lang === "hi" ? "hi-IN" : "en-IN";
    r.onresult = (e: any) => done(e.results[0][0].transcript);
    r.onerror = fail;
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  };

  const run = async (job: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setNotice("");
    try { await job(); } catch (e: any) { setNotice(e.message); } finally { setBusy(false); }
  };

  // One entry point for typed and spoken words: a question is answered, anything else becomes a draft.
  const send = (words: string, current: any = draft) => run(async () => {
    setAnswer(null);
    if (!current && QUESTION.test(words)) {
      setAnswer(await api("/ask", { question: words }));
      setText("");
      return;
    }
    try {
      if (current) setDraft(await api(`/drafts/${current.draft_id}/answer`, { text: words }));
      else setDraft(await api("/orders/parse", { text: words }));
      setText("");
    } catch (e: any) {
      if (!e.message.includes("YOU have to give")) throw e;
      setOwe({ person: (words.match(/(\S+)\s+(?:ko|को)(?=\s)/i) || [])[1] || "", amount: (words.match(/\d{2,}/) || [""])[0] });
      setSheet(false); setTab("today");
      setNotice(t("This is money you have to give. Check the red form below and save.", "यह पैसे आपको देने हैं। नीचे लाल फ़ॉर्म जाँचकर सेव करें।"));
    }
  });
  const speakOrder = (current: any = null) => {
    setSheet(true); setNotice(""); setText(""); setAnswer(null); setDraft(current);
    listen((words) => { setText(words); send(words, current); });
  };
  const searchByVoice = () => listen((words) => {
    if (QUESTION.test(words)) { setSheet(true); setDraft(null); setText(words); send(words, null); }
    else setSearch(words.replace(/[.।?]+$/, ""));
  });
  const closeSheet = () => { window.speechSynthesis?.cancel(); setSheet(false); setNotice(""); load().catch(() => {}); };
  const confirm = () => run(async () => { await api(`/drafts/${draft.draft_id}/confirm`, {}); setSheet(false); await load(); setNotice(t("Saved", "सेव हो गया")); });
  const discard = (id: number) => run(async () => { await api(`/drafts/${id}/cancel`, {}); setDraft(null); setSheet(false); await load(); });
  const paid = (name: string, balance: number) => {
    const amount = Number(window.prompt(t(`How much did ${name} pay?`, `${name} ने कितने पैसे दिए?`), String(balance)));
    if (amount > 0) run(async () => { await api("/payments", { customer_name: name, amount }); await load(); });
  };
  const reminder = (name: string, language = lang === "hi" ? "hindi" : "english") => run(async () => {
    const r = await api("/reminders/draft", { customer_name: name, language });
    setRemind({ name, language, message: r.message, phone: stored("phone:" + name) });
  });
  const sendTo = (kind: "wa" | "sms") => {
    if (!/^[6-9]\d{9}$/.test(remind.phone)) return window.alert(t("Enter a 10 digit mobile number.", "10 अंकों का मोबाइल नंबर लिखें।"));
    localStorage.setItem("phone:" + remind.name, remind.phone);
    const m = encodeURIComponent(remind.message);
    if (kind === "wa") window.open(`https://wa.me/91${remind.phone}?text=${m}`, "_blank");
    else window.location.href = `sms:+91${remind.phone}?&body=${m}`;
  };
  const call = (name: string) => {
    const phone = stored("phone:" + name) || window.prompt(t("Customer mobile number", "ग्राहक का मोबाइल नंबर")) || "";
    if (/^[6-9]\d{9}$/.test(phone)) { localStorage.setItem("phone:" + name, phone); window.location.href = `tel:+91${phone}`; }
  };
  const saveProfile = (e: any) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => { setProfile(await api("/profile", body, "PUT")); setEditing(false); setNotice(t("Profile saved", "प्रोफ़ाइल सेव हो गई")); });
  };

  const get = data.money_due.reduce((s: number, c: any) => s + c.total_balance, 0);
  const give = debts.reduce((s, d) => s + d.amount, 0);
  const match = (n: string) => n.toLowerCase().includes(search.trim().toLowerCase());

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
    o.lines.forEach((l: any) => { const name = l.name.trim().toLowerCase(); sold[name] = (sold[name] || 0) + l.quantity; });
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
      <div className="avatar">{name.slice(0, 2).toUpperCase()}</div>
      <div className="customer-main"><div className="customer-name-row"><h3>{direction === "give" ? name : <button type="button" className="name-link" onClick={() => setLedger(name)}>{name}</button>}</h3><span className={`direction-pill direction-pill--${direction === "give" ? "give" : "get"}`}>{direction === "get" ? t("Money to get", "पैसे लेने हैं") : direction === "give" ? t("Money to give", "पैसे देने हैं") : t("Give to customer", "सामान देना है")}</span></div><p className="customer-order">{line}</p></div>
      <div className="customer-balance"><span>{direction === "give" ? t("You owe", "आप देंगे") : t("Balance", "बकाया")}</span><strong>{money(amount)}</strong></div>
      <div className="customer-actions">{actions}</div>
    </article>
  );
  const getCards = data.money_due.filter((c: any) => match(c.customer_name)).map((c: any) => card("g" + c.customer_name, c.customer_name, "get",
    history.filter((h) => h.customer === c.customer_name && h.balance > 0).map((h) => h.items).join(", "), c.total_balance,
    <><button className="action-button action-button--remind" onClick={() => reminder(c.customer_name)}><BellRing size={20} /> {t("Send SMS / WhatsApp", "SMS / WhatsApp भेजें")}</button><button className="action-button action-button--call" onClick={() => call(c.customer_name)}><Phone size={20} /> {t("Call", "कॉल")}</button><button className="action-button action-button--paid" onClick={() => paid(c.customer_name, c.total_balance)}><Check size={20} /> {t("Got paid", "पैसे मिले")}</button></>));
  const deliverCards = data.to_deliver.filter((o: any) => match(o.customer_name)).map((o: any) => card("d" + o.id, o.customer_name, "deliver",
    items(o) + (o.due_date ? ` • ${new Date(o.due_date + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""), o.balance,
    <button className="action-button action-button--paid" onClick={() => run(async () => { await api(`/orders/${o.id}/deliver`, {}); await load(); })}><Check size={20} /> {t("Delivered", "दे दिया")}</button>));
  const giveCards = debts.filter((d) => match(d.person)).map((d) => card("o" + d.id, d.person, "give", "", d.amount,
    <button className="action-button action-button--paid" onClick={() => run(async () => { await api(`/debts/${d.id}/paid`, {}); await load(); })}><Check size={20} /> {t("I paid", "मैंने दे दिए")}</button>));
  const list = (title: string, cards: any[], empty: string) => <><section className="section-heading"><h2>{title}</h2></section><section className="customer-list">{cards.length ? cards : <p>{search ? t("No match.", "कोई नाम नहीं मिला।") : empty}</p>}</section></>;

  const searchBar = <div className="search-field"><Search size={24} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search a name", "नाम खोजें")} aria-label={t("Search a name", "नाम खोजें")} />{search && <button className="icon-button" aria-label="Clear" onClick={() => setSearch("")}><X size={20} /></button>}<button className="search-voice" onClick={searchByVoice}><Mic size={24} /> {t("Speak", "बोलिए")}</button></div>;

  const nav: [string, string, any][] = [["today", t("Today", "आज"), LayoutDashboard], ["customers", t("Customers", "ग्राहक"), UserRound], ["history", t("History", "हिसाब"), Clock3], ["business", t("My business", "मेरा काम"), WalletCards], ["schemes", t("Schemes", "योजनाएँ"), ShieldCheck], ["profile", t("Profile", "प्रोफ़ाइल"), Store]];
  const navButton = (key: string, active: string) => { const [k, label, Icon] = nav.find((n) => n[0] === key)!; return <button key={k} className={tab === k ? active : ""} onClick={() => setTab(k)}><Icon size={24} /><span>{label}</span></button>; };
  const heading = (title: string) => <section className="page-heading"><h1>{title}</h1></section>;
  const initials = (profile?.name || "?").split(/\s+/).map((w: string) => w[0]).join("").slice(0, 2).toUpperCase();
  const types: Record<string, string> = { baker: t("Home baker", "बेकर"), tailor: t("Tailor", "दर्ज़ी"), tiffin: t("Tiffin service", "टिफ़िन"), other: t("Other work", "अन्य काम") };
  const event = (what: string) => what.replace("Order saved", t("Order saved", "ऑर्डर सेव हुआ")).replace("Received", t("Received", "पैसे मिले")).replace("Delivered", t("Delivered", "सामान दिया"));
  const orderBox = (o: any, i: number) => <article className="li-box" key={i}><h3>{o.customer}</h3><p>{o.items} • {t("Total", "कुल")} {money(o.total)} • {t("Balance", "बकाया")} {money(o.balance)}</p>{o.events.map((e: any, j: number) => <small key={j}>{new Date(e.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} : {event(e.what)}</small>)}</article>;

  const readBack = draft && ((lang === "hi" ? draft.read_back_hi : draft.read_back_en) || (lang === "hi" ? draft.next_question?.text_hi : draft.next_question?.text_en));
  const reply = answer && (lang === "hi" ? answer.answer_hi : answer.answer_en);

  return (
    <div className="app-shell">
      <aside className="side-rail">
        <a className="brand-lockup" href="/"><div className="brand-mark">L<span>✓</span></div><div><div className="brand-name">ListIt</div><div className="brand-hindi">लिस्टइट</div></div></a>
        <nav className="rail-nav">{nav.map(([k]) => <span key={k} className="rail-slot">{navButton(k, "rail-nav-item--active")}</span>)}</nav>
        <div className="rail-bottom">
          <div className="rail-note"><ShieldCheck size={20} /><span>{t("Nothing is saved without your yes.", "आपकी हाँ के बिना कुछ सेव नहीं होता।")}</span></div>
          <button className="profile-mini" onClick={() => setTab("profile")}><div className="avatar">{initials}</div><div><strong>{profile?.name || t("Your profile", "आपकी प्रोफ़ाइल")}</strong><span>{profile ? profile.business_name || types[profile.business_type] : t("Tap to complete", "भरने के लिए दबाएँ")}</span></div></button>
        </div>
      </aside>
      <main className="main-content">
        <header className="top-bar top"><a className="mobile-brand" href="/">ListIt</a><div className="top-bar-actions"><div className="language-switch"><button className={lang === "en" ? "language-active" : ""} onClick={() => setLang("en")}>EN</button><button className={lang === "hi" ? "language-active" : ""} onClick={() => setLang("hi")}>हिं</button></div><button className="avatar avatar-button" aria-label={t("Profile", "प्रोफ़ाइल")} onClick={() => setTab("profile")}>{initials}</button></div></header>
        <div className="content-wrap">
          {notice && !sheet && <p className="li-notice" role="alert">{notice}</p>}
          {loaded && !profile && tab !== "profile" && <button className="li-notice" onClick={() => setTab("profile")}>{t("Complete your profile", "अपनी प्रोफ़ाइल पूरी करें")}</button>}
          {tab === "today" && <>
            <section className="welcome-row"><div><h1>{t("Namaste", "नमस्ते")}{profile ? `, ${profile.name}` : ""}</h1><p className="subheading">{t("Your orders and money, in one place.", "आपके ऑर्डर और पैसे, एक जगह।")}</p></div></section>
            {searchBar}
            <section className="mic-hero"><button className={`mic-hero-button ${listening ? "is-listening" : ""}`} onClick={() => speakOrder()}><Mic size={64} /></button><h2>{listening ? t("Listening…", "सुन रहे हैं…") : t("Press and speak", "दबाइए और बोलिए")}</h2><p>{t("Say an order, or ask “Kiska paisa baaki hai?”", "ऑर्डर बोलिए, या पूछिए “किसका पैसा बाकी है?”")}</p><button className="type-link" onClick={() => { setSheet(true); setDraft(null); setAnswer(null); setText(""); setNotice(""); }}>{t("Or type instead", "या लिखिए")}</button></section>
            <section className="totals-grid"><article className="total-card total-card--get"><span className="total-label">{t("You will get", "आपको मिलेंगे")}</span><div className="total-amount">{money(get)}</div></article><article className="total-card total-card--give"><span className="total-label">{t("You will give", "आपको देने हैं")}</span><div className="total-amount">{money(give)}</div></article></section>
            {receivedChart()}
            {data.please_confirm.length > 0 && <section className="section-heading"><h2>{t("Please confirm", "पक्का कीजिए")}</h2></section>}
            {data.please_confirm.map((d: any) => <div className="li-row" key={d.draft_id}><span>{(lang === "hi" ? d.read_back_hi : d.read_back_en) || d.original_text}</span><button onClick={() => { setDraft(d); setText(""); setAnswer(null); setSheet(true); }}>{t("Check", "जाँचें")}</button><button onClick={() => discard(d.draft_id)}>{t("Discard", "हटाएँ")}</button></div>)}
            {list(t("Get money", "पैसे लेने हैं"), getCards, t("Nothing pending.", "कुछ बाकी नहीं।"))}
            {list(t("Give to customer", "ग्राहक को देना है"), deliverCards, t("Nothing to deliver.", "देने को कुछ नहीं।"))}
            {list(t("Give money", "पैसे देने हैं"), giveCards, t("You owe nothing.", "आपको किसी को पैसे नहीं देने।"))}
            <form className="li-row owe-form" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/debts", { person: owe.person, amount: Number(owe.amount) }); setOwe({ person: "", amount: "" }); await load(); }); }}><input required placeholder={t("Whom to pay?", "किसको देना है?")} value={owe.person} onChange={(e) => setOwe({ ...owe, person: e.target.value })} /><input required type="number" min="1" placeholder="₹" value={owe.amount} onChange={(e) => setOwe({ ...owe, amount: e.target.value })} /><button>{t("Save", "सेव करें")}</button></form>
          </>}
          {tab === "customers" && <>{heading(t("Customers", "ग्राहक"))}{searchBar}<p>{t("Press a name to see everything about that customer.", "किसी ग्राहक का पूरा हिसाब देखने के लिए नाम दबाइए।")}</p><section className="customer-list">{[...new Set(history.map((o) => o.customer as string))].filter(match).map((name) => { const theirs = history.filter((o) => o.customer === name); return <button className="li-box person-row" key={name} onClick={() => setLedger(name)}><h3>{name}</h3><span>{theirs.length} {t("orders", "ऑर्डर")} • {t("Balance", "बकाया")} {money(theirs.reduce((s, o) => s + o.balance, 0))}</span></button>; })}{!history.length && <p>{t("No customers yet.", "अभी कोई ग्राहक नहीं।")}</p>}</section></>}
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
            {profile && !editing ? <div className="li-box">
              {([[t("Your name", "आपका नाम"), profile.name], [t("Business name", "दुकान का नाम"), profile.business_name], [t("Mobile", "मोबाइल"), profile.phone], [t("State", "राज्य"), profile.state], [t("Type of work", "काम का प्रकार"), types[profile.business_type]]]).map(([k, v]) => <p key={k}>{k}: <strong>{v || t("Not added", "नहीं भरा")}</strong></p>)}
              <button className="primary-button" onClick={() => setEditing(true)}>{t("Edit", "बदलें")}</button></div>
            : <form className="li-box" onSubmit={saveProfile}>
              {([["name", t("Your name", "आपका नाम")], ["business_name", t("Business name", "दुकान का नाम")], ["phone", t("Mobile (optional)", "मोबाइल (वैकल्पिक)")], ["state", t("State", "राज्य")]] as const).map(([k, label]) => <label key={k}>{label}<input name={k} defaultValue={profile?.[k] || ""} required={k === "name" || k === "state"} pattern={k === "phone" ? "[6-9][0-9]{9}" : undefined} /></label>)}
              <label>{t("Type of work", "काम का प्रकार")}<select name="business_type" defaultValue={profile?.business_type || "other"}>{Object.entries(types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <button className="primary-button">{t("Save", "सेव करें")}</button></form>}</>}
        </div>
      </main>
      {tab !== "today" && <button className="floating-mic" onClick={() => speakOrder()}><Mic size={30} /><span>{t("Speak an order", "ऑर्डर बोलिए")}</span></button>}
      <nav className="bottom-tabs">{navButton("today", "bottom-tab--active")}{navButton("history", "bottom-tab--active")}<button className="tab-mic" onClick={() => speakOrder()}><Mic size={34} /><span>{t("Speak", "बोलिए")}</span></button>{navButton("business", "bottom-tab--active")}{navButton("schemes", "bottom-tab--active")}</nav>

      {ledger && <div className="modal-backdrop"><section className="capture-sheet" role="dialog">
        <div className="sheet-header"><h2>{ledger}</h2><button className="icon-button" aria-label="Close" onClick={() => setLedger("")}><X size={24} /></button></div>
        {history.filter((o) => o.customer === ledger).map(orderBox)}
      </section></div>}

      {sheet && <div className="modal-backdrop"><section className="capture-sheet" role="dialog">
        <div className="sheet-header"><h2>{listening ? t("Listening…", "सुन रहे हैं…") : t("Say it your way", "अपने तरीके से बोलिए")}</h2><button className="icon-button" aria-label="Close" onClick={closeSheet}><X size={24} /></button></div>
        {notice && <p className="li-notice">{notice}</p>}
        {(readBack || reply) && <div className="li-box"><h3>{readBack || reply}</h3>{listenButton(readBack || reply)}</div>}
        {!draft?.ready_to_confirm && <><div className="capture-input-wrap"><textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Sunita ko do blouse Friday tak, 300 baaki" /><button className={`voice-button ${listening ? "is-listening" : ""}`} onClick={() => speakOrder(draft)}><Mic size={28} /><span>{t("Speak", "बोलिए")}</span></button></div><button className="primary-button" disabled={!text.trim() || busy} onClick={() => send(text)}>{busy ? "…" : t("Make a note", "नोट बनाएँ")}</button></>}
        {draft?.ready_to_confirm && <div className="sheet-footer"><button className="secondary-button" onClick={() => discard(draft.draft_id)}>{t("Discard", "हटाएँ")}</button><button className="primary-button" disabled={busy} onClick={confirm}>{t("Yes, save it", "हाँ, सेव करें")}</button></div>}
      </section></div>}

      {remind && <div className="modal-backdrop"><section className="capture-sheet" role="dialog">
        <div className="sheet-header"><h2>{t("Send reminder", "याद दिलाएँ")}</h2><button className="icon-button" aria-label="Close" onClick={() => setRemind(null)}><X size={24} /></button></div>
        <div className="li-row"><select value={remind.language} onChange={(e) => reminder(remind.name, e.target.value)}><option value="hindi">हिंदी</option><option value="hinglish">Hinglish</option><option value="english">English</option></select><input type="tel" maxLength={10} placeholder={t("Customer mobile", "ग्राहक का मोबाइल")} value={remind.phone} onChange={(e) => setRemind({ ...remind, phone: e.target.value })} /></div>
        <textarea className="li-message" value={remind.message} onChange={(e) => setRemind({ ...remind, message: e.target.value })} />
        <div className="li-row send-row"><button className="send-wa" onClick={() => sendTo("wa")}>{t("Send on WhatsApp", "WhatsApp पर भेजें")}</button><button className="send-sms" onClick={() => sendTo("sms")}>{t("Send SMS", "SMS भेजें")}</button></div>
        <p className="small-note">{t("Your phone opens with the message ready. You press send.", "आपके फ़ोन में संदेश तैयार खुलेगा। भेजें आप दबाएँगी।")}</p>
      </section></div>}
    </div>
  );
}
