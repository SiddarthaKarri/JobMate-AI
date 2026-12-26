// Runs inside the user's active tab to reliably extract visible job posting fields
// Works on obfuscated/hashed DOMs (e.g. LinkedIn 2025/2026 split-pane UI) by using
// semantic anchors ("About the job", "/company/" links, Apply/Save buttons, document.title).
function extractJobFromPage() {
  const host = window.location.hostname.toLowerCase();

  const JUNK_TEXT = [
    /^\d+\s*notifications?$/i,
    /^jobs based on your preferences$/i,
    /^top job picks for you$/i,
    /^search$/i,
    /^home$/i,
    /^my network$/i,
    /^messaging$/i,
    /^notifications$/i,
    /^for business$/i,
    /^linkedin$/i,
    /^easy apply$/i,
    /^apply$/i,
    /^save$/i,
    /^saved$/i,
    /^show more$/i,
    /^show less$/i,
  ];

  const isJunk = (txt) => {
    const t = (txt || "").trim();
    if (!t || t.length < 2) return true;
    return JUNK_TEXT.some((re) => re.test(t));
  };

  const isVisible = (el) => {
    if (!el || !(el instanceof HTMLElement)) return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity || "1") === 0) {
      return false;
    }
    // Exclude sr-only / visually-hidden 1x1 elements (like LinkedIn's "0 notifications")
    const rect = el.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return false;
    if (style.clip === "rect(0px, 0px, 0px, 0px)" || style.clip === "rect(1px, 1px, 1px, 1px)") return false;
    return true;
  };

  const getCleanText = (el) => {
    if (!el) return "";
    // Prefer innerText so CSS visibility & line breaks are respected
    return (el.innerText || el.textContent || "")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  };

  const pick = (selectors, root = document) => {
    for (const sel of selectors) {
      const els = root.querySelectorAll(sel);
      for (const el of els) {
        if (!isVisible(el)) continue;
        const txt = getCleanText(el);
        if (txt && !isJunk(txt)) return txt;
      }
    }
    return "";
  };

  const parseDocumentTitle = () => {
    // e.g. "(3) Full Stack Engineer Intern | Azentrix | LinkedIn"
    // or "Full Stack Engineer Intern - Azentrix | LinkedIn"
    let raw = (document.title || "").replace(/^\(\d+\+?\)\s*/, "").trim();
    raw = raw.replace(/\s*[|\-–—]\s*(LinkedIn|Indeed|Glassdoor|Naukri|Wellfound).*$/i, "").trim();
    for (const sep of [" | ", " - ", " — ", " at "]) {
      if (raw.includes(sep)) {
        const parts = raw.split(sep).map((p) => p.trim()).filter(Boolean);
        if (parts.length >= 2) {
          return { title: parts[0], company: parts[1] };
        }
      }
    }
    return { title: raw, company: "" };
  };

  let title = "";
  let company = "";
  let description = "";
  let canonicalUrl = window.location.href;

  // ---------------------------------------------------------------------------
  // 1. Try schema.org JobPosting JSON-LD (highest reliability when present)
  // ---------------------------------------------------------------------------
  const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
  for (const s of scripts) {
    try {
      const parsed = JSON.parse(s.textContent || "");
      const arr = Array.isArray(parsed) ? parsed : (parsed && parsed["@graph"] ? parsed["@graph"] : [parsed]);
      const jp = arr.find(
        (x) => x && (x["@type"] === "JobPosting" || (Array.isArray(x["@type"]) && x["@type"].includes("JobPosting")))
      );
      if (jp) {
        title = title || (jp.title || "").trim();
        company = company || ((jp.hiringOrganization && jp.hiringOrganization.name) || "").trim();
        if (jp.description && !description) {
          const tmp = document.createElement("div");
          tmp.innerHTML = jp.description;
          description = getCleanText(tmp);
        }
        break;
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }

  // ---------------------------------------------------------------------------
  // 2. LinkedIn (Legacy + 2025/2026 hashed split-pane UI)
  // ---------------------------------------------------------------------------
  if (host.includes("linkedin.com")) {
    // Build clean direct job URL if on split-pane search page (?currentJobId=...)
    try {
      const u = new URL(window.location.href);
      const jobId = u.searchParams.get("currentJobId");
      if (jobId && /^\d+$/.test(jobId)) {
        canonicalUrl = `https://www.linkedin.com/jobs/view/${jobId}/`;
      }
    } catch {
      // ignore URL errors
    }

    // Fast path: legacy LinkedIn class names (validated!)
    title = title || pick([
      ".job-details-jobs-unified-top-card__job-title h1",
      ".job-details-jobs-unified-top-card__job-title a",
      ".jobs-unified-top-card__job-title",
      ".top-card-layout__title",
    ]);
    company = company || pick([
      ".job-details-jobs-unified-top-card__company-name a",
      ".job-details-jobs-unified-top-card__company-name",
      ".jobs-unified-top-card__company-name a",
      ".topcard__org-name-link",
    ]);
    description = description || pick([
      "#job-details",
      ".jobs-description__content",
      ".jobs-description-content__text",
      ".jobs-box__html-content",
      ".show-more-less-html__markup",
    ]);

    // Semantic Anchor A: Find the right-hand pane using visible "Easy Apply" / "Apply" / "Save" button
    const isSplitPane = window.innerWidth >= 760 && !window.location.pathname.startsWith("/jobs/view/");
    const minRightX = isSplitPane ? window.innerWidth * 0.30 : 0;

    let rightPaneRoot = null;
    if (!title || !company) {
      const candidates = Array.from(document.querySelectorAll("button, a"));
      const applyBtn = candidates.find((el) => {
        if (!isVisible(el)) return false;
        const rect = el.getBoundingClientRect();
        if (rect.left < minRightX || rect.top < 40) return false;
        const txt = getCleanText(el);
        return /^(Easy Apply|Apply|Apply now|Save)$/i.test(txt);
      });

      if (applyBtn) {
        // Walk up until container includes a /company/ link or large title text (max 9 levels)
        let cur = applyBtn.parentElement;
        for (let depth = 0; depth < 9 && cur && cur !== document.body; depth++) {
          const rect = cur.getBoundingClientRect();
          const hasCompanyLink = !!cur.querySelector('a[href*="/company/"]');
          const textLen = getCleanText(cur).length;
          if (hasCompanyLink && rect.height >= 160 && textLen >= 40) {
            rightPaneRoot = cur;
            // Walk up 1–2 more levels if parent stays inside right pane (captures title + JD)
            if (cur.parentElement && cur.parentElement.getBoundingClientRect().left >= minRightX - 40) {
              if (getCleanText(cur.parentElement).length < 15000) {
                rightPaneRoot = cur.parentElement;
              }
            }
            break;
          }
          cur = cur.parentElement;
        }
      }
    }

    // Extract COMPANY from right pane via /company/ anchor (ignores logo-only anchors)
    if (!company && rightPaneRoot) {
      const companyLinks = Array.from(rightPaneRoot.querySelectorAll('a[href*="/company/"]'));
      for (const a of companyLinks) {
        if (!isVisible(a)) continue;
        const txt = getCleanText(a);
        if (txt && txt.length >= 2 && txt.length <= 80 && !isJunk(txt) && !/employees|followers|alumni/i.test(txt)) {
          company = txt.split("\n")[0].trim();
          break;
        }
      }
    }

    // Extract TITLE from right pane (largest visible heading/bold text ABOVE the Apply button)
    if (!title && rightPaneRoot) {
      const titleEls = Array.from(rightPaneRoot.querySelectorAll("h1, h2, h3, p, a, div"));
      let best = null;
      let bestScore = -1;
      for (const el of titleEls) {
        if (!isVisible(el)) continue;
        // Skip containers with many child blocks (we want leaf text nodes)
        if (el.children.length > 2) continue;
        const txt = getCleanText(el);
        if (!txt || txt.length < 3 || txt.length > 110 || txt.includes("\n")) continue;
        if (isJunk(txt)) continue;
        if (company && txt.toLowerCase() === company.toLowerCase()) continue;
        if (/^(about the job|people you can reach out to|meet the hiring team|job match|show match details|tailor my resume|promoted by|actively reviewing|over \d+ applicants|\d+ applicants|india|remote|hybrid|on-site|internship|full-time)/i.test(txt)) {
          continue;
        }
        const style = window.getComputedStyle(el);
        const fontSize = parseFloat(style.fontSize || "14");
        const fontWeight = parseInt(style.fontWeight || "400", 10);
        const rect = el.getBoundingClientRect();
        if (rect.top < 40 || rect.top > window.innerHeight * 0.75) continue;
        let score = fontSize * 2 + (fontWeight >= 600 ? 12 : 0) + (el.tagName === "H1" ? 30 : el.tagName === "H2" ? 18 : 0);
        if (el.querySelector('a[href*="/jobs/view/"]') || (el.tagName === "A" && (el.getAttribute("href") || "").includes("/jobs/view/"))) {
          score += 20;
        }
        if (score > bestScore && fontSize >= 16) {
          bestScore = score;
          best = txt;
        }
      }
      if (best) title = best;
    }

    // Semantic Anchor B: Extract ONLY "About the job" section (never the left job list!)
    if (!description || description.length < 100) {
      const headings = Array.from(document.querySelectorAll("h1, h2, h3, h4, p, span, div"));
      const aboutHeading = headings.find((el) => {
        if (!isVisible(el)) return false;
        if (el.children.length > 1) return false;
        const rect = el.getBoundingClientRect();
        if (isSplitPane && rect.left < minRightX - 40) return false;
        const txt = getCleanText(el);
        return /^about the job$/i.test(txt) || /^about the role$/i.test(txt);
      });

      if (aboutHeading) {
        let box = aboutHeading.parentElement;
        for (let depth = 0; depth < 5 && box && box !== document.body; depth++) {
          const rect = box.getBoundingClientRect();
          const txt = getCleanText(box);
          if (txt.length >= 160 && txt.length <= 15000 && (!isSplitPane || rect.left >= minRightX - 60)) {
            // Strip leading "About the job" label and any trailing UI buttons
            description = txt
              .replace(/^about the job\s*/i, "")
              .replace(/\n?(Set alert for similar jobs|See more jobs|About the company|People you can reach out to|Interested in working with us)[\s\S]*$/i, "")
              .trim();
            break;
          }
          box = box.parentElement;
        }
      }
    }

    // Clean any "Jobs based on your preferences" bleed if a fallback somehow caught it
    if (/jobs based on your preferences/i.test(description)) {
      description = "";
    }

    // Final backup for title/company from document.title (very clean on /jobs/view/)
    const fromDoc = parseDocumentTitle();
    if (!title && fromDoc.title && !isJunk(fromDoc.title) && !/^\(\d+\)/.test(fromDoc.title) && !/^jobs$/i.test(fromDoc.title)) {
      title = fromDoc.title;
    }
    if (!company && fromDoc.company && !isJunk(fromDoc.company)) {
      company = fromDoc.company;
    }

    // Last resort for description: pick largest visible right-pane text block (NOT main/body!)
    if (!description && rightPaneRoot) {
      let bestBlock = "";
      const sections = Array.from(rightPaneRoot.querySelectorAll("section, article, div"));
      for (const sec of sections) {
        if (!isVisible(sec)) continue;
        const txt = getCleanText(sec);
        if (txt.length > 200 && txt.length < 10000 && !/jobs based on your preferences/i.test(txt)) {
          if (txt.length > bestBlock.length) bestBlock = txt;
        }
      }
      if (bestBlock) description = bestBlock;
    }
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
  } else {
    // Generic fallback for other career sites
    if (!title) title = pick(["main h1", "article h1", "h1", "h2"]);
    if (!company || !title) {
      const fromDoc = parseDocumentTitle();
      if (!title) title = fromDoc.title;
      if (!company) company = fromDoc.company;
    }
    if (!description) {
      const selected = window.getSelection ? window.getSelection().toString().trim() : "";
      description = selected || pick(["main", "article", "body"]).slice(0, 8000);
    }
  }

  // If user manually highlighted text on ANY page (including LinkedIn), always prefer their selection for JD!
  const userSelection = window.getSelection ? window.getSelection().toString().trim() : "";
  const usedSelection = userSelection.length >= 60;
  if (usedSelection) {
    description = userSelection;
  }

  // Final guard against junk values
  if (isJunk(title)) title = "";
  if (isJunk(company)) company = "";

  return {
    title: title.slice(0, 200),
    company: company.slice(0, 120),
    description: description.slice(0, 12000),
    url: canonicalUrl,
    host,
    usedSelection,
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

async function scanActiveTab() {
  statusEl.textContent = "Reading current tab...";
  statusEl.className = "status";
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

    if (data.usedSelection) {
      statusEl.textContent = `Using highlighted text (${data.description.length} chars).`;
      statusEl.className = "status ok";
    } else if (data.description && data.description.length >= 120 && data.title) {
      statusEl.textContent = `Captured from ${data.host} (${data.description.length} chars).`;
      statusEl.className = "status ok";
    } else if (data.host.includes("linkedin.com") && !data.description) {
      statusEl.textContent = "Scroll to 'About the job' on LinkedIn (or highlight the JD text) and click Re-Scan.";
      statusEl.className = "status warn";
    } else {
      statusEl.textContent = "Partial capture — highlight the JD on the page & click Re-Scan, or edit below.";
      statusEl.className = "status warn";
    }
  } catch (err) {
    statusEl.textContent = err.message || "Unable to read this page.";
    statusEl.className = "status warn";
  }
}

document.getElementById("rescanBtn").addEventListener("click", scanActiveTab);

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

scanActiveTab();
