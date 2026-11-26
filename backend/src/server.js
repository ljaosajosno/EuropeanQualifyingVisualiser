const express = require('express');
const pool = require('./config/db');
const competitionRoutes = require('./routes/competitionRoutes');

const app = express();
const port = Number(process.env.PORT || 3001);

app.get('/api/health', async (request, response, next) => {
    try {
        await pool.query('SELECT 1');
        response.json({ status: 'ok' });
    } catch (error) {
        next(error);
    }
});

app.use('/api/competitions', competitionRoutes);

app.use((request, response) => {
    response.status(404).json({ error: 'Endpoint not found.' });
});

app.use((error, request, response, next) => {
    console.error('API request failed:', error);

    if (response.headersSent) {
        return next(error);
    }

    response.status(500).json({ error: 'An unexpected server error occurred.' });
});

app.listen(port, () => {
    console.log(`Football qualifiers API listening on port ${port}.`);
});
