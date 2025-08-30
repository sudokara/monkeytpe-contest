let previousLeaderboard = [];
const leaderboardTableBody = document.getElementById('leaderboard-tbody');
let pollInterval;

function formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit'
    });
}

function scrollToElementVertically(el, { behavior = 'smooth', block = 'center' } = {}) {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const currentX = window.scrollX;
    let targetY = rect.top + window.scrollY;

    if (block === 'center') {
        targetY = rect.top + window.scrollY - (window.innerHeight / 2 - rect.height / 2);
    } else if (block === 'end') {
        targetY = rect.bottom + window.scrollY - window.innerHeight;
    }
    targetY = Math.max(0, targetY);

    window.scrollTo({ top: targetY, left: currentX, behavior });
}

function updateLeaderboard(leaderboard) {
    const newEntries = leaderboard.filter(entry =>
        !previousLeaderboard.some(prev =>
            prev.name === entry.name &&
            prev.timestamp === entry.timestamp
        )
    );
    
    leaderboardTableBody.innerHTML = '';
    leaderboard.forEach((entry, index) => {
        const wpmDisplay = Number.isFinite(Number(entry.wpm)) ? Number(entry.wpm) : '-';
        const accNum = typeof entry.acc === 'number' ? entry.acc : parseFloat(String(entry.acc || '').replace(/[^0-9.]/g, ''));
        const accDisplay = Number.isFinite(accNum) ? `${accNum}%` : '-';
        const row = document.createElement('tr');
        const isNewEntry = newEntries.some(newEntry =>
            newEntry.name === entry.name &&
            newEntry.timestamp === entry.timestamp
        );
        if (isNewEntry) {
            row.classList.add('new-entry');
        }
        const rankClass = index < 3 ? `rank-${index + 1}` : '';
        const nameClass = index < 3 ? `name-rank-${index + 1}` : '';
        row.innerHTML = `
            <td class="${rankClass}">${index + 1}</td>
            <td class="${nameClass}">${entry.name}</td>
            <td>${wpmDisplay}</td>
            <td>${accDisplay}</td>
        `;
        leaderboardTableBody.appendChild(row);
    });
    
    if (newEntries.length > 0) {
        setTimeout(() => {
            const newEntryRow = document.querySelector('.new-entry');
            if (newEntryRow) {
                scrollToElementVertically(newEntryRow, { behavior: 'smooth', block: 'center' });
                setTimeout(() => {
                    window.scrollTo({
                        top: 0,
                        left: window.scrollX,
                        behavior: 'smooth'
                    });
                }, 2500);
            }
        }, 100);
    }
    
    previousLeaderboard = [...leaderboard];
}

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

// Initial load
window.electronAPI.getLeaderboard().then(leaderboard => {
    previousLeaderboard = [...leaderboard];
    updateLeaderboard(leaderboard);
});

// Listen for updates and start polling
window.electronAPI.onLeaderboardUpdated(updateLeaderboard);
startPolling();

// Cleanup
window.addEventListener('beforeunload', () => {
    if (pollInterval) {
        clearInterval(pollInterval);
    }
});