// preload.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    saveResult: (result) => ipcRenderer.send('save-result', result),
    getLeaderboard: () => ipcRenderer.invoke('get-leaderboard'),
    onLeaderboardUpdated: (callback) => ipcRenderer.on('leaderboard-updated', (_event, value) => callback(value)),
    openLeaderboard: () => ipcRenderer.invoke('open-leaderboard')
});
