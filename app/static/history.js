// "History" button above the lists: every past order with date and time.
(() => {
  const main = document.querySelector("main.layout");
  const open = document.createElement("button");
  open.type = "button"; open.className = "btn primary";
  open.textContent = "📒 History (पुराना हिसाब)";
  open.style.cssText = "display:flex;align-items:center;margin:24px auto 0";
  main.before(open);
  const dialog = document.createElement("dialog");
  dialog.style.maxHeight = "80vh";
  document.body.append(dialog);
  const add = (parent, tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const when = (iso) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  open.addEventListener("click", async () => {
    dialog.replaceChildren();
    add(dialog, "h2", "History (पुराना हिसाब)");
    const close = add(dialog, "button", "Close (बंद करें)");
    close.className = "btn"; close.addEventListener("click", () => dialog.close());
    if (!dialog.open) dialog.showModal();
    try {
      const response = await fetch("/history");
      if (!response.ok) throw new Error();
      const orders = await response.json();
      if (!orders.length) add(dialog, "p", "No saved orders yet.");
      for (const o of orders) {
        const card = add(dialog, "div", "");
        card.className = "slip"; card.style.marginTop = "12px";
        add(card, "strong", `${o.customer}: ${o.items || "order"}`);
        add(card, "div", `Total ₹${o.total} · Still to get ₹${o.balance}`);
        for (const e of o.events) add(card, "div", `${when(e.at)} · ${e.what}`).className = "note";
      }
    } catch { add(dialog, "p", "Could not load history. Please try again."); }
  });
})();
