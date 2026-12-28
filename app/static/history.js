// Tabs: today's work, history with monthly money, and schemes. Plus WhatsApp/SMS for reminders.
(() => {
  const style = document.createElement("style");
  style.textContent = `
  .views{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:900px;margin:16px auto;padding:0 16px}
  .views button{font:700 1.25rem var(--body);min-height:72px;border:2px solid var(--night);border-radius:18px;background:var(--card);color:var(--night);cursor:pointer}
  .views button[aria-selected=true]{background:var(--night);color:var(--blush);box-shadow:0 10px 24px #0003}
  .past{max-width:900px;margin:0 auto;padding:8px 16px 72px;font-size:1.3rem;min-height:60vh}
  .past h2{font-size:2.2rem;text-align:center}
  .past article{background:var(--card);border-radius:20px;border-left:10px solid var(--rose);padding:20px 24px;margin-top:16px;box-shadow:0 8px 24px #0000000f}
  .past strong{display:block;font:700 1.6rem var(--serif)}
  .month{display:flex;justify-content:space-between;background:var(--night);color:var(--blush);border-radius:16px;padding:16px 24px;margin-top:10px;font-weight:700}
  .past .time{font-size:1.05rem;border-top:1px dotted var(--mauve);padding-top:4px}
  .past a{display:inline-block;margin-top:10px;font-weight:700;color:var(--night)}
  main.layout .slip{font-size:1.25rem}main.layout h2{font-size:2rem}`;
  document.head.append(style);

  const add = (parent, tag, text = "", cls = "") => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = cls;
    parent.append(el);
    return el;
  };
  const getJson = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error();
    return response.json();
  };
  const when = (iso) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

  async function history(page) {
    add(page, "h2", "My history (पुराना हिसाब)");
    const orders = await getJson("/history");
    if (!orders.length) return add(page, "p", "No saved orders yet. (अभी कोई ऑर्डर नहीं)");
    const months = {};
    for (const o of orders)
      for (const e of o.events) {
        const got = e.what.match(/^Received ₹(\d+)/);
        if (!got) continue;
        const month = new Date(e.at).toLocaleString("en-IN", { month: "long", year: "numeric" });
        months[month] = (months[month] || 0) + Number(got[1]);
      }
    for (const [month, sum] of Object.entries(months)) {
      const row = add(page, "div", "", "month");
      add(row, "span", `Money received, ${month}`);
      add(row, "span", `₹${sum.toLocaleString("en-IN")}`);
    }
    for (const o of orders) {
      const card = add(page, "article");
      add(card, "strong", o.customer);
      add(card, "div", `${o.items || "order"} · Total ₹${o.total}`);
      add(card, "div", o.balance > 0 ? `Still to get (लेना है): ₹${o.balance}` : "Fully paid (पूरा पैसा मिला) ✓");
      for (const e of o.events) add(card, "div", `${when(e.at)} : ${e.what}`, "time");
    }
  }

  // Fixed rules, no AI. Confirm details on the official site.
  const SCHEMES = [
    ["PM Vishwakarma", ["tailor"], "Support and collateral-free loans for listed trades, including tailor (दर्ज़ी). An unpaid Mudra or SVANidhi loan can rule you out.", "https://pmvishwakarma.gov.in/"],
    ["PMFME (food processing)", ["baker", "tiffin"], "35% credit-linked subsidy, up to ₹10 lakh, for micro food processing units. Check that your food work counts.", "https://pmfme.mofpi.gov.in/"],
    ["PMEGP", ["baker", "tailor", "tiffin", "other"], "Subsidised bank loan for setting up a new micro unit.", "https://www.kviconline.gov.in/pmegpeportal/jsp/pmegponline.jsp"],
    ["Udyam registration", ["baker", "tailor", "tiffin", "other"], "Register your small business with the MSME ministry.", "https://udyamregistration.gov.in/"],
    ["PM Mudra loan", ["baker", "tailor", "tiffin", "other"], "Loans for small businesses through banks and lenders.", "https://www.mudra.org.in/"],
  ];
  async function schemes(page) {
    add(page, "h2", "Schemes for you (सरकारी योजनाएँ)");
    const profile = await getJson("/profile");
    if (!profile) return add(page, "p", "Save your profile first, so we know your type of work. (पहले प्रोफ़ाइल भरें)");
    add(page, "p", `Based on your type of work: ${profile.business_type}. You may be eligible. Confirm on the official site.`);
    for (const [name, types, about, url] of SCHEMES.filter((s) => s[1].includes(profile.business_type))) {
      const card = add(page, "article");
      add(card, "strong", name);
      add(card, "div", about);
      const link = add(card, "a", "Official site (सरकारी वेबसाइट) →");
      link.href = url; link.target = "_blank"; link.rel = "noopener";
    }
  }

  const tabs = document.createElement("div");
  tabs.className = "views";
  const page = document.createElement("section");
  page.className = "past";
  page.hidden = true;
  document.querySelector("header.top").after(tabs, page);
  const views = [["📝 Today (आज)", null], ["📒 History (हिसाब)", history], ["🏛️ Schemes (योजना)", schemes]];
  let request = 0;
  views.forEach(([label, render], index) => {
    const tab = add(tabs, "button", label);
    tab.type = "button";
    tab.setAttribute("aria-selected", String(index === 0));
    tab.addEventListener("click", async () => {
      tabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(b === tab)));
      document.querySelectorAll(".hero, main.layout, footer").forEach((el) => (el.hidden = Boolean(render)));
      page.hidden = !render;
      const mine = ++request;
      const box = document.createElement("div");
      page.replaceChildren(box);
      if (!render) return;
      try { await render(box); } catch { if (mine === request) add(box, "p", "Could not load. Please try again."); }
    });
  });

  // Reminder: open WhatsApp or SMS with the message ready. You press send.
  const dialog = document.querySelector("#reminder");
  const message = document.querySelector("#r-message");
  const phone = document.createElement("input");
  phone.type = "tel"; phone.maxLength = 10; phone.placeholder = "Customer mobile, 10 digits (ग्राहक का मोबाइल)";
  const row = document.createElement("div");
  row.className = "actions";
  message.after(phone, row);
  const key = () => "phone:" + (document.querySelector("#reminder-title")?.textContent || "");
  new MutationObserver(() => { if (dialog.open) phone.value = localStorage.getItem(key()) || ""; })
    .observe(dialog, { attributes: true, attributeFilter: ["open"] });
  for (const [label, link] of [["💬 Send on WhatsApp", (n, t) => `https://wa.me/91${n}?text=${t}`], ["✉️ Send SMS", (n, t) => `sms:+91${n}?&body=${t}`]]) {
    const button = add(row, "button", label, "btn primary");
    button.style.cssText = `flex:1;background:${label.includes("WhatsApp") ? "#146c43" : "#1d4f91"};border-color:transparent;color:#fff`;
    button.type = "button";
    button.addEventListener("click", () => {
      if (!/^[6-9]\d{9}$/.test(phone.value)) return phone.focus();
      localStorage.setItem(key(), phone.value);
      window.open(link(phone.value, encodeURIComponent(message.value)), "_blank");
    });
  }
})();
