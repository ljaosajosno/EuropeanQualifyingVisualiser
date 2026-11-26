const express = require('express');
const pool = require('../config/db');
const getCompetitionGraph = require('../services/competitionGraph');

const router = express.Router();

router.get('/', async (request, response, next) => {
    try {
        const result = await pool.query(
            `SELECT DISTINCT competition
             FROM qualifying_rounds
             ORDER BY competition`
        );

        response.json(result.rows.map(row => row.competition));
    } catch (error) {
        next(error);
    }
});

router.get('/:competition/graph', async (request, response, next) => {
    try {
        const competition = request.params.competition;
        const graph = await getCompetitionGraph(competition);

        if (!graph) {
            return response.status(404).json({
                error: `No qualifying rounds found for "${competition}".`
            });
        }

        response.json(graph);
    } catch (error) {
        next(error);
    }
});

module.exports = router;
