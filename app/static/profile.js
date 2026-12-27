// Profile: click shows your details; "Edit" opens the form. An alert shows what is missing.
(() => {
  const $ = (q) => document.querySelector(q);
  const dialog = $("#profile");
  const form = $("#profile-form");
  const message = $("#profile-msg");
  const say = (text) => (message.textContent = text);
  const fields = [["name", "Name (नाम)"], ["phone", "Mobile (मोबाइल)"], ["business_name", "Business name (दुकान का नाम)"], ["business_type", "Type of work (काम)"], ["state", "State (राज्य)"]];
  let profile = null;

  const view = document.createElement("div");
  view.className = "edit-grid";
  view.innerHTML = '<h2>My profile (मेरी प्रोफ़ाइल)</h2><dl></dl><div class="actions"><button type="button" class="btn primary">Edit (बदलें)</button><button type="button" class="btn">Close (बंद करें)</button></div>';
  dialog.append(view);
  const [editButton, closeButton] = view.querySelectorAll("button");

  const banner = document.createElement("div");
  banner.setAttribute("role", "alert");
  banner.style.cssText = "display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:center;padding:14px;background:#ffe39a;color:#141414;font-weight:600";
  banner.innerHTML = '<span></span><button type="button" class="btn small">Complete now (पूरा करें)</button>';

  function checkMissing() {
    const missing = fields.filter(([key]) => key !== "phone" && !profile?.[key]).map(([, label]) => label);
    if (!missing.length) return banner.remove();
    banner.querySelector("span").textContent = "⚠️ Complete your profile. Missing: " + missing.join(", ");
    document.body.prepend(banner);
  }

  function showView() {
    const list = view.querySelector("dl");
    list.replaceChildren(...fields.map(([key, label]) => {
      const row = document.createElement("div");
      row.className = "row";
      const term = document.createElement("dt");
      const value = document.createElement("dd");
      term.textContent = label;
      const option = key === "business_type" && form.querySelector(`option[value="${profile[key]}"]`);
      value.textContent = option ? option.textContent : profile[key] || "Not added";
      row.append(term, value);
      return row;
    }));
    form.hidden = true;
    view.hidden = false;
  }

  function showForm() {
    form.reset();
    for (const [key, value] of Object.entries(profile || {})) form.elements[key].value = value;
    say("");
    view.hidden = true;
    form.hidden = false;
  }

  async function load() {
    const response = await fetch("/profile");
    if (!response.ok) throw new Error();
    profile = await response.json();
    checkMissing();
  }

  async function open() {
    try {
      await load();
      profile ? showView() : showForm();
    } catch {
      showForm();
      say("Could not load your profile.");
    }
    if (!dialog.open) dialog.showModal();
  }

  $("#profile-open").addEventListener("click", open);
  banner.querySelector("button").addEventListener("click", async () => { await open(); showForm(); });
  editButton.addEventListener("click", showForm);
  closeButton.addEventListener("click", () => dialog.close());
  $("#profile-close").addEventListener("click", () => dialog.close());

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const response = await fetch("/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (!response.ok) throw new Error();
      profile = await response.json();
      checkMissing();
      showView();
    } catch {
      say("Not saved. Check the details.");
    }
  });

  load().catch(() => {});
})();
