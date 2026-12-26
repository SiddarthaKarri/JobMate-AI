// Runs inside the user's active tab to read visible job posting fields
function extractJobFromPage() {
  const host = window.location.hostname.toLowerCase();
  const pick = (selectors) => {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.innerText && el.innerText.trim().length > 1) {
        return el.innerText.trim();
      }
    }
    return "";
  };

  let title = "";
  let company = "";
  let description = "";

  // 1. Try schema.org JobPosting JSON-LD if present
  const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
  for (const s of scripts) {
    try {
      const parsed = JSON.parse(s.textContent || "");
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const jp = arr.find((x) => x && (x["@type"] === "JobPosting" || (Array.isArray(x["@type"]) && x["@type"].includes("JobPosting"))));
      if (jp) {
        title = jp.title || title;
        company = (jp.hiringOrganization && jp.hiringOrganization.name) || company;
        if (jp.description) {
          const tmp = document.createElement("div");
          tmp.innerHTML = jp.description;
          description = (tmp.innerText || "").trim();
        }
        break;
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }

  // 2. Site-specific visible DOM selectors
  if (host.includes("linkedin.com")) {
    title = title || pick([
      ".job-details-jobs-unified-top-card__job-title h1",
      ".top-card-layout__title",
      "h1",
    ]);
    company = company || pick([
      ".job-details-jobs-unified-top-card__company-name a",
      ".job-details-jobs-unified-top-card__company-name",
      ".topcard__org-name-link",
    ]);
    description = description || pick([
      "#job-details",
      ".jobs-description__content",
      ".show-more-less-html__markup",
    ]);
  } else if (host.includes("indeed.com")) {
    title = title || pick(['[data-testid="jobsearch-JobInfoHeader-title"]', "h1"]);
    company = company || pick(['[data-testid="inlineHeader-companyName"]', '[data-company-name="true"]']);
    description = description || pick(["#jobDescriptionText"]);
  } else if (host.includes("naukri.com")) {
    title = title || pick(["h1.styles_jd-header-title__rZwM1", "h1"]);
    company = company || pick([".styles_jd-header-comp-name__MvqAI a", ".styles_jd-header-comp-name__MvqAI"]);
    description = description || pick([".styles_JDC__dang-inner-html__h0K4t", ".job-desc"]);
  } else if (host.includes("greenhouse.io")) {
    title = title || pick(["h1.app-title", "h1"]);
    company = company || pick([".company-name"]);
    description = description || pick(["#content"]);
  } else if (host.includes("lever.co")) {
    title = title || pick([".posting-headline h2", "h1"]);
    company = company || window.location.pathname.split("/").filter(Boolean)[0] || "";
    description = description || pick([".posting-page .section-wrapper", ".content"]);
  }

  // 3. Generic fallback
  if (!title) title = pick(["h1", "h2"]);
  if (!description) {
    const selected = window.getSelection ? window.getSelection().toString().trim() : "";
    description = selected || pick(["main", "article", "body"]).slice(0, 8000);
  }

  return {
    title: title.slice(0, 200),
    company: company.slice(0, 120),
    description: description.slice(0, 12000),
    url: window.location.href,
    host,
  };
}

const statusEl = document.getElementById("status");
const companyEl = document.getElementById("company");
const titleEl = document.getElementById("title");
const descEl = document.getElementById("description");
const appUrlEl = document.getElementById("appUrl");
let currentUrl = "";

chrome.storage.local.get(["jobmateAppUrl"], (res) => {
  if (res.jobmateAppUrl) appUrlEl.value = res.jobmateAppUrl;
});

appUrlEl.addEventListener("change", () => {
  chrome.storage.local.set({ jobmateAppUrl: appUrlEl.value.trim() });
});

async function init() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) throw new Error("No active tab found.");
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractJobFromPage,
    });
    const data = results && results[0] ? results[0].result : null;
    if (!data) throw new Error("Could not inspect this page.");

    companyEl.value = data.company || "";
    titleEl.value = data.title || "";
    descEl.value = data.description || "";
    currentUrl = data.url || "";

    if (data.description && data.description.length > 80) {
      statusEl.textContent = `Captured from ${data.host} (${data.description.length} chars).`;
      statusEl.className = "status ok";
    } else {
      statusEl.textContent = "Limited text detected — highlight the JD on the page or edit below.";
      statusEl.className = "status warn";
    }
  } catch (err) {
    statusEl.textContent = err.message || "Unable to read this page.";
    statusEl.className = "status warn";
  }
}

document.getElementById("copyBtn").addEventListener("click", async () => {
  await navigator.clipboard.writeText(descEl.value || "");
  statusEl.textContent = "Copied JD to clipboard.";
  statusEl.className = "status ok";
});

document.getElementById("sendBtn").addEventListener("click", async () => {
  const base = (appUrlEl.value || "https://job-mateai.vercel.app").trim().replace(/\/$/, "");
  chrome.storage.local.set({ jobmateAppUrl: base });
  try {
    await navigator.clipboard.writeText(descEl.value || "");
  } catch {
    // ignore clipboard errors
  }
  const params = new URLSearchParams({
    company: companyEl.value || "",
    title: titleEl.value || "",
    url: currentUrl || "",
  });
  chrome.tabs.create({ url: `${base}/upload?${params.toString()}` });
  window.close();
});

init();
