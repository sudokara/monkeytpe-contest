// main.js
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');

// Load configuration
const CONFIG_FILE = path.join(__dirname, 'config.json');
let config = { serverUrl: 'http://localhost:3001', pollInterval: 5000 };

if (fs.existsSync(CONFIG_FILE)) {
    try {
        config = { ...config, ...JSON.parse(fs.readFileSync(CONFIG_FILE)) };
    } catch (error) {
        console.error('Error loading config:', error);
    }
}

function createWindow() {
    const mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            webviewTag: true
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

// HTTP request helper
function makeRequest(url, options = {}) {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const client = urlObj.protocol === 'https:' ? https : http;
        
        const req = client.request(url, options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (error) {
                    reject(new Error('Invalid JSON response'));
                }
            });
        });
        
        req.on('error', reject);
        
        if (options.body) {
            req.write(options.body);
        }
        
        req.end();
    });
}

app.whenReady().then(() => {
    createWindow();
});

// Save result to server
ipcMain.on('save-result', async (event, result) => {
    try {
        const leaderboard = await makeRequest(`${config.serverUrl}/api/leaderboard`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(result)
        });
        
        // Broadcast updated leaderboard to all windows
        BrowserWindow.getAllWindows().forEach(window => {
            window.webContents.send('leaderboard-updated', leaderboard);
        });
    } catch (error) {
        console.error('Error saving result:', error);
        event.sender.send('save-result-error', error.message);
    }
});

// Get leaderboard from server
ipcMain.handle('get-leaderboard', async () => {
    try {
        return await makeRequest(`${config.serverUrl}/api/leaderboard`);
    } catch (error) {
        console.error('Error fetching leaderboard:', error);
        return [];
    }
});

// Get config
ipcMain.handle('get-config', () => config);

ipcMain.handle('open-leaderboard', () => {
    createLeaderboardWindow();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});