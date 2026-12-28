import Dashboard from "./Dashboard";
import {
  ArrowUpRight,
  BellRing,
  CalendarDays,
  Check,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  HandCoins,
  LayoutDashboard,
  Mic,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Store,
  UserRound,
  WalletCards,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";

type Language = "en" | "hi";
type Tab = "today" | "customers" | "business" | "schemes" | "profile";
type Direction = "get" | "give";

type Customer = {
  id: number;
  name: string;
  initials: string;
  order: string;
  balance: number;
  direction: Direction;
  due: string;
  status: string;
  tone: string;
};

type OrderDraft = {
  customer: string;
  item: string;
  quantity: number;
  total: number;
  paid: number;
  balance: number;
  due: string;
};

const initialCustomers: Customer[] = [
  { id: 1, name: "Sunita Sharma", initials: "SS", order: "2 cotton blouses", balance: 300, direction: "get", due: "Friday", status: "Delivery due soon", tone: "terracotta" },
  { id: 2, name: "Ramesh Kumar", initials: "RK", order: "4 lunch boxes", balance: 840, direction: "get", due: "Today", status: "Ready to deliver", tone: "sage" },
  { id: 3, name: "Kunal Verma", initials: "KV", order: "Thread & buttons", balance: 500, direction: "give", due: "Monday", status: "Payment to make", tone: "plum" },
];

const formatMoney = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

const calculateBalance = (total: number, paid: number) => Math.max(total - paid, 0);

const getTotal = (customers: Customer[]) => customers.filter((customer) => customer.direction === "get").reduce((sum, customer) => sum + customer.balance, 0);
const giveTotal = (customers: Customer[]) => customers.filter((customer) => customer.direction === "give").reduce((sum, customer) => sum + customer.balance, 0);

const copy = {
  en: {
    today: "Today",
    greeting: "Good morning, Meena",
    subGreeting: "Here is what needs your attention.",
    willGet: "You will get",
    willGive: "You will give",
    customers: "Customers",
    business: "My business",
    schemes: "Schemes",
    profile: "Profile",
    addOrder: "Add an order",
    search: "Search customers",
    seeAll: "See all",
    remind: "Remind",
    call: "Call",
    gotPaid: "Got paid",
    due: "Due",
    privacy: "Your information stays yours. Nothing is saved or sent until you say yes.",
  },
  hi: {
    today: "आज",
    greeting: "सुप्रभात, मीना",
    subGreeting: "आज का ज़रूरी काम यहाँ है।",
    willGet: "मुझे मिलेंगे",
    willGive: "मुझे देने हैं",
    customers: "ग्राहक",
    business: "मेरा काम",
    schemes: "सरकारी योजनाएँ",
    profile: "प्रोफ़ाइल",
    addOrder: "ऑर्डर जोड़ें",
    search: "ग्राहक खोजें",
    seeAll: "सभी देखें",
    remind: "याद दिलाएँ",
    call: "कॉल",
    gotPaid: "पैसे मिले",
    due: "बाकी",
    privacy: "आपकी जानकारी आपकी है। आपकी हाँ के बिना कुछ सेव या भेजा नहीं जाता।",
  },
};

function DirectionPill({ direction }: { direction: Direction }) {
  return (
    <span className={`direction-pill ${direction === "get" ? "direction-pill--get" : "direction-pill--give"}`}>
      {direction === "get" ? "Money to get" : "Money to give"}
    </span>
  );
}

function NavIcon({ tab }: { tab: Tab }) {
  const props = { size: 20, strokeWidth: 1.8 };
  if (tab === "today") return <LayoutDashboard {...props} />;
  if (tab === "customers") return <UserRound {...props} />;
  if (tab === "business") return <WalletCards {...props} />;
  if (tab === "schemes") return <ShieldCheck {...props} />;
  return <Store {...props} />;
}

export default function Home() {
  if (window.location.pathname === "/app") return <Dashboard />;
  const [showApp, setShowApp] = useState(false);
  const [language, setLanguage] = useState<Language>("en");
  const [activeTab, setActiveTab] = useState<Tab>("today");
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers);
  const [search, setSearch] = useState("");
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureText, setCaptureText] = useState("");
  const [draft, setDraft] = useState<OrderDraft | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [listening, setListening] = useState(false);
  const [searchListening, setSearchListening] = useState(false);

  const t = copy[language];
  const totalToGet = useMemo(() => getTotal(customers), [customers]);
  const totalToGive = useMemo(() => giveTotal(customers), [customers]);
  const filteredCustomers = customers.filter((customer) => customer.name.toLowerCase().includes(search.toLowerCase()) || customer.order.toLowerCase().includes(search.toLowerCase()));

  if (!showApp) return <Landing language={language} setLanguage={setLanguage} onEnter={() => setShowApp(true)} />;

  const openCapture = () => {
    setCaptureOpen(true);
    setDraft(null);
    setCaptureText("");
  };

  const extractDraft = () => {
    const text = captureText.trim();
    if (!text) return;
    const amountMatch = text.match(/(?:₹|rs\.?\s*|inr\s*)?(\d[\d,]*)/i);
    const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, "")) : 300;
    const customerMatch = text.match(/(?:for|ko|to)\s+([a-z]+(?:\s+[a-z]+)?)/i);
    const customer = customerMatch?.[1] ? customerMatch[1].replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Sunita";
    const isGive = /mujhe|i owe|den[ae]|give money|pay/i.test(text) && !/ne mujhe|owes me|milega/i.test(text);
    const item = /blouse/i.test(text) ? "Cotton blouse" : /lunch|tiffin/i.test(text) ? "Lunch box" : "Custom order";
    const total = amount;
    const paid = /paid|advance|baaki|बाकी/i.test(text) ? 0 : 0;
    setDraft({ customer, item, quantity: /do|two|2|दो/i.test(text) ? 2 : 1, total, paid, balance: calculateBalance(total, paid), due: /friday|शुक्रवार/i.test(text) ? "Friday" : "This week" });
  };

  const startVoice = () => {
    const SpeechRecognition = (window as unknown as { SpeechRecognition?: new () => { lang: string; start: () => void; onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void } }).SpeechRecognition;
    if (!SpeechRecognition) {
      setCaptureText("Sunita ko do blouse Friday tak, 300 baaki");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
    setListening(true);
    recognition.onresult = (event) => {
      setCaptureText(event.results[0][0].transcript);
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const startSearchVoice = () => {
    const SpeechRecognition = (window as unknown as { SpeechRecognition?: new () => { lang: string; start: () => void; onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void } }).SpeechRecognition;
    if (!SpeechRecognition) {
      setSearch("Sunita");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
    setSearchListening(true);
    recognition.onresult = (event) => {
      setSearch(event.results[0][0].transcript);
      setSearchListening(false);
    };
    recognition.onend = () => setSearchListening(false);
    recognition.start();
  };

  const confirmDraft = () => {
    if (!draft) return;
    const nextCustomer: Customer = {
      id: Date.now(),
      name: draft.customer,
      initials: draft.customer.slice(0, 2).toUpperCase(),
      order: `${draft.quantity} ${draft.item.toLowerCase()}${draft.quantity > 1 ? "s" : ""}`,
      balance: draft.balance,
      direction: "get",
      due: draft.due,
      status: "New order",
      tone: "gold",
    };
    setCustomers((current) => [nextCustomer, ...current]);
    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      setCaptureOpen(false);
      setDraft(null);
    }, 1300);
  };

  const recordPayment = (customerId: number) => {
    setCustomers((current) => current.filter((customer) => customer.id !== customerId));
  };

  const navItems: Array<{ tab: Tab; label: string }> = [
    { tab: "today", label: t.today },
    { tab: "customers", label: t.customers },
    { tab: "business", label: t.business },
    { tab: "schemes", label: t.schemes },
    { tab: "profile", label: t.profile },
  ];

  return (
    <div className="app-shell">
      <aside className="side-rail" aria-label="Primary navigation">
        <div className="brand-lockup">
          <div className="brand-mark">L<span>✓</span></div>
          <div>
            <div className="brand-name">ListIt</div>
            <div className="brand-hindi">लिस्टइट</div>
          </div>
        </div>
        <div className="rail-rule" />
        <nav className="rail-nav">
          {navItems.map((item) => (
            <button key={item.tab} className={`rail-nav-item ${activeTab === item.tab ? "rail-nav-item--active" : ""}`} onClick={() => setActiveTab(item.tab)}>
              <NavIcon tab={item.tab} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="rail-bottom">
          <div className="rail-note"><ShieldCheck size={18} /><span>Your data stays with you.</span></div>
          <div className="profile-mini"><div className="avatar avatar--small">MR</div><div><strong>Meena R.</strong><span>Home tailoring</span></div><ChevronRight size={17} /></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="top-bar">
          <div className="mobile-brand"><div className="brand-mark">L<span>✓</span></div><span>ListIt</span></div>
          <div className="top-bar-actions">
            <div className="language-switch" role="group" aria-label="Language">
              <button className={language === "en" ? "language-active" : ""} onClick={() => setLanguage("en")}>EN</button>
              <span>/</span>
              <button className={language === "hi" ? "language-active" : ""} onClick={() => setLanguage("hi")}>हिं</button>
            </div>
            <button className="icon-button" aria-label="Notifications"><BellRing size={19} /></button>
            <div className="avatar">MR</div>
          </div>
        </header>

        {activeTab === "today" && (
          <div className="content-wrap">
            <section className="welcome-row">
              <div>
                <p className="eyebrow">MONDAY, 24 JUNE 2024 <span className="eyebrow-dot">•</span> MEENA'S TAILORING</p>
                <h1>{t.greeting}</h1>
                <p className="subheading">{t.subGreeting}</p>
              </div>
              <button className="outline-action" onClick={openCapture}><Plus size={19} /> <span>{t.addOrder}</span></button>
            </section>

            <section className="totals-grid" aria-label="Money totals">
              <article className="total-card total-card--get">
                <div className="total-card-top"><span className="total-label">{t.willGet}</span><CircleDollarSign size={22} /></div>
                <div className="total-amount">{formatMoney(totalToGet)}</div>
                <div className="total-foot"><span>From {customers.filter((customer) => customer.direction === "get").length} customers</span><span className="trend-up"><ArrowUpRight size={16} /> this week</span></div>
              </article>
              <article className="total-card total-card--give">
                <div className="total-card-top"><span className="total-label">{t.willGive}</span><HandCoins size={22} /></div>
                <div className="total-amount">{formatMoney(totalToGive)}</div>
                <div className="total-foot"><span>To {customers.filter((customer) => customer.direction === "give").length} person</span><span className="total-foot-muted">keep it noted</span></div>
              </article>
            </section>

            <section className="section-heading"><div><h2>Needs your attention</h2><p>Small steps, all in one place.</p></div><button className="text-action" onClick={() => setActiveTab("customers")}>{t.seeAll} <ChevronRight size={17} /></button></section>

            <section className="customer-list">
              {filteredCustomers.slice(0, 3).map((customer, index) => (
                <article className="customer-card" key={customer.id} style={{ "--delay": `${index * 70}ms` } as CSSProperties}>
                  <div className={`avatar avatar--${customer.tone}`}>{customer.initials}</div>
                  <div className="customer-main"><div className="customer-name-row"><h3>{customer.name}</h3><DirectionPill direction={customer.direction} /></div><p className="customer-order">{customer.order} <span className="order-dot">•</span> <Clock3 size={14} /> {customer.due}</p><p className={`customer-status ${customer.direction === "give" ? "customer-status--give" : ""}`}>{customer.status}</p></div>
                  <div className="customer-balance"><span>{customer.direction === "get" ? "Balance" : "You owe"}</span><strong>{formatMoney(customer.balance)}</strong></div>
                  <div className="customer-actions"><button className="action-button action-button--call" onClick={() => window.open("tel:", "_self")}><Phone size={16} /> {t.call}</button><button className="action-button action-button--remind"><BellRing size={16} /> {t.remind}</button><button className="action-button action-button--paid" onClick={() => recordPayment(customer.id)}><Check size={16} /> {t.gotPaid}</button></div>
                </article>
              ))}
            </section>

            <section className="privacy-strip"><ShieldCheck size={21} /><p>{t.privacy}</p><ChevronRight size={19} /></section>
          </div>
        )}

        {activeTab === "customers" && (
          <div className="content-wrap"><section className="page-heading"><p className="eyebrow">YOUR PEOPLE</p><h1>Customers</h1><p className="subheading">Every order and balance, easy to find.</p></section><div className="search-field"><Search size={20} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.search} aria-label={t.search} /><button className={`search-voice ${searchListening ? "search-voice--listening" : ""}`} onClick={startSearchVoice} aria-label="Speak to search"><Mic size={19} /><span>{searchListening ? "Listening" : "Speak"}</span></button></div><section className="customer-list customer-list--full">{filteredCustomers.map((customer) => <article className="customer-card" key={customer.id}><div className={`avatar avatar--${customer.tone}`}>{customer.initials}</div><div className="customer-main"><div className="customer-name-row"><h3>{customer.name}</h3><DirectionPill direction={customer.direction} /></div><p className="customer-order">{customer.order} <span className="order-dot">•</span> {customer.due}</p></div><div className="customer-balance"><span>{customer.direction === "get" ? "Balance" : "You owe"}</span><strong>{formatMoney(customer.balance)}</strong></div><div className="customer-actions"><button className="action-button action-button--call"><Phone size={16} /> {t.call}</button><button className="action-button action-button--paid" onClick={() => recordPayment(customer.id)}><Check size={16} /> {t.gotPaid}</button></div></article>)}</section></div>
        )}

        {activeTab === "business" && <BusinessPanel totalToGet={totalToGet} totalToGive={totalToGive} />}
        {activeTab === "schemes" && <SchemesPanel />}
        {activeTab === "profile" && <ProfilePanel />}

        <button className={`floating-mic ${listening ? "floating-mic--listening" : ""}`} onClick={openCapture} aria-label="Speak or type an order"><Mic size={27} /><span>{listening ? "Listening" : "Speak an order"}</span></button>
        <footer className="desktop-footer"><span>ListIt is built for small businesses, one clear order at a time.</span><span>Nothing is saved without your yes.</span></footer>
      </main>

      <nav className="bottom-tabs" aria-label="Bottom navigation">
        {navItems.map((item) => <button key={item.tab} className={activeTab === item.tab ? "bottom-tab--active" : ""} onClick={() => setActiveTab(item.tab)}><NavIcon tab={item.tab} /><span>{item.label}</span></button>)}
      </nav>

      {captureOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCaptureOpen(false); }}><section className="capture-sheet" role="dialog" aria-modal="true" aria-labelledby="capture-title">
        <div className="sheet-handle" /><div className="sheet-header"><div><p className="eyebrow">NEW ORDER</p><h2 id="capture-title">Say it your way</h2><p>Speak or type. ListIt will make a simple note for you.</p></div><button className="icon-button" aria-label="Close" onClick={() => setCaptureOpen(false)}><X size={20} /></button></div>
        <div className="capture-input-wrap"><textarea autoFocus value={captureText} onChange={(event) => setCaptureText(event.target.value)} placeholder="Try: Sunita ko do blouse Friday tak, 300 baaki" aria-label="Order details" /><button className={`voice-button ${listening ? "voice-button--listening" : ""}`} onClick={startVoice}><Mic size={21} /><span>{listening ? "Listening…" : "Speak"}</span></button></div>
        {!draft ? <div className="sheet-footer"><p className="trust-note"><ShieldCheck size={17} /> Nothing is saved yet.</p><button className="primary-button" disabled={!captureText.trim()} onClick={extractDraft}>Make a note <ArrowUpRight size={18} /></button></div> : <div className="draft-card"><div className="draft-card-head"><div><p className="eyebrow">CHECK BEFORE SAVING</p><h3>Here is what I heard</h3></div><div className="draft-check"><Check size={18} /></div></div><div className="draft-rows"><div><span>Customer</span><strong>{draft.customer}</strong></div><div><span>Order</span><strong>{draft.quantity} × {draft.item}</strong></div><div><span>Due</span><strong>{draft.due}</strong></div><div><span>Money to get</span><strong className="money-get">{formatMoney(draft.balance)}</strong></div></div><div className="sheet-footer sheet-footer--draft"><button className="secondary-button" onClick={() => setDraft(null)}>Change</button><button className="primary-button" onClick={confirmDraft}>{savedNotice ? "Saved" : "Yes, save it"} <Check size={18} /></button></div></div>}
      </section></div>}
    </div>
  );
}

function Landing({ language, setLanguage, onEnter }: { language: Language; setLanguage: (language: Language) => void; onEnter: () => void }) {
  const [authMessage, setAuthMessage] = useState("");
  const [mapOpen, setMapOpen] = useState(false);
  const messageFor = (_action: string) => { window.location.href = "/app"; };
  const t = (en: string, hi: string) => (language === "hi" ? hi : en);
  useEffect(() => { localStorage.setItem("lang", language); document.documentElement.lang = language; }, [language]);

  return <div className="landing-page">
    <header className="landing-header"><div className="brand-lockup"><div className="brand-mark">L<span>✓</span></div><div><div className="brand-name">ListIt</div><div className="brand-hindi">लिस्टइट</div></div></div><div className="landing-header-actions"><div className="language-switch"><button className={language === "en" ? "language-active" : ""} onClick={() => setLanguage("en")}>EN</button><span>/</span><button className={language === "hi" ? "language-active" : ""} onClick={() => setLanguage("hi")}>हिं</button></div><button className="landing-login-link" onClick={() => messageFor("Log in")}>{t("Log in", "लॉग इन")}</button></div></header>
    <main className="landing-main"><section className="landing-hero"><div className="landing-copy"><p className="eyebrow">{t("A CLEARER DAY FOR SMALL SELLERS", "छोटे विक्रेताओं के लिए आसान दिन")}</p><h1>{t("Your work, remembered.", "आपका काम, याद रहे।")}</h1><p className="landing-lede">{t("ListIt helps you remember orders, deliveries, and money. Speak it, confirm it, and keep your day moving.", "लिस्टइट ऑर्डर, सामान देना और पैसे याद रखता है। बोलिए, पक्का कीजिए, काम करते रहिए।")}</p><div className="landing-auth"><button className="landing-primary" onClick={() => messageFor("Create account")}>{t("Create account", "खाता बनाएँ")} <ArrowUpRight size={18} /></button><button className="google-button" onClick={() => messageFor("Continue with Google")}><span className="google-g">G</span> {t("Continue with Google", "Google से आगे बढ़ें")}</button><button className="demo-button" onClick={() => messageFor("open")}><Mic size={18} /> {t("Open ListIt", "लिस्टइट खोलें")}</button></div>{authMessage && <p className="auth-message"><ShieldCheck size={16} /> {authMessage}</p>}<p className="landing-privacy"><ShieldCheck size={16} /> {t("Nothing is saved or sent without your yes.", "आपकी हाँ के बिना कुछ सेव या भेजा नहीं जाता।")}</p></div><div className="landing-visual"><div className="paper-card paper-card--back"><span>{t("Friday", "शुक्रवार")}</span><strong>{t("2 blouse orders", "2 ब्लाउज़ ऑर्डर")}</strong><small>{t("Delivery reminder", "डिलीवरी याद")}</small></div><div className="paper-card paper-card--front"><div className="paper-card-top"><span>{t("You will get", "आपको मिलेंगे")}</span><CircleDollarSign size={20} /></div><strong>₹1,140</strong><small>{t("From 2 customers", "2 ग्राहकों से")}</small><div className="paper-check"><Check size={17} /> {t("Confirmed by you", "आपने पक्का किया")}</div></div><div className="landing-orbit landing-orbit--one" /><div className="landing-orbit landing-orbit--two" /></div></section><section className="three-steps"><div><span>01</span><Mic size={22} /><h3>{t("Speak", "बोलिए")}</h3><p>{t("Say an order in Hindi, Hinglish, or English.", "ऑर्डर हिंदी, हिंग्लिश या अंग्रेज़ी में बोलिए।")}</p></div><div><span>02</span><Check size={22} /><h3>{t("Confirm", "पक्का कीजिए")}</h3><p>{t("See the details and amount before saving.", "सेव करने से पहले जानकारी और रकम देखिए।")}</p></div><div><span>03</span><Clock3 size={22} /><h3>{t("Track", "हिसाब रखिए")}</h3><p>{t("Keep deliveries and dues in one calm place.", "देना और बकाया एक जगह रखिए।")}</p></div></section><section className="impact-section"><div className="impact-intro"><p className="eyebrow">{t("WHY THIS MATTERS", "यह क्यों ज़रूरी है")}</p><h2>{t("Small businesses are a big part of India’s everyday economy.", "छोटे कारोबार भारत की अर्थव्यवस्था का बड़ा हिस्सा हैं।")}</h2><p>MoSPI’s ASUSE 2023–24 counts unincorporated, non-agricultural establishments across rural and urban India. These are the neighbourhood businesses ListIt is designed to support.</p></div><div className="impact-stats"><div><strong>7.34 crore</strong><span>{t("establishments", "कारोबार")}</span></div><div><strong>12.06 crore</strong><span>{t("workers", "कामगार")}</span></div><div><strong>28.12%</strong><span>{t("of workers were women", "कामगार महिलाएँ थीं")}</span></div><div><strong>26.2%</strong><span>{t("female-owned proprietary establishments", "महिलाओं के कारोबार")}</span></div></div><p className="impact-source">Source: Ministry of Statistics and Programme Implementation, <em>ASUSE 2023–24</em>, survey period October 2023–September 2024. The survey covers manufacturing, trade, and other services, excluding construction.</p><InteractiveIndiaMap /><div className="worker-photos"><figure><img src="/static/home/images/indian-tailor-pexels.jpeg" alt="Tailor working at a sewing machine in Mumbai" /><figcaption>{t("Tailoring is work, craft, and a business.", "सिलाई काम भी है, हुनर भी, कारोबार भी।")}</figcaption></figure><figure><img src="/static/home/images/indian-food-unsplash.jpg" alt="Indian street food seller serving customers" /><figcaption>{t("Food sellers keep neighbourhoods moving.", "खाना बेचने वाले मोहल्ले चलाते हैं।")}</figcaption></figure><figure><img src="/static/home/images/indian-street-food-unsplash.jpg" alt="Indian street food vendor preparing snacks" /><figcaption>{t("Every order deserves to be remembered.", "हर ऑर्डर याद रहना चाहिए।")}</figcaption></figure></div></section></main><footer className="landing-footer"><span>{t("ListIt is made for home businesses and everyday work.", "लिस्टइट घर के कारोबार के लिए है।")}</span><span>{t("Private by default.", "आपका डेटा निजी।")}</span></footer>
  </div>;
}

type GeoFeature = { type: "Feature"; properties?: { state_name?: string }; geometry: { type: "Polygon" | "MultiPolygon"; coordinates: unknown } };

function projectPoint(point: number[]): [number, number] {
  const longitude = point[0];
  const latitude = point[1];
  return [18 + ((longitude - 68) / 30) * 484, 604 - ((latitude - 6) / 32) * 570];
}

function ringPath(ring: number[][]): string {
  return ring.map((point, index) => {
    const [x, y] = projectPoint(point);
    return `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ") + " Z";
}

function geometryPath(geometry: GeoFeature["geometry"]): string {
  if (geometry.type === "Polygon") return (geometry.coordinates as number[][][]).map(ringPath).join(" ");
  return (geometry.coordinates as number[][][][]).flatMap((polygon) => polygon.map(ringPath)).join(" ");
}

const STATE_FIGURES: Record<string, string> = {
  "Uttar Pradesh": "1.09 crore", "West Bengal": "1.04 crore", "Maharashtra": "65.7 lakh", "Tamil Nadu": "48.5 lakh", "Bihar": "45.3 lakh",
};

function InteractiveIndiaMap() {
  const [features, setFeatures] = useState<GeoFeature[]>([]);
  const [selectedState, setSelectedState] = useState("Uttar Pradesh");

  useEffect(() => {
    fetch("/static/home/data/india-states.geojson").then((response) => response.json()).then((data: { features?: GeoFeature[] }) => setFeatures(data.features ?? [])).catch(() => setFeatures([]));
  }, []);

  const stateList = Array.from(new Set(features.map((feature) => feature.properties?.state_name).filter(Boolean))) as string[];
  return <div className="interactive-map-card"><div className="interactive-map-copy"><div><p className="eyebrow">EXPLORE THE MAP</p><h3>Tap a state to see it highlighted.</h3><p>Real state boundary data, rendered as clickable shapes—not a flat image.</p></div><div className="map-selected"><span>Selected</span><strong>{selectedState}</strong><span>{STATE_FIGURES[selectedState] ? `${STATE_FIGURES[selectedState]} small businesses (कारोबार)` : "Figure not added (आँकड़ा नहीं जोड़ा)"}</span><a href="https://insights.dataful.in/articles/indias-unincorporated-economy-what-district-level-data-reveals" target="_blank" rel="noopener">ASUSE 2025, via Dataful</a></div></div><div className="interactive-map-layout"><div className="india-svg-wrap"><svg viewBox="0 0 520 620" role="img" aria-label="Interactive map of India states"><rect x="0" y="0" width="520" height="620" rx="18" fill="#eef3ed" />{features.map((feature, index) => { const state = feature.properties?.state_name ?? "Unknown"; return <path key={`${state}-${index}`} d={geometryPath(feature.geometry)} className={`india-state ${state === selectedState ? "india-state--selected" : ""}`} onClick={() => setSelectedState(state)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setSelectedState(state); }} tabIndex={0} role="button" aria-label={`Select ${state}`} />; })}</svg></div><div className="state-list" aria-label="Indian states"><span className="state-list-label">Choose a state</span>{Array.from(new Set([...Object.keys(STATE_FIGURES), ...stateList])).slice(0, 12).map((state) => <button key={state} className={state === selectedState ? "state-list-item state-list-item--active" : "state-list-item"} onClick={() => setSelectedState(state)}>{state}</button>)}</div></div><p className="map-data-credit">Boundary data: udit-001/india-maps-data, state GeoJSON collection. The supplied reference graphic remains credited separately in CREDITS.md.</p></div>;
}

function BusinessPanel({ totalToGet, totalToGive }: { totalToGet: number; totalToGive: number }) {
  return <div className="content-wrap"><section className="page-heading"><p className="eyebrow">A SIMPLE VIEW OF YOUR WORK</p><h1>My business</h1><p className="subheading">No profit or loss here. Just the money you are tracking.</p></section><div className="business-insight"><div className="insight-icon"><CircleDollarSign size={24} /></div><div><p className="eyebrow">THIS MONTH</p><h2>You are keeping track of {formatMoney(totalToGet)} to receive.</h2><p>That is the amount your customers still have to pay you.</p></div></div><div className="mini-metrics"><div><span>Money to get</span><strong className="money-get">{formatMoney(totalToGet)}</strong></div><div><span>Money to give</span><strong className="money-give">{formatMoney(totalToGive)}</strong></div><div><span>Most ordered</span><strong>Cotton blouse</strong></div></div><div className="chart-placeholder"><div className="chart-top"><h3>Money received</h3><span>Last 3 months</span></div><div className="bars"><div style={{ height: "42%" }}><span>Apr</span></div><div style={{ height: "68%" }}><span>May</span></div><div style={{ height: "88%" }}><span>Jun</span></div></div></div></div>;
}

function SchemesPanel() {
  const schemes = [{ name: "PM Vishwakarma", desc: "Support for traditional artisans and tailors.", tag: "For tailoring" }, { name: "PMFME", desc: "Support for small food processing businesses.", tag: "For food work" }, { name: "Udyam Registration", desc: "Register your small business online.", tag: "For every business" }];
  return <div className="content-wrap"><section className="page-heading"><p className="eyebrow">MAY BE USEFUL FOR YOU</p><h1>Schemes</h1><p className="subheading">Government support, explained in simple words.</p></section><div className="scheme-note"><ShieldCheck size={22} /><p>These are official links. “May be eligible” means you should check the rules before applying.</p></div><div className="scheme-list">{schemes.map((scheme) => <article className="scheme-card" key={scheme.name}><div className="scheme-icon"><ShieldCheck size={21} /></div><div><span className="scheme-tag">{scheme.tag}</span><h3>{scheme.name}</h3><p>{scheme.desc}</p></div><ArrowUpRight size={19} /></article>)}</div></div>;
}

function ProfilePanel() {
  return <div className="content-wrap"><section className="page-heading"><p className="eyebrow">YOUR SPACE</p><h1>Profile</h1><p className="subheading">Keep your business details ready.</p></section><div className="profile-card"><div className="avatar avatar--large">MR</div><div><h2>Meena Rao</h2><p>Meena's Tailoring</p><span>Home tailoring · Maharashtra</span></div><button className="secondary-button">Edit profile</button></div><div className="profile-settings"><div><ShieldCheck size={21} /><div><strong>Private by default</strong><p>Only you can see your customers and orders.</p></div></div><div><CalendarDays size={21} /><div><strong>Language</strong><p>English · Hindi available</p></div></div></div></div>;
}
