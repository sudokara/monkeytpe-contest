// preload.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    saveResult: (result) => ipcRenderer.send('save-result', result),
    getLeaderboard: () => ipcRenderer.invoke('get-leaderboard'),
    onLeaderboardUpdated: (callback) => ipcRenderer.on('leaderboard-updated', (_event, value) => callback(value)),
    onSaveResultError: (callback) => ipcRenderer.on('save-result-error', (_event, error) => callback(error)),
    openLeaderboard: () => ipcRenderer.invoke('open-leaderboard'),
    getConfig: () => ipcRenderer.invoke('get-config')
});