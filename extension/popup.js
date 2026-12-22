const API_URL = "https://linkedin-ai-outreach.onrender.com";const form = document.getElementById("prospectForm");
const generateBtn = document.getElementById("generateBtn");
const resultSection = document.getElementById("resultSection");
const messageField = document.getElementById("generatedMessage");
const counter = document.getElementById("counter");
const errorBox = document.getElementById("error");
const status = document.getElementById("status");

async function loadCurrentTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.url?.startsWith("https://www.linkedin.com/in/")) {
      document.getElementById("linkedin_url").value = tab.url;
    }
  } catch (_) {
    // The URL field remains editable if the active tab cannot be read.
  }
}

function updateCounter() {
  counter.textContent = `${messageField.value.length} / 1000`;
}
messageField.addEventListener("input", updateCounter);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorBox.classList.add("hidden");
  resultSection.classList.add("hidden");
  generateBtn.disabled = true;
  generateBtn.textContent = "Generating...";
  status.textContent = "Working";

  const prospect = {
    name: document.getElementById("name").value.trim(),
    company: document.getElementById("company").value.trim(),
    designation: document.getElementById("designation").value.trim(),
    industry: document.getElementById("industry").value.trim(),
    location: document.getElementById("location").value.trim(),
    linkedin_url: document.getElementById("linkedin_url").value.trim(),
    context: document.getElementById("context").value.trim(),
    tone: document.getElementById("tone").value,
    objective: "Build a professional business connection"
  };

  try {
    const response = await fetch(`${API_URL}/api/generate-message`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prospect)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Message generation failed.");

    messageField.value = data.message;
    updateCounter();
    resultSection.classList.remove("hidden");
    const sheetStatus = document.getElementById("sheetStatus");
    sheetStatus.textContent = data.saved_to_sheets
      ? (data.duplicate ? "Updated existing prospect in Google Sheets." : "Prospect saved to Google Sheets.")
      : (data.save_message || "Message generated, but Google Sheets save failed.");
    sheetStatus.dataset.saved = String(Boolean(data.saved_to_sheets));
    status.textContent = "Generated";
    await chrome.storage.local.set({ lastProspect: prospect, lastMessage: data.message });
  } catch (error) {
    errorBox.textContent = error.message || "Could not connect to the local API.";
    errorBox.classList.remove("hidden");
    status.textContent = "Error";
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = "Generate AI message";
  }
});

document.getElementById("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(messageField.value);
    const button = document.getElementById("copyBtn");
    button.textContent = "Copied!";
    setTimeout(() => { button.textContent = "Copy message"; }, 1300);
  } catch (_) {
    errorBox.textContent = "Clipboard access failed. Select and copy the message manually.";
    errorBox.classList.remove("hidden");
  }
});

document.getElementById("saveBtn").addEventListener("click", async () => {
  const saved = await chrome.storage.local.get({ outreachHistory: [] });
  const entry = {
    prospect: await chrome.storage.local.get("lastProspect"),
    message: messageField.value,
    savedAt: new Date().toISOString()
  };
  const history = [...saved.outreachHistory, entry].slice(-100);
  await chrome.storage.local.set({ outreachHistory: history });
  const button = document.getElementById("saveBtn");
  button.textContent = "Saved locally";
  setTimeout(() => { button.textContent = "Save locally"; }, 1300);
});

document.getElementById("openSheetBtn").addEventListener("click", async () => {
  const button = document.getElementById("openSheetBtn");
  button.disabled = true;
  button.textContent = "Opening sheet...";
  try {
    const response = await fetch(`${API_URL}/api/sheets/health`);
    const data = await response.json();
    if (!response.ok || !data.spreadsheet_url) {
      throw new Error(data.detail || "Google Sheets link is unavailable.");
    }
    await chrome.tabs.create({ url: data.spreadsheet_url });
  } catch (error) {
    errorBox.textContent = error.message || "Could not open Google Sheets.";
    errorBox.classList.remove("hidden");
  } finally {
    button.disabled = false;
    button.textContent = "Open Google Sheet";
  }
});

loadCurrentTab();


// ---- Send to LinkedIn inbox (fills the composer; the user clicks Send) ----
async function fillLinkedInComposer(text, autoSend) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const composerSel = [
    'div.msg-form__contenteditable[contenteditable="true"]',
    '.msg-form div[role="textbox"][contenteditable="true"]',
    'div[role="textbox"][contenteditable="true"][aria-label*="message" i]'
  ].join(",");

  const findComposer = () => document.querySelector(composerSel);

  let box = findComposer();
  if (!box) {
    const candidates = [...document.querySelectorAll("main a, main button")];
    const msgBtn = candidates.find((el) => {
      const label = (el.getAttribute("aria-label") || el.innerText || "").trim().toLowerCase();
      return label === "message" || label.startsWith("message ");
    });
    if (!msgBtn) return { ok: false, reason: "no-message-button" };
    msgBtn.click();
    for (let i = 0; i < 30 && !box; i++) {
      await sleep(250);
      box = findComposer();
    }
  }
  if (!box) return { ok: false, reason: "no-composer" };

  box.focus();
  document.execCommand("selectAll", false, null);
  document.execCommand("delete", false, null);
  const inserted = document.execCommand("insertText", false, text);
  if (!inserted || !box.innerText.trim()) {
    box.innerHTML = "";
    const p = document.createElement("p");
    p.textContent = text;
    box.appendChild(p);
    box.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
  }
  if (autoSend) {
    const root = box.closest(".msg-form, form") || document;
    const findSend = () => [...root.querySelectorAll("button")].find((b) =>
      b.classList.contains("msg-form__send-button") ||
      (b.type === "submit" && /send/i.test(b.innerText + (b.getAttribute("aria-label") || ""))) ||
      /^send$/i.test(b.innerText.trim()));
    for (let i = 0; i < 20; i++) {
      const sendBtn = findSend();
      if (sendBtn && !sendBtn.disabled) {
        sendBtn.click();
        return { ok: true, sent: true };
      }
      await sleep(250);
    }
    // Fallback: press Enter in the composer
    box.focus();
    for (const type of ["keydown", "keypress", "keyup"]) {
      box.dispatchEvent(new KeyboardEvent(type, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true }));
    }
    return { ok: true, sent: false, triedEnter: true };
  }
  return { ok: true, sent: false };
}

document.getElementById("inboxBtn").addEventListener("click", async () => {
  const button = document.getElementById("inboxBtn");
  const text = messageField.value.trim();
  if (!text) return;
  errorBox.classList.add("hidden");
  button.disabled = true;
  button.textContent = "Opening message box...";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url?.startsWith("https://www.linkedin.com/")) {
      throw new Error("Open the person's LinkedIn profile in this tab first.");
    }
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fillLinkedInComposer,
      args: [text, document.getElementById("autoSend").checked]
    });
    if (!result?.ok) {
      await navigator.clipboard.writeText(text).catch(() => {});
      throw new Error(
        result?.reason === "no-message-button"
          ? "No Message button on this profile (not a 1st-degree connection?). Message copied to clipboard instead."
          : "Could not find the message box. Message copied to clipboard instead."
      );
    }
    button.textContent = (result.sent || result.triedEnter) ? "Sent. Check LinkedIn to confirm" : (document.getElementById("autoSend").checked ? "Filled. Send button not found, press Send" : "Filled. Press Send on LinkedIn");
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.classList.remove("hidden");
    button.textContent = "Message instead (already connected)";
  } finally {
    button.disabled = false;
    setTimeout(() => { button.textContent = "Message instead (already connected)"; }, 3000);
  }
});


// Remember the auto-send choice (default ON)
(async () => {
  const box = document.getElementById("autoSend");
  try {
    const { autoSend = true } = await chrome.storage.local.get("autoSend");
    box.checked = autoSend;
  } catch (_) { box.checked = true; }
  box.addEventListener("change", () => chrome.storage.local.set({ autoSend: box.checked }));
})();


// ---- Auto-fill the form from the open LinkedIn profile ----
function readProfile() {
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  // Name: from the tab title "(2) Anushka Raj | LinkedIn"
  let name = clean(document.title.replace(/^\(\d+\)\s*/, "").replace(/\s*[|\-–]\s*LinkedIn.*$/i, ""));
  const h = document.querySelector("main h1, h1, main h2");
  if (!name && h) name = clean(h.innerText);

  const main = document.querySelector("main") || document.body;
  const lines = (main.innerText || "").split("\n").map(clean).filter(Boolean).slice(0, 60);
  let headline = "", location = "";
  const nameIdx = lines.findIndex((l) => l === name || l.startsWith(name + " "));
  if (nameIdx >= 0) {
    let i = nameIdx + 1;
    const meta = /^(\(?(she|he|they)\/|[·•]?\s*(1st|2nd|3rd)\b|·)/i;
    // skip pronouns / connection degree / badges
    while (i < lines.length && (meta.test(lines[i]) || /^[·•]?\s*(1st|2nd|3rd)/.test(lines[i]) || lines[i].length < 4)) i++;
    headline = lines[i] || "";
    const contactIdx = lines.findIndex((l, k) => k > i && /contact info/i.test(l));
    if (contactIdx > 0) location = lines[contactIdx].replace(/[·•]?\s*contact info.*$/i, "").trim() || lines[contactIdx - 1];
    else location = lines[i + 1] || "";
  }

  // Company: button label first, then headline "at X", then education/company text
  let company = "";
  const btn = [...document.querySelectorAll("main button[aria-label], main a[aria-label]")].find((b) => /^(current company|company|education)/i.test(b.getAttribute("aria-label")));
  if (btn) company = clean(btn.getAttribute("aria-label").replace(/^(current company|company|education):?\s*/i, "").replace(/\.\s*click to skip.*$/i, ""));
  if (!company) { const m = headline.match(/\b(?:at|@)\s+(.+?)(?:\s*[|•·]|$)/i); if (m) company = clean(m[1]); }
  if (!company) {
    const pre = lines.findIndex((l) => /contact info/i.test(l));
    const cand = lines.slice(Math.max(0, pre - 0), pre + 6).find((l) => /university|college|institute|school|technolog|pvt|ltd|inc|llc|corp|solutions|systems/i.test(l) && l.length < 70);
    if (cand) company = cand;
  }
  return { name, headline, location, company };
}

async function autofillFromProfile(force) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url?.startsWith("https://www.linkedin.com/in/")) return false;
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readProfile });
    if (!result) return false;
    const set = (id, v) => { const el = document.getElementById(id); if (v && (force || !el.value)) el.value = v; };
    set("name", result.name);
    set("designation", result.headline);
    set("location", result.location);
    set("company", result.company);
    set("linkedin_url", tab.url.split("?")[0]);
    return !!result.name;
  } catch (_) { return false; }
}

(async () => {
  await autofillFromProfile(false);
  const btn = document.getElementById("refillBtn");
  if (btn) btn.addEventListener("click", async () => {
    btn.textContent = "Reading profile...";
    const ok = await autofillFromProfile(true);
    btn.textContent = ok ? "Filled from profile" : "Open a profile page first";
    setTimeout(() => { btn.textContent = "Fill from profile"; }, 2000);
  });
})();

// Scroll to the result once a message is generated
new MutationObserver(() => {
  if (!resultSection.classList.contains("hidden")) resultSection.scrollIntoView({ behavior: "smooth", block: "end" });
}).observe(resultSection, { attributes: true, attributeFilter: ["class"] });


// ---- Connect with a note (runs inside the LinkedIn page) ----
async function connectWithNote(text, autoSend) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const label = (el) => ((el.getAttribute("aria-label") || "") + " " + (el.innerText || el.textContent || "")).replace(/\s+/g, " ").trim().toLowerCase();
  const waitFor = async (fn, tries = 24, ms = 250) => { for (let i = 0; i < tries; i++) { const r = fn(); if (r) return r; await sleep(ms); } return null; };
  const deepAll = (sel, root = document) => {
    const out = [...root.querySelectorAll(sel)];
    for (const el of root.querySelectorAll("*")) if (el.shadowRoot) out.push(...deepAll(sel, el.shadowRoot));
    return out;
  };
  const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  const buttons = (root = document) => deepAll("button, a, div[role=button]", root).filter(visible);
  const isConnect = (el) => /\bconnect\b/.test(label(el)) && !/disconnect|connections|connected/.test(label(el));

  const toast = (msg) => {
    const t = document.createElement("div");
    t.textContent = "LinkedIn AI Outreach: " + msg;
    t.style.cssText = "position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#1f2937;color:#fff;padding:10px 16px;border-radius:8px;font:14px sans-serif;max-width:600px;box-shadow:0 4px 16px rgba(0,0,0,.3)";
    document.body.appendChild(t); setTimeout(() => t.remove(), 8000);
  };
  const fail = (reason, extra = {}) => { toast("could not finish (" + reason + ")" + (extra.seen ? " buttons: " + extra.seen.join(" | ") : "")); return { ok: false, reason, ...extra }; };

  // 1. Click Connect (profile top card, or under "More")
  const main = document.querySelector("main") || document;
  let connect = buttons(main).find(isConnect);
  if (!connect) {
    if (buttons(main).some((el) => /^pending/.test(label(el)))) return { ok: false, reason: "pending" };
    const more = buttons(main).find((el) => /^more( actions)?$/.test(label(el)) || /more actions/.test(label(el)));
    if (more) {
      more.click();
      connect = await waitFor(() => buttons(document).find((el) => isConnect(el) && el.closest("[role=menu], .artdeco-dropdown__content, .artdeco-dropdown")));
    }
  }
  if (!connect) return { ok: false, reason: "no-connect" };
  connect.click();

  // 2. Click "Add a note" (search the whole page, not one dialog)
  const isAddNote = (el) => /add a note/.test(label(el)) && !/without/.test(label(el));
  let area = null;
  const findArea = () => {
    const isSearch = (el) => /search/i.test((el.getAttribute("placeholder") || "") + (el.getAttribute("aria-label") || "") + (el.id || ""));
    const all = deepAll("textarea, [contenteditable=''], [contenteditable='true'], [role=textbox], input[type=text]").filter((el) => visible(el) && !isSearch(el));
    if (!all.length) return null;
    // Locate the dialog heading and take the closest text box right below it
    const title = deepAll("h1, h2, h3, h4, p, span, div").find((el) => visible(el) && el.children.length === 0 && /^add a note to your invitation/i.test((el.textContent || "").trim()));
    if (title) {
      const tr = title.getBoundingClientRect();
      const near = all
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.top >= tr.bottom - 5 && r.top - tr.bottom < 450 && r.left < tr.right + 400 && r.right > tr.left - 400)
        .sort((a, b) => a.r.top - b.r.top)[0];
      return near ? near.el : null;
    }
    return all.find((el) => el.closest("[role=dialog], .artdeco-modal") || /know each other|note/i.test((el.getAttribute("placeholder") || "") + (el.getAttribute("aria-label") || ""))) || null;
  };
  const step = await waitFor(() => {
    area = findArea();
    if (area) return "area";
    const b = buttons(document).find(isAddNote);
    return b || null;
  }, 40);
  if (!step) return fail("no-add-note", { seen: buttons(document).map(label).filter((l) => /note|send|invitation/.test(l)).slice(0, 10) });
  if (step !== "area") {
    step.click();
    area = await waitFor(findArea, 40);
  }
  if (!area) return fail("no-note-box", { seen: deepAll("textarea, [contenteditable], [role=textbox], input").filter(visible).map((el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.getAttribute("placeholder") ? "[" + el.getAttribute("placeholder").slice(0, 20) + "]" : "")).slice(0, 8) });

  // 3. Type the note
  const max = parseInt(area.getAttribute("maxlength") || "0", 10) || 200;
  const note = text.length > max ? text.slice(0, max) : text;
  area.focus();
  const isInput = "value" in area;
  if (isInput) area.select();
  else { const r = document.createRange(); r.selectNodeContents(area); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }
  let typed = false;
  try { typed = document.execCommand("insertText", false, note); } catch (_) {}
  const current = () => (isInput ? area.value : area.innerText || "").trim();
  if (!typed || current() !== note.trim()) {
    if (isInput) {
      const proto = area.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(area, note);
    } else {
      area.textContent = note;
    }
    area.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: note }));
    area.dispatchEvent(new Event("change", { bubbles: true }));
  }
  await sleep(300);
  if (!current()) return fail("note-not-typed");
  const truncated = note.length < text.length;
  if (!autoSend) return { ok: true, sent: false, truncated };

  // 4. Click Send in the same dialog as the note box
  const root = area.closest("[role=dialog], .artdeco-modal") || document;
  const isSend = (el) => !/without/.test(label(el)) && (/send invitation|send now/.test(label(el)) || (el.innerText || "").trim().toLowerCase() === "send");
  const send = await waitFor(() => {
    const b = buttons(root).find(isSend) || buttons(document).find(isSend);
    return b && !b.disabled && b.getAttribute("aria-disabled") !== "true" ? b : null;
  }, 28);
  if (!send) return fail("no-send", { seen: buttons(root).map(label).slice(0, 10), sent: false });
  send.click();
  await sleep(600);
  toast("invitation sent with your note");
  return { ok: true, sent: true, truncated };
}

document.getElementById("connectBtn").addEventListener("click", async () => {
  const button = document.getElementById("connectBtn");
  const text = messageField.value.trim();
  if (!text) return;
  errorBox.classList.add("hidden");
  button.disabled = true;
  button.textContent = "Adding note...";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url?.startsWith("https://www.linkedin.com/")) throw new Error("Open the person's LinkedIn profile in this tab first.");
    const auto = document.getElementById("autoSend").checked;
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: connectWithNote, args: [text, auto] });
    if (!result?.ok) {
      await navigator.clipboard.writeText(text).catch(() => {});
      const why = {
        pending: "A connection request is already pending for this person.",
        "no-connect": "No Connect button found (already connected? use the Message button below).",
        "no-dialog": "The Connect dialog did not open.",
        "no-add-note": "No 'Add a note' option appeared (LinkedIn may have used up your monthly free notes).",
        "no-note-box": "Could not find the note box."
      }[result?.reason] || "Something went wrong.";
      if (result?.seen) errorBox.dataset.seen = result.seen.join(" | ");
      throw new Error(why + (result?.seen ? " Buttons seen: " + result.seen.join(" | ") + "." : "") + " Message copied to clipboard.");
    }
    let msg = result.sent ? "Invitation sent. Check LinkedIn to confirm" : "Note filled. Press Send on LinkedIn";
    if (result.noSend) { errorBox.textContent = "Could not click Send. Buttons seen: " + (result.seen || []).join(" | "); errorBox.classList.remove("hidden"); }
    if (result.truncated) msg += " (trimmed to LinkedIn's note limit)";
    button.textContent = msg;
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.classList.remove("hidden");
    button.textContent = "Connect with this note";
  } finally {
    button.disabled = false;
    setTimeout(() => { button.textContent = "Connect with this note"; }, 4000);
  }
});
