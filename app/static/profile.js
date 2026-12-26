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
  const unlock = () => document.body.classList.remove("locked");
  // Lists stay hidden until a profile exists.
  fetch("/profile").then((r) => (r.ok ? r.json() : undefined)).then((p) => { if (p) unlock(); else open(); }).catch(open);
  dialog.addEventListener("cancel", (e) => { if (document.body.classList.contains("locked")) e.preventDefault(); });
  document.querySelector("#profile-close").addEventListener("click", () => { if (document.body.classList.contains("locked")) location.href = "/"; else dialog.close(); });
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
      if (document.body.classList.contains("locked")) { unlock(); dialog.close(); }
    } catch { say("सेव नहीं हुआ। जानकारी जाँचें।", "Not saved. Check the details."); }
  });
})();
