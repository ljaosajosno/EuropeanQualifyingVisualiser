
require("dotenv").config();

const fs = require("fs/promises");

/* 13918, 13921, 13993, 14010 */
async function getMatches() {
    const url = new URL("https://api.soccerdataapi.com/matches/");

    url.searchParams.set("league_id", "198");
    url.searchParams.set("auth_token", process.env.SOCCERDATA_API_KEY);
    url.searchParams.set("season", "2025-2026");

    try {
        if (!process.env.SOCCERDATA_API_KEY) {
            throw new Error("SOCCERDATA_API_KEY is missing from your .env file");
        }

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`API request failed: ${response.status}`);
        }

        const data = await response.json();

        await fs.writeFile(
            "uecl_matches.json",
            JSON.stringify(data, null, 2),
            "utf8"
        );

        console.log("Matches saved to uecl_matches.json");
    } catch (error) {
        console.error("Failed to fetch matches:", error.message);
    }
}

getMatches();
