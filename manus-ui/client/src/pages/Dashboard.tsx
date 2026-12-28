import { useCallback, useEffect, useState } from "react";
import { BellRing, Check, Clock3, LayoutDashboard, Mic, Phone, ShieldCheck, Store, UserRound, WalletCards, X } from "lucide-react";

const api = async (url: string, body?: unknown, method = body ? "POST" : "GET") => {
  const r = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(typeof data?.detail === "string" ? data.detail : "Something went wrong. Please try again.");
  return data;
};
const money = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const items = (o: any) => (o.items || []).map((i: any) => `${i.quantity} × ${i.name}`).join(", ");
const stored = (k: string) => localStorage.getItem(k) || "";
const listen = (lang: string, done: (s: string) => void, fail: () => void) => {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SR) return fail();
  const r = new SR();
  r.lang = lang === "hi" ? "hi-IN" : "en-IN";
  r.onresult = (e: any) => done(e.results[0][0].transcript);
  r.onerror = fail;
  r.start();
};
const SCHEMES = [
  ["PM Vishwakarma", "tailor", "Support and loans for listed trades, including tailors.", "दर्ज़ी समेत तय कामों के लिए सहायता और ऋण।", "https://pmvishwakarma.gov.in/"],
  ["PMFME", "baker tiffin", "Credit-linked subsidy for micro food processing units.", "छोटे खाद्य प्रसंस्करण काम के लिए सब्सिडी।", "https://pmfme.mofpi.gov.in/"],
  ["PMEGP", "baker tailor tiffin other", "Subsidised loan for a new micro unit.", "नए छोटे काम के लिए सब्सिडी वाला ऋण।", "https://www.kviconline.gov.in/pmegpeportal/jsp/pmegponline.jsp"],
  ["Udyam Registration", "baker tailor tiffin other", "Register your small business.", "अपना छोटा कारोबार पंजीकृत करें।", "https://udyamregistration.gov.in/"],
  ["PM Mudra", "baker tailor tiffin other", "Small business loans through banks.", "बैंकों से छोटे कारोबार के ऋण।", "https://www.mudra.org.in/"],
];

export default function Dashboard() {
  const [lang, setLang] = useState(stored("lang") === "hi" ? "hi" : "en");
  const t = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const [tab, setTab] = useState("today");
  const [data, setData] = useState<any>({ to_deliver: [], money_due: [], please_confirm: [] });
  const [debts, setDebts] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState("");
  const [sheet, setSheet] = useState(false);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [owe, setOwe] = useState({ person: "", amount: "" });
  const [remind, setRemind] = useState<any>(null);

  const load = useCallback(async () => {
    const [d, o, h, p] = await Promise.all([api("/dashboard"), api("/debts"), api("/history"), api("/profile")]);
    setData(d); setDebts(o); setHistory(h); setProfile(p); setLoaded(true);
  }, []);
  useEffect(() => { load().catch((e) => setNotice(e.message)); }, [load]);
  useEffect(() => { localStorage.setItem("lang", lang); document.documentElement.lang = lang; }, [lang]);

  const run = async (job: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setNotice("");
    try { await job(); } catch (e: any) { setNotice(e.message); } finally { setBusy(false); }
  };
  const openSheet = () => { setText(""); setDraft(null); setNotice(""); setSheet(true); };
  const send = () => run(async () => {
    try {
      if (draft) setDraft(await api(`/drafts/${draft.draft_id}/answer`, { text }));
      else setDraft(await api("/orders/parse", { text }));
      setText("");
    } catch (e: any) {
      if (!e.message.includes("YOU have to give")) throw e;
      setOwe({ person: (text.match(/(\S+)\s+(?:ko|को)(?=\s)/i) || [])[1] || "", amount: (text.match(/\d{2,}/) || [""])[0] });
      setSheet(false); setTab("today");
      setNotice(t("This is money you have to give. Check it below and save.", "यह पैसे आपको देने हैं। नीचे जाँचकर सेव करें।"));
    }
  });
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
    window.open(kind === "wa" ? `https://wa.me/91${remind.phone}?text=${m}` : `sms:+91${remind.phone}?&body=${m}`, "_blank");
  };
  const call = (name: string) => {
    const phone = stored("phone:" + name) || window.prompt(t("Customer mobile number", "ग्राहक का मोबाइल नंबर")) || "";
    if (/^[6-9]\d{9}$/.test(phone)) { localStorage.setItem("phone:" + name, phone); window.location.href = `tel:+91${phone}`; }
  };
  const saveProfile = (e: any) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => { setProfile(await api("/profile", body, "PUT")); setNotice(t("Profile saved", "प्रोफ़ाइल सेव हो गई")); });
  };

  const get = data.money_due.reduce((s: number, c: any) => s + c.total_balance, 0);
  const give = debts.reduce((s, d) => s + d.amount, 0);
  const match = (n: string) => n.toLowerCase().includes(search.toLowerCase());
  const months: Record<string, number> = {};
  const sold: Record<string, number> = {};
  history.forEach((o) => {
    o.events.forEach((e: any) => { const m = e.what.match(/^Received ₹(\d+)/); if (m) { const k = new Date(e.at).toLocaleString("en-IN", { month: "short", year: "2-digit" }); months[k] = (months[k] || 0) + +m[1]; } });
    String(o.items).split(", ").forEach((p) => { const m = p.match(/^(.*) ×(\d+)$/); if (m) sold[m[1]] = (sold[m[1]] || 0) + +m[2]; });
  });
  const bars = (rows: [string, number][], show: (n: number) => string) => {
    const max = Math.max(1, ...rows.map((r) => r[1]));
    return rows.length ? rows.map(([k, v]) => <div className="li-bar" key={k}><span>{k}</span><i style={{ width: `${(v / max) * 55}%` }} /><b>{show(v)}</b></div>) : <p>{t("No data yet.", "अभी कोई जानकारी नहीं।")}</p>;
  };
  const card = (key: string, name: string, direction: "get" | "give" | "deliver", line: string, amount: number, actions: any) => (
    <article className="customer-card" key={key}>
      <div className="avatar">{name.slice(0, 2).toUpperCase()}</div>
      <div className="customer-main"><div className="customer-name-row"><h3>{name}</h3><span className={`direction-pill direction-pill--${direction === "give" ? "give" : "get"}`}>{direction === "get" ? t("Money to get", "पैसे लेने हैं") : direction === "give" ? t("Money to give", "पैसे देने हैं") : t("Give to customer", "सामान देना है")}</span></div><p className="customer-order">{line}</p></div>
      <div className="customer-balance"><span>{direction === "give" ? t("You owe", "आप देंगे") : t("Balance", "बकाया")}</span><strong>{money(amount)}</strong></div>
      <div className="customer-actions">{actions}</div>
    </article>
  );
  const getCards = data.money_due.filter((c: any) => match(c.customer_name)).map((c: any) => card("g" + c.customer_name, c.customer_name, "get",
    history.filter((h) => h.customer === c.customer_name && h.balance > 0).map((h) => h.items).join(", "), c.total_balance,
    <><button className="action-button action-button--call" onClick={() => call(c.customer_name)}><Phone size={18} /> {t("Call", "कॉल")}</button><button className="action-button action-button--remind" onClick={() => reminder(c.customer_name)}><BellRing size={18} /> {t("Remind", "याद दिलाएँ")}</button><button className="action-button action-button--paid" onClick={() => paid(c.customer_name, c.total_balance)}><Check size={18} /> {t("Got paid", "पैसे मिले")}</button></>));
  const deliverCards = data.to_deliver.filter((o: any) => match(o.customer_name)).map((o: any) => card("d" + o.id, o.customer_name, "deliver",
    items(o) + (o.due_date ? ` • ${o.due_date}` : ""), o.balance,
    <button className="action-button action-button--paid" onClick={() => run(async () => { await api(`/orders/${o.id}/deliver`, {}); await load(); })}><Check size={18} /> {t("Delivered", "दे दिया")}</button>));
  const giveCards = debts.filter((d) => match(d.person)).map((d) => card("o" + d.id, d.person, "give", "", d.amount,
    <button className="action-button action-button--paid" onClick={() => run(async () => { await api(`/debts/${d.id}/paid`, {}); await load(); })}><Check size={18} /> {t("I paid", "मैंने दे दिए")}</button>));

  const nav: [string, string, any][] = [["today", t("Today", "आज"), LayoutDashboard], ["customers", t("Customers", "ग्राहक"), UserRound], ["history", t("History", "हिसाब"), Clock3], ["business", t("My business", "मेरा काम"), WalletCards], ["schemes", t("Schemes", "योजनाएँ"), ShieldCheck], ["profile", t("Profile", "प्रोफ़ाइल"), Store]];
  const heading = (title: string) => <section className="page-heading"><h1>{title}</h1></section>;

  return (
    <div className="app-shell">
      <aside className="side-rail">
        <a className="brand-lockup" href="/"><div className="brand-mark">L<span>✓</span></div><div><div className="brand-name">ListIt</div><div className="brand-hindi">लिस्टइट</div></div></a>
        <nav className="rail-nav">{nav.map(([k, label, Icon]) => <button key={k} className={`rail-nav-item ${tab === k ? "rail-nav-item--active" : ""}`} onClick={() => setTab(k)}><Icon size={22} /><span>{label}</span></button>)}</nav>
      </aside>
      <main className="main-content">
        <header className="top-bar top"><div className="mobile-brand"><span>ListIt</span></div><div className="top-bar-actions"><div className="language-switch"><button className={lang === "en" ? "language-active" : ""} onClick={() => setLang("en")}>EN</button><button className={lang === "hi" ? "language-active" : ""} onClick={() => setLang("hi")}>हिं</button></div></div></header>
        <div className="content-wrap">
          {notice && <p className="li-notice" role="alert">{notice}</p>}
          {loaded && !profile && tab !== "profile" && <button className="li-notice" onClick={() => setTab("profile")}>{t("Complete your profile", "अपनी प्रोफ़ाइल पूरी करें")}</button>}
          {tab === "today" && <>
            <section className="welcome-row"><div><h1>{t("Namaste", "नमस्ते")}{profile ? `, ${profile.name}` : ""}</h1><p className="subheading">{t("Your orders and money, in one place.", "आपके ऑर्डर और पैसे, एक जगह।")}</p></div></section>
            <section className="totals-grid"><article className="total-card total-card--get"><span className="total-label">{t("You will get", "आपको मिलेंगे")}</span><div className="total-amount">{money(get)}</div></article><article className="total-card total-card--give"><span className="total-label">{t("You will give", "आपको देने हैं")}</span><div className="total-amount">{money(give)}</div></article></section>
            {data.please_confirm.length > 0 && <section className="section-heading"><h2>{t("Please confirm", "पक्का कीजिए")}</h2></section>}
            {data.please_confirm.map((d: any) => <div className="li-row" key={d.draft_id}><span>{(lang === "hi" ? d.read_back_hi : d.read_back_en) || d.original_text}</span><button onClick={() => { setDraft(d); setText(""); setSheet(true); }}>{t("Check", "जाँचें")}</button><button onClick={() => discard(d.draft_id)}>{t("Discard", "हटाएँ")}</button></div>)}
            <section className="section-heading"><h2>{t("Get money", "पैसे लेने हैं")}</h2></section><section className="customer-list">{getCards.length ? getCards : <p>{t("Nothing pending.", "कुछ बाकी नहीं।")}</p>}</section>
            <section className="section-heading"><h2>{t("Give to customer", "ग्राहक को देना है")}</h2></section><section className="customer-list">{deliverCards.length ? deliverCards : <p>{t("Nothing to deliver.", "देने को कुछ नहीं।")}</p>}</section>
            <section className="section-heading"><h2>{t("Give money", "पैसे देने हैं")}</h2></section><section className="customer-list">{giveCards}</section>
            <form className="li-row" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/debts", { person: owe.person, amount: Number(owe.amount) }); setOwe({ person: "", amount: "" }); await load(); }); }}><input required placeholder={t("Whom?", "किसको?")} value={owe.person} onChange={(e) => setOwe({ ...owe, person: e.target.value })} /><input required type="number" min="1" placeholder="₹" value={owe.amount} onChange={(e) => setOwe({ ...owe, amount: e.target.value })} /><button>{t("Save", "सेव करें")}</button></form>
          </>}
          {tab === "customers" && <>{heading(t("Customers", "ग्राहक"))}<div className="search-field"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search a name", "नाम खोजें")} /><button className="search-voice" onClick={() => listen(lang, setSearch, () => setNotice(t("Please type the name.", "नाम लिखिए।")))}><Mic size={20} /></button></div><section className="customer-list">{getCards}{deliverCards}{giveCards}</section></>}
          {tab === "history" && <>{heading(t("History", "पुराना हिसाब"))}{history.map((o, i) => <article className="li-box" key={i}><h3>{o.customer}</h3><p>{o.items} • {t("Total", "कुल")} {money(o.total)} • {t("Balance", "बकाया")} {money(o.balance)}</p>{o.events.map((e: any, j: number) => <small key={j}>{new Date(e.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} : {e.what}</small>)}</article>)}{!history.length && <p>{t("No orders yet.", "अभी कोई ऑर्डर नहीं।")}</p>}</>}
          {tab === "business" && <>{heading(t("My business", "मेरा काम"))}<div className="li-box"><h3>{t(`${money(get)} is still to come.`, `${money(get)} अभी आने बाकी हैं।`)}</h3></div><div className="li-box"><h3>{t("Money received by month", "हर महीने मिले पैसे")}</h3>{bars(Object.entries(months).reverse(), money)}</div><div className="li-box"><h3>{t("Ordered most", "सबसे ज़्यादा ऑर्डर")}</h3>{bars(Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 5), String)}</div></>}
          {tab === "schemes" && <>{heading(t("Schemes", "योजनाएँ"))}<p>{t("You may be eligible. Check on the official site.", "आप पात्र हो सकते हैं। सरकारी वेबसाइट पर जाँचें।")}</p>{SCHEMES.filter((s) => s[1].includes(profile?.business_type || "other")).map((s) => <a className="li-box" key={s[0]} href={s[4]} target="_blank" rel="noopener"><h3>{s[0]}</h3><p>{t(s[2], s[3])}</p></a>)}</>}
          {tab === "profile" && loaded && <>{heading(t("Profile", "प्रोफ़ाइल"))}<form className="li-box" onSubmit={saveProfile}>
            {([["name", t("Your name", "आपका नाम")], ["business_name", t("Business name", "दुकान का नाम")], ["phone", t("Mobile (optional)", "मोबाइल (वैकल्पिक)")], ["state", t("State", "राज्य")]] as const).map(([k, label]) => <label key={k}>{label}<input name={k} defaultValue={profile?.[k] || ""} required={k === "name" || k === "state"} pattern={k === "phone" ? "[6-9][0-9]{9}" : undefined} /></label>)}
            <label>{t("Type of work", "काम का प्रकार")}<select name="business_type" defaultValue={profile?.business_type || "other"}><option value="baker">{t("Home baker", "बेकर")}</option><option value="tailor">{t("Tailor", "दर्ज़ी")}</option><option value="tiffin">{t("Tiffin service", "टिफ़िन")}</option><option value="other">{t("Other", "अन्य")}</option></select></label>
            <button className="primary-button">{t("Save", "सेव करें")}</button></form><div id="signout" /></>}
        </div>
        <button className="floating-mic" onClick={openSheet}><Mic size={28} /><span>{t("Speak an order", "ऑर्डर बोलिए")}</span></button>
      </main>
      <nav className="bottom-tabs">{nav.map(([k, label, Icon]) => <button key={k} className={tab === k ? "bottom-tab--active" : ""} onClick={() => setTab(k)}><Icon size={22} /><span>{label}</span></button>)}</nav>

      {sheet && <div className="modal-backdrop"><section className="capture-sheet" role="dialog">
        <div className="sheet-header"><h2>{t("Say it your way", "अपने तरीके से बोलिए")}</h2><button className="icon-button" aria-label="Close" onClick={() => { setSheet(false); load(); }}><X size={22} /></button></div>
        {notice && <p className="li-notice">{notice}</p>}
        {draft && <div className="li-box"><h3>{(lang === "hi" ? draft.read_back_hi : draft.read_back_en) || (lang === "hi" ? draft.next_question?.text_hi : draft.next_question?.text_en)}</h3></div>}
        {!draft?.ready_to_confirm && <><div className="capture-input-wrap"><textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Sunita ko do blouse Friday tak, 300 baaki" /><button className="voice-button" onClick={() => listen(lang, setText, () => setNotice(t("Mic did not work. Please type.", "माइक नहीं चला। लिखिए।")))}><Mic size={24} /><span>{t("Speak", "बोलिए")}</span></button></div><button className="primary-button" disabled={!text.trim() || busy} onClick={send}>{busy ? "…" : t("Make a note", "नोट बनाएँ")}</button></>}
        {draft?.ready_to_confirm && <div className="sheet-footer"><button className="secondary-button" onClick={() => discard(draft.draft_id)}>{t("Discard", "हटाएँ")}</button><button className="primary-button" disabled={busy} onClick={confirm}>{t("Yes, save it", "हाँ, सेव करें")}</button></div>}
      </section></div>}

      {remind && <div className="modal-backdrop"><section className="capture-sheet" role="dialog">
        <div className="sheet-header"><h2>{t("Reminder", "याद दिलाएँ")}</h2><button className="icon-button" aria-label="Close" onClick={() => setRemind(null)}><X size={22} /></button></div>
        <div className="li-row"><select value={remind.language} onChange={(e) => reminder(remind.name, e.target.value)}><option value="hindi">हिंदी</option><option value="hinglish">Hinglish</option><option value="english">English</option></select><input type="tel" maxLength={10} placeholder={t("Customer mobile", "ग्राहक का मोबाइल")} value={remind.phone} onChange={(e) => setRemind({ ...remind, phone: e.target.value })} /></div>
        <textarea className="li-message" value={remind.message} onChange={(e) => setRemind({ ...remind, message: e.target.value })} />
        <div className="li-row"><button onClick={() => sendTo("wa")}>WhatsApp</button><button onClick={() => sendTo("sms")}>SMS</button></div>
      </section></div>}
    </div>
  );
}
