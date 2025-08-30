// main.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const LEADERBOARD_FILE = path.join(".", 'leaderboard.json');

function createWindow() {
    const mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            webviewTag: true // Important: enables the <webview> tag
        }
    });
    mainWindow.loadFile('index.html');
}

function createLeaderboardWindow() {
    const leaderboardWindow = new BrowserWindow({
        width: 900,
        height: 700,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true
        },
        title: 'Typing Contest Leaderboard'
    });
    
    leaderboardWindow.loadFile('leaderboard.html');
    return leaderboardWindow;
}

app.whenReady().then(() => {
    // Ensure leaderboard file exists
    if (!fs.existsSync(LEADERBOARD_FILE)) {
        fs.writeFileSync(LEADERBOARD_FILE, '[]');
    }
    createWindow();
});

// Listen for a 'save-result' event from the renderer
ipcMain.on('save-result', (event, result) => {
    const wpm = Number(result?.wpm);
    const acc = typeof result?.acc === 'string' ? parseFloat(result.acc) : Number(result?.acc);

    // Ignore invalid or placeholder results
    if (!Number.isFinite(wpm) || wpm <= 0 || !Number.isFinite(acc) || acc <= 0) {
        return;
    }

    const leaderboard = JSON.parse(fs.readFileSync(LEADERBOARD_FILE));
    leaderboard.push({ ...result, wpm, acc });

    // Sort by WPM descending, handling non-numeric defensively
    leaderboard.sort((a, b) => (Number(b.wpm) || 0) - (Number(a.wpm) || 0));

    fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(leaderboard, null, 2));
    // Tell the renderer to refresh the leaderboard
    // event.sender.send('leaderboard-updated', leaderboard);
    const { BrowserWindow } = require('electron');
    BrowserWindow.getAllWindows().forEach(window => {
        window.webContents.send('leaderboard-updated', leaderboard.filter(e => {
            const w = Number(e?.wpm);
            const a = typeof e?.acc === 'string' ? parseFloat(e.acc) : Number(e?.acc);
            return Number.isFinite(w) && w > 0 && Number.isFinite(a) && a > 0;
        }));
    });
});

// Listen for a request to get the initial leaderboard data
ipcMain.handle('get-leaderboard', async () => {
    const data = JSON.parse(fs.readFileSync(LEADERBOARD_FILE));
    // Hide invalid historical entries from the UI
    return data.filter(e => {
        const w = Number(e?.wpm);
        const a = typeof e?.acc === 'string' ? parseFloat(e.acc) : Number(e?.acc);
        return Number.isFinite(w) && w > 0 && Number.isFinite(a) && a > 0;
    });
});

ipcMain.handle('open-leaderboard', () => {
    createLeaderboardWindow();
});