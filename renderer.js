// renderer.js
let contestantName = '';
let scrapingInterval;

const nameInput = document.getElementById('name-input');
const startBtn = document.getElementById('start-btn');
const webview = document.getElementById('monkeytype-webview');
const leaderboardView = document.getElementById('leaderboard-view');

// Ensure the webview grabs focus when it's ready
webview.addEventListener('dom-ready', () => {
    webview.focus();
});

// Add this with your other event listeners
document.getElementById('leaderboard-btn').addEventListener('click', () => {
    window.electronAPI.openLeaderboard();
});

startBtn.addEventListener('click', () => {
    contestantName = nameInput.value.trim();
    if (!contestantName) {
        alert('Please enter your name!');
        return;
    }
    document.getElementById('setup-view').style.display = 'none';
    document.getElementById('test-view').style.display = 'block';
    leaderboardView.style.display = 'none'; // Hide leaderboard so only webview is shown
    webview.focus(); // Move focus into the webview

    // Start polling the webview for results
    scrapingInterval = setInterval(scrapeResults, 1000); // Check every second
});

// Add this with your other event listeners in renderer.js
nameInput.addEventListener('keypress', (event) => {
    if (event.key === 'Enter') {
        // Trigger the same logic as the start button
        startBtn.click();
    }
});

function showResultConfirmation(result) {
    // Create popup overlay
    const overlay = document.createElement('div');
    overlay.id = 'result-overlay';
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.8);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 2000;
    `;

    // Create popup content
    const popup = document.createElement('div');
    popup.style.cssText = `
        background-color: rgb(37, 39, 42);
        padding: 30px;
        border-radius: 10px;
        text-align: center;
        border: 2px solid rgb(218, 171, 17);
        font-family: 'Roboto Mono', monospace;
        color: white;
    `;

    popup.innerHTML = `
        <h2 style="color: rgb(218, 171, 17); margin-bottom: 20px;">Test Complete!</h2>
        <p style="margin-bottom: 20px;">
            <strong>${result.name}</strong><br>
            WPM: <span style="color: rgb(218, 171, 17);">${result.wpm}</span><br>
            Accuracy: <span style="color: rgb(218, 171, 17);">${result.acc}%</span>
        </p>
        <button id="log-result-btn" style="
            padding: 10px 20px;
            margin: 10px;
            background-color: rgb(60, 62, 65);
            color: rgb(218, 171, 17);
            border: 1px solid #666;
            border-radius: 4px;
            cursor: pointer;
            font-family: 'Roboto Mono', monospace;
        ">Log Result</button>
        <button id="retry-test-btn" style="
            padding: 10px 20px;
            margin: 10px;
            background-color: rgb(80, 50, 50);
            color: white;
            border: 1px solid #666;
            border-radius: 4px;
            cursor: pointer;
            font-family: 'Roboto Mono', monospace;
        ">Retry</button>
    `;

    overlay.appendChild(popup);
    document.body.appendChild(overlay);

    const logBtn = document.getElementById('log-result-btn');
    const retryBtn = document.getElementById('retry-test-btn');

    // Focus the log button so Enter works immediately
    logBtn.focus();

    // Key handler to save on Enter
    const onPopupKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            logBtn.click();
        }
    };
    document.addEventListener('keydown', onPopupKeyDown);

    // Add event listeners
    logBtn.addEventListener('click', () => {
        // Log the result
        document.removeEventListener('keydown', onPopupKeyDown);
        window.electronAPI.saveResult(result);

        // Remove popup and go back to setup
        document.body.removeChild(overlay);
        document.getElementById('test-view').style.display = 'none';
        document.getElementById('setup-view').style.display = 'block';
        document.getElementById('leaderboard-view').style.display = 'block';
        webview.loadURL('https://monkeytype.com');
        nameInput.value = '';
    });

    retryBtn.addEventListener('click', () => {
        // Remove popup and restart test
        document.removeEventListener('keydown', onPopupKeyDown);
        document.body.removeChild(overlay);
        webview.loadURL('https://monkeytype.com');
        webview.focus();

        // Restart polling for results
        scrapingInterval = setInterval(scrapeResults, 1000);
    });
}

async function scrapeResults() {
    // UPDATED AND MORE ROBUST JAVASCRIPT
    // 1. Using the new, more specific selectors.
    // 2. Using optional chaining (?.) so that if an element is not found,
    //    it returns 'undefined' instead of crashing the script.
    const jsCode = `
        (() => {
            const wpmEl = document.querySelector('#result > div.wrapper > div:nth-child(1) > div.group.wpm > div.bottom');
            const accEl = document.querySelector('#result > div.wrapper > div:nth-child(1) > div.group.acc > div.bottom');

            const toNum = (txt) => {
                const cleaned = String(txt ?? '').trim().replace(/[^0-9.]/g, '');
                const num = parseFloat(cleaned);
                return Number.isFinite(num) ? num : NaN;
            };
            
            if (!wpmEl || !accEl) return null;

            const wpm = toNum(wpmEl.textContent);
            const acc = toNum(accEl.textContent);

            // Only return when both are valid numbers and > 0
            if (Number.isFinite(wpm) && wpm > 0 && Number.isFinite(acc) && acc > 0) {
                return { wpm, acc };
            }
            return null;
        })();
    `;

    try {
        const result = await webview.executeJavaScript(jsCode);

        if (result) {
            clearInterval(scrapingInterval); // Stop polling once we have a valid result

            console.log('Result found!', result);
            const finalResult = {
                name: contestantName,
                wpm: Math.round(result.wpm),
                acc: Math.round(result.acc),
                timestamp: new Date().toISOString()
            };

            showResultConfirmation(finalResult);

            // // Send result to the main process to be saved
            // window.electronAPI.saveResult(finalResult);

            // // alert(`Result saved for ${contestantName}: ${finalResult.wpm} WPM!`);

            // // Reload the webview to reset it for the next user
            // webview.loadURL('https://monkeytype.com');

            // // Show the name input screen again and restore leaderboard
            // document.getElementById('setup-view').style.display = 'block';
            // document.getElementById('test-view').style.display = 'none';
            // leaderboardView.style.display = 'block';
        }
    } catch (error) {
        // This catch block will likely not be hit anymore for selector errors,
        // but it's good to keep for other potential issues.
        console.error('Error executing script in webview:', error);
    }
}

function cancelTest() {
    // Clear the scraping interval
    if (scrapingInterval) {
        clearInterval(scrapingInterval);
        scrapingInterval = null;
    }

    // Hide test view and show setup view
    document.getElementById('test-view').style.display = 'none';
    document.getElementById('setup-view').style.display = 'block';
    document.getElementById('leaderboard-view').style.display = 'block';

    // Reset the webview
    webview.loadURL('https://monkeytype.com');

    // Clear the name input for next user
    nameInput.value = '';
}


document.getElementById('cancel-btn').addEventListener('click', cancelTest);

// --- Leaderboard Display Logic ---
const leaderboardTableBody = document.querySelector('#leaderboard-table tbody');

function updateLeaderboard(leaderboard) {
    leaderboardTableBody.innerHTML = '';
    leaderboard.forEach((entry, index) => {
        const wpmDisplay = Number.isFinite(Number(entry.wpm)) ? Number(entry.wpm) : '-';
        const accNum = typeof entry.acc === 'number' ? entry.acc : parseFloat(String(entry.acc || '').replace(/[^0-9.]/g, ''));
        const accDisplay = Number.isFinite(accNum) ? `${accNum}%` : '-';
        const row = `<tr><td>${index + 1}</td><td>${entry.name}</td><td>${wpmDisplay}</td><td>${accDisplay}</td></tr>`;
        leaderboardTableBody.innerHTML += row;
    });
}

// Polling for leaderboard updates
let pollInterval;

async function startPolling() {
    const config = await window.electronAPI.getConfig();
    
    pollInterval = setInterval(async () => {
        try {
            const leaderboard = await window.electronAPI.getLeaderboard();
            updateLeaderboard(leaderboard);
        } catch (error) {
            console.error('Error polling leaderboard:', error);
        }
    }, config.pollInterval);
}

// Error handling for save result
window.electronAPI.onSaveResultError((error) => {
    alert(`Failed to save result: ${error}\nPlease check your connection to the server.`);
});

// Start polling when the page loads
startPolling();

// Stop polling when the window is closed
window.addEventListener('beforeunload', () => {
    if (pollInterval) {
        clearInterval(pollInterval);
    }
});
// Initial load
window.electronAPI.getLeaderboard().then(updateLeaderboard);
// Listen for updates
window.electronAPI.onLeaderboardUpdated(updateLeaderboard);