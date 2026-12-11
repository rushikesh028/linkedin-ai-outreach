const API_URL = "http://127.0.0.1:8000";
const form = document.getElementById("prospectForm");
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
  counter.textContent = `${messageField.value.length} / 250`;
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

loadCurrentTab();
