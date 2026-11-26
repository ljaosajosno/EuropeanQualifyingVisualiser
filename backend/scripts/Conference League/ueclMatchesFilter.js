const fs = require("fs/promises");

async function extractQualifiers() {
    const file = await fs.readFile("uecl_matches.json", "utf8");
    const data = JSON.parse(file);

    const qualifyingStageIds = [13918, 13921, 13993, 14010];

    const league = data[0];

    const qualifyingStages = league.stage.filter(stage =>
        qualifyingStageIds.includes(stage.stage_id)
    );

    const output = {
        league_id: league.league_id,
        league_name: league.league_name,
        season: league.season,
        stages: qualifyingStages
    };

    await fs.writeFile(
        "uecl_qualifying-matches.json",
        JSON.stringify(output, null, 2),
        "utf8"
    );

    const totalMatches = qualifyingStages.reduce(
        (total, stage) => total + stage.matches.length,
        0
    );

    console.log(`Stages extracted: ${qualifyingStages.length}`);
    console.log(`Matches extracted: ${totalMatches}`);
    console.log("Saved to uecl_qualifying-matches.json");
}

extractQualifiers().catch(console.error);