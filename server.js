const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;
const LEADERBOARD_FILE = path.join(__dirname, 'leaderboard.json');

app.use(cors());
app.use(express.json());

// Ensure leaderboard file exists
if (!fs.existsSync(LEADERBOARD_FILE)) {
    fs.writeFileSync(LEADERBOARD_FILE, '[]');
}

// Get leaderboard
app.get('/api/leaderboard', (req, res) => {
    try {
        const data = JSON.parse(fs.readFileSync(LEADERBOARD_FILE));
        const filtered = data.filter(e => {
            const w = Number(e?.wpm);
            const a = typeof e?.acc === 'string' ? parseFloat(e.acc) : Number(e?.acc);
            return Number.isFinite(w) && w > 0 && Number.isFinite(a) && a > 0;
        });
        res.json(filtered);
    } catch (error) {
        console.error('Error reading leaderboard:', error);
        res.status(500).json({ error: 'Failed to read leaderboard' });
    }
});

// Add new result
app.post('/api/leaderboard', (req, res) => {
    try {
        const result = req.body;
        const wpm = Number(result?.wpm);
        const acc = typeof result?.acc === 'string' ? parseFloat(result.acc) : Number(result?.acc);

        // Validate result
        if (!Number.isFinite(wpm) || wpm <= 0 || !Number.isFinite(acc) || acc <= 0) {
            return res.status(400).json({ error: 'Invalid result data' });
        }

        const leaderboard = JSON.parse(fs.readFileSync(LEADERBOARD_FILE));
        leaderboard.push({ ...result, wpm, acc });
        
        // Sort by WPM descending
        leaderboard.sort((a, b) => (Number(b.wpm) || 0) - (Number(a.wpm) || 0));
        
        fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(leaderboard, null, 2));
        
        const filtered = leaderboard.filter(e => {
            const w = Number(e?.wpm);
            const a = typeof e?.acc === 'string' ? parseFloat(e.acc) : Number(e?.acc);
            return Number.isFinite(w) && w > 0 && Number.isFinite(a) && a > 0;
        });
        
        res.json(filtered);
    } catch (error) {
        console.error('Error saving result:', error);
        res.status(500).json({ error: 'Failed to save result' });
    }
});

app.listen(PORT, () => {
    console.log(`Leaderboard server running on http://localhost:${PORT}`);
});