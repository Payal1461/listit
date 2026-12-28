// "Give money" list, and a colour and plain explanation for every list.
(() => {
  const style = document.createElement("style");
  style.textContent = `
  .book{border-radius:22px;padding:18px;border:2px solid var(--c);border-top-width:12px;background:var(--tint)}
  .book>h2{color:var(--c);flex-wrap:wrap}.book>h2 .ic{background:var(--c);color:#fff}
  .book::before{content:var(--say);display:block;font-weight:700;color:var(--c);margin-bottom:8px}
  .book:has(#h-deliver){--c:#1d4f91;--tint:#eef4fc;--say:"Things YOU must give (सामान देना है)"}
  .book:has(#h-money){--c:#146c43;--tint:#eef8f1;--say:"Money coming TO you (पैसे आने हैं)"}
  .book:has(#h-owe){--c:#a12b2b;--tint:#fdf0ee;--say:"Money going FROM you (पैसे जाने हैं)"}
  .book:has(#h-confirm){--c:#8a5a00;--tint:#fff7e3;--say:"Not saved yet (अभी सेव नहीं)"}`;
  document.head.append(style);

  const money = document.querySelector("#h-money").closest(".book");
  const box = document.createElement("section");
  box.className = "book";
  box.innerHTML = `<h2 id="h-owe">Give money (पैसे देने हैं)</h2><ul class="slips"></ul>
    <form class="payform"><input name="person" placeholder="Whom? (किसको)" maxlength="100" required>
    <input name="amount" type="number" min="1" placeholder="₹ Amount" required><button class="btn primary">Save (सेव करें)</button></form>`;
  money.after(box);
  const list = box.querySelector("ul");
  const form = box.querySelector("form");

  async function load() {
    const response = await fetch("/debts");
    if (!response.ok) return;
    const debts = await response.json();
    list.replaceChildren(...debts.map((d) => {
      const row = document.createElement("li");
      row.className = "slip head";
      const name = document.createElement("span");
      name.className = "name";
      name.textContent = `${d.person}: ₹${d.amount}`;
      const paid = document.createElement("button");
      paid.type = "button"; paid.className = "btn small"; paid.textContent = "I paid (दे दिए) ✓";
      paid.addEventListener("click", async () => { await fetch(`/debts/${d.id}/paid`, { method: "POST" }); load(); });
      row.append(name, paid);
      return row;
    }));
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const response = await fetch("/debts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ person: form.elements.person.value, amount: Number(form.elements.amount.value) }),
    });
    if (response.ok) { form.reset(); load(); }
  });

  // "I have to give" spoken or typed: fill the form, the seller checks and saves.
  const before = window.fetch;
  window.fetch = async (input, init) => {
    const response = await before(input, init);
    if (input === "/orders/parse" && response.status === 422) {
      const body = await response.clone().json().catch(() => ({}));
      if (String(body.detail).includes("YOU have to give")) {
        const said = JSON.parse(init.body).text;
        form.elements.person.value = (said.match(/(\S+)\s+(?:ko|को)(?=\s)/i) || said.match(/pay\s+([A-Za-z]+)/i) || [])[1] || "";
        form.elements.amount.value = (said.match(/\d{2,}/) || [""])[0];
        box.hidden = false;
        box.scrollIntoView({ behavior: "smooth" });
        form.querySelector("button").focus({ preventScroll: true });
      }
    }
    return response;
  };
  load();
})();
