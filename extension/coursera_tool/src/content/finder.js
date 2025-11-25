// this script loads only after DOM is completely loaded
console.log('[Coursera Finder] Script injected');

//Tracking URL's that have already beet used
const seen = new Set();

//Regex: extension at the end OR before a '?' (allows ?query)
const EXT_PATH_REGEX = /\.(pdf|mp4|srt|vtt|txt|zip)(?:$|\?)/i;

// Regex: extension supplied via query parameter like fileExtension=txt
const EXT_QUERY_REGEX = /[?&](?:fileExtension|ext)=(pdf|mp4|srt|vtt|txt|zip)\b/i;

// Heuristic substrings for subtitle/transcript assets
const SUBTITLE_HINTS = ['subtitleassetproxy', 'transcript', 'caption'];

function extractType(hrefLower) {
    //1. Direct path extension
    const pathMatch = hrefLower.match(EXT_PATH_REGEX);
    if (pathMatch) {
        return pathMatch[1];
    }
    //2. Query parameter specifiying extension
    const queryMatch = hrefLower.match(EXT_QUERY_REGEX);
    if (queryMatch) {
        return queryMatch[1];
    }
    // 3. Subtitle heuristic (no explicit extension)
    if (SUBTITLE_HINTS.some(h => hrefLower.includes(h))) {
        // Try to guess via fileExtension param even if not matched by regex above
        const paramMatch = hrefLower.match(/[?&]fileextension=(\w+)\b/);
        if (paramMatch) return paramMatch[1];
        return 'subtitle';
    }
    return null;
}

function scanForDownloadables(){
    const anchors = document.querySelectorAll('a[href]');
    console.log('[Coursera Finder] Scanning', anchors.length, 'anchors');
    const newlyFound = [];

    anchors.forEach(anchor => {
        const href = anchor.href;
        const hrefLower = href.toLowerCase();

        if (seen.has(href)) return;

        const type = extractType(hrefLower);
        // TEMPORARY: Log first 5 URLs that don't match to debug
        if (!type && newlyFound.length < 5) {
            // console.log('[DEBUG] No match for:', href.substring(0, 100));
        }
        if (!type) return;

        seen.add(href);
        newlyFound.push({
            url: href,
            text: anchor.textContent.trim(),
            type: type
        });
    });
    if (newlyFound.length > 0){
        console.log("[Coursera Finder] New downloadables:", newlyFound);
    }
}

function autoClickDownloadsTab() {
    // Strategy 1: Use the data-testid attribute
    let downloadsBtn = document.querySelector('[data-testid="lecture-downloads-tab"]');
    
    // Strategy 2: Fallback to id pattern
    if (!downloadsBtn) {
        downloadsBtn = document.querySelector('[id*="rlg-tab-downloads"]');
    }
    
    // Strategy 3: Fallback to text content
    if (!downloadsBtn) {
        const allButtons = document.querySelectorAll('button[role="tab"]');
        for (const btn of allButtons) {
            if (btn.textContent.trim().toLowerCase() === 'downloads') {
                downloadsBtn = btn;
                break;
            }
        }
    }
    
    if (downloadsBtn) {
        console.log('[Coursera Finder] Found Downloads tab, clicking...');
        downloadsBtn.click();
        return true;
    }
    
    console.log('[Coursera Finder] Downloads tab not found yet');
    return false;
}

//Initial scan
scanForDownloadables();
console.log('[Coursera Finder] Initial scan complete, found', seen.size, 'items');

// Auto-click Downloads tab with retries
let clickAttempts = 0;
const maxAttempts = 5;

function tryAutoClick() {
    if (autoClickDownloadsTab()) {
        console.log('[Coursera Finder] Successfully auto-clicked Downloads tab');
        return;
    }
    
    clickAttempts++;
    if (clickAttempts < maxAttempts) {
        console.log('[Coursera Finder] Retry', clickAttempts, 'of', maxAttempts);
        setTimeout(tryAutoClick, 1000);
    } else {
        console.log('[Coursera Finder] Could not find Downloads tab after', maxAttempts, 'attempts');
    }
}

setTimeout(tryAutoClick, 1500); // Start first attempt after page settles


//Debounced observer for dynamic content
let scanTimeout = null;
const observer = new MutationObserver(() => {
    if (scanTimeout) clearTimeout(scanTimeout);
    scanTimeout = setTimeout(()=>{
        scanForDownloadables();
    }, 300); // wait for DOM update
});

observer.observe(document.body, { childList: true, subtree: true });