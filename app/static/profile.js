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
  // No profile yet: a gentle reminder, never a block.
  const banner = document.createElement("button");
  banner.type = "button";
  banner.className = "btn cta";
  banner.style.cssText = "display:block;margin:16px auto";
  banner.textContent = "Complete your profile (प्रोफ़ाइल पूरी करें)";
  banner.addEventListener("click", open);
  fetch("/profile").then((r) => (r.ok ? r.json() : undefined)).then((p) => {
    if (p === null) document.querySelector("header.top").after(banner);
  }).catch(() => {});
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
      say("सेव हो गया।", "Saved."); setTimeout(() => dialog.close(), 900);
      banner.remove();
    } catch { say("सेव नहीं हुआ। जानकारी जाँचें।", "Not saved. Check the details."); }
  });
})();
