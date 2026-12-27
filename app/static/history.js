// Two big tabs under the header: today's work, and the full history.
(() => {
  const style = document.createElement("style");
  style.textContent = `
  .views{display:grid;grid-template-columns:1fr 1fr;gap:10px;max-width:760px;margin:14px auto;padding:0 16px}
  .views button{font:700 1.5rem var(--body);min-height:68px;border:3px solid var(--night);border-radius:14px;background:#fff;color:var(--night);cursor:pointer}
  .views button[aria-selected=true]{background:var(--night);color:#fff}
  .past{max-width:900px;margin:0 auto;padding:12px 16px 64px;font-size:1.4rem}
  .past h2{font-size:2.4rem;text-align:center}
  .past .slip{margin-top:16px}.past strong{display:block;font-size:1.8rem}
  .past .state{font-weight:700}.past .time{border-top:1px dotted var(--mauve);padding-top:4px}
  main.layout .slip{font-size:1.3rem}main.layout .name,main.layout .amount{font-size:1.7rem}main.layout h2{font-size:2.1rem}`;
  document.head.append(style);

  const tabs = document.createElement("div");
  tabs.className = "views";
  tabs.setAttribute("role", "tablist");
  tabs.innerHTML = '<button type="button" role="tab" aria-selected="true">📝 Today (आज)</button><button type="button" role="tab" aria-selected="false">📒 History (पुराना हिसाब)</button>';
  const past = document.createElement("section");
  past.className = "past";
  past.hidden = true;
  document.querySelector("header.top").after(tabs, past);
  const [today, history] = tabs.querySelectorAll("button");
  const todayParts = () => document.querySelectorAll(".hero, main.layout, footer");

  const add = (parent, tag, text, cls) => {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
  };
  const when = (iso) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

  function choose(showHistory) {
    today.setAttribute("aria-selected", String(!showHistory));
    history.setAttribute("aria-selected", String(showHistory));
    todayParts().forEach((el) => (el.hidden = showHistory));
    past.hidden = !showHistory;
  }

  async function load() {
    past.replaceChildren();
    add(past, "h2", "All my orders (सारे ऑर्डर)");
    try {
      const response = await fetch("/history");
      if (!response.ok) throw new Error();
      const orders = await response.json();
      if (!orders.length) add(past, "p", "No saved orders yet. (अभी कोई ऑर्डर नहीं)");
      for (const o of orders) {
        const card = add(past, "article", "", "slip");
        add(card, "strong", o.customer);
        add(card, "div", `What (क्या): ${o.items || "order"}`);
        add(card, "div", `Total (कुल): ₹${o.total}`);
        add(card, "div", o.balance > 0 ? `Still to get (लेना है): ₹${o.balance}` : "Fully paid (पूरा पैसा मिला)", "state");
        add(card, "div", o.events.some((e) => e.what === "Delivered") ? "Delivered (दे दिया) ✓" : "Not marked delivered (देना बाकी)", "state");
        for (const e of o.events) add(card, "div", `${when(e.at)} : ${e.what}`, "time");
      }
    } catch {
      add(past, "p", "Could not load history. Please try again.");
    }
  }

  today.addEventListener("click", () => choose(false));
  history.addEventListener("click", () => { choose(true); load(); });
})();
