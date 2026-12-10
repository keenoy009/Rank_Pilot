import { chromium } from "playwright-core";
import Browserbase from "@browserbasehq/sdk";

const bb = new Browserbase({
  apiKey: process.env.BROWSERBASE_API_KEY,
});

// Runs inside the page: extract organic results from a Google results page.
// Google now links results through encoded /goto redirects, so the destination
// is read from the visible URL breadcrumb (e.g. "https://www.npmjs.com › package").
function extractResults() {
    const KNOWN_SOURCES = { youtube: "youtube.com", reddit: "reddit.com", facebook: "facebook.com", instagram: "instagram.com", tiktok: "tiktok.com", linkedin: "linkedin.com", quora: "quora.com" };
    const seen = new Set();

    return Array.from(document.querySelectorAll("a h3"))
        .map((h3) => {
            const a = h3.closest("a");
            if (!a) return null;

            const title = h3.innerText.trim();
            const href = a.getAttribute("href") || "";
            let url = "";

            // 1. Direct link (older layout)
            if (/^https?:\/\//.test(href) && !/^https?:\/\/[^/]*google\./.test(href)) url = href;

            // 2. Visible breadcrumb URL inside the link
            if (!url) {
                const text = (a.querySelector("cite")?.innerText || "") + "\n" + a.innerText;
                const m = text.match(/https?:\/\/[^\s›|]+(?:\s›\s[^\s›|]+)*/);
                if (m) {
                    const [base, ...parts] = m[0].split(/\s›\s/);
                    url = parts.length ? `${base.replace(/\/$/, "")}/${parts.join("/")}` : base;
                }
            }

            // 3. Source label only (e.g. "YouTube · Channel")
            if (!url) {
                const source = (a.innerText.split("\n").map((l) => l.trim()).filter(Boolean)[1] || "").split("·")[0].trim().toLowerCase();
                const host = KNOWN_SOURCES[source.split(/\s+/)[0]];
                if (host) url = `https://${host}`;
            }

            if (!url) return null;

            let domain;
            try { domain = new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }

            const key = url + "|" + title;
            if (seen.has(key)) return null;
            seen.add(key);

            // Snippet: first long line in the result block that isn't the title/URL
            let snippet = "";
            let c = a.parentElement;
            for (let j = 0; j < 6 && c && !snippet; j++, c = c.parentElement) {
                const txt = c.innerText || "";
                if (txt.length > a.innerText.length + 50) {
                    snippet = (txt.split("\n").find((l) => l.length > 40 && !a.innerText.includes(l) && !l.startsWith("http")) || "").trim().substring(0, 300);
                }
            }

            return { url, domain, title, snippet };
        })
        .filter(Boolean);
}

// True when two hostnames are the same site or one is a subdomain of the other
const sameSite = (a, b) => {
    a = a.toLowerCase().replace(/^www\./, "");
    b = b.toLowerCase().replace(/^www\./, "");
    return a === b || a.endsWith("." + b) || b.endsWith("." + a);
};

// Search Google for a keyword and extract ranking results for a target domain.
export async function rankTracker(keyword, targetDomain){
    let browser;

    try {
        // 1. Initialize Browserbase Session & Connect Playwright
        const session = await bb.sessions.create({
            browserSettings: { blockAds: true }
        });

        browser = await chromium.connectOverCDP(session.connectUrl);

        const page = browser.contexts()[0].pages()[0];

        page.setDefaultNavigationTimeout(45000);

        // 2. Initial Google Visit & Consent Handling
        await page.goto("https://www.google.com", {
            waitUntil: "domcontentloaded"
        });

        try {
    const btn = await page.$(
        'button[id="L2AGLb"], form[action*="consent"] button'
    );

    if(btn){
        await btn.click();
        await page.waitForTimeout(1500);
    }

} catch { }

let found = null,
    allResults = [];

const cleanTarget = targetDomain.replace(/^www\./, "").toLowerCase();

// 3. Search Loop: Iterate through up to 5 pages of Google results
for(let gPage = 0; gPage < 5; gPage++){

    await page.goto(
        `https://www.google.com/search?q=${encodeURIComponent(keyword)}&start=${gPage * 10}&num=10&hl=en&gl=us&udm=14`,
        { waitUntil: "domcontentloaded" }
    );

    // 4. Page Extraction: Retry up to 3 times if results are missing
    let pageResults = [];

    for (let retry = 0; retry < 3; retry++){

        try {
            await page.waitForSelector('h3', { timeout: 8000 });
            await page.waitForTimeout(1500);

            pageResults = await page.evaluate(extractResults);

       if(pageResults.length > 0) break;
await page.reload({waitUntil: "domcontentloaded"});
} catch (err) {
    if(retry === 2) break;
    await page.reload({waitUntil: "domcontentloaded"})
}
    }
if(!pageResults.length) break;
// 5. Result Synthesis: Update global results and check for target match
for (const r of pageResults){
    r.position = allResults.length + 1;
    allResults.push(r)

    if(!found && sameSite(r.domain, cleanTarget)){
        found = {...r, page: gPage + 1}
    }
}

if(found) break;
await page.waitForTimeout(2000 + Math.random() * 2000);
}

// 6. Finalization: Close browser and extract competitors
await browser.close();

const competitors = allResults.filter((r) => !sameSite(r.domain, cleanTarget)).slice(0, 10);

return {
    success: true,
    data: {
        keyword,
        targetDomain,
        position: found?.position || null,
        page: found?.page || null,
        title: found?.title || "",
        snippet: found?.snippet || "",
        competitors,
        totalResultsScanned: allResults.length
    }
}

    } catch (error) {

        console.error("Rank check error:", error.message);

if(browser) await browser.close().catch(()=>{})

return {success: false, error: error.message}

    }
}