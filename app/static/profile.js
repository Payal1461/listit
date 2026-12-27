// The profile dialog: load, save.
(() => {
  const dialog = document.querySelector("#profile");
  const form = document.querySelector("#profile-form");
  const message = document.querySelector("#profile-msg");
  const say = (hi, en) => { message.textContent = document.documentElement.lang === "hi" ? hi : en; };

  const open = async () => {
    message.textContent = "";
    form.reset();
    dialog.showModal();
    try {
      const response = await fetch("/profile");
      if (!response.ok) throw new Error();
      const data = await response.json();
      for (const [key, value] of Object.entries(data || {})) form.elements[key].value = value;
    } catch { say("प्रोफ़ाइल नहीं खुली।", "Could not load your profile."); }
  };
  document.querySelector("#profile-open").addEventListener("click", open);
  // First visit: ask for the profile before anything else.
  // An alert above the page until the profile is complete. It never blocks the app.
  const banner = document.createElement("div");
  banner.setAttribute("role", "alert");
  banner.style.cssText = "display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:center;padding:14px;background:#ffe39a;color:#141414;font-weight:600;border-bottom:3px solid #b8860b";
  banner.innerHTML = '<span></span><button type="button" class="btn small">Complete now (पूरा करें)</button>';
  banner.querySelector("button").addEventListener("click", open);
  function check(profile) {
    const missing = [["name", "name (नाम)"], ["phone", "mobile (मोबाइल)"], ["business_name", "business name (दुकान का नाम)"], ["state", "state (राज्य)"]]
      .filter(([key]) => !(profile && profile[key])).map(([, label]) => label);
    if (!missing.length) return banner.remove();
    banner.querySelector("span").textContent = "⚠️ Complete your profile. Missing: " + missing.join(", ");
    document.body.prepend(banner);
  }
  fetch("/profile").then((r) => (r.ok ? r.json() : undefined)).then((p) => { if (p !== undefined) check(p); }).catch(() => {});
  document.querySelector("#profile-close").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const response = await fetch("/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (!response.ok) throw new Error();
      say("सेव हो गया।", "Saved.");
      check(await response.json());
      setTimeout(() => dialog.close(), 900);
    } catch { say("सेव नहीं हुआ। जानकारी जाँचें।", "Not saved. Check the details."); }
  });
})();
