# AQVERO Games Expansion — Integration Plan

## Goal
Expand AQVERO Games using two tracks:
1. Self-hosted games with licences that permit commercial use and redistribution.
2. Third-party HTML5 game distributors, but only after their publisher terms and monetisation rules are reviewed and AQVERO is approved.

## Monetisation policy
- Prefer games that permit AQVERO to control its own page-level ad placements.
- Do not inject AQVERO ads into a third-party game iframe or modify provider ad code unless the agreement expressly permits it.
- If a distributor requires its own ads or revenue share, evaluate the written terms before adding the game.
- Never use forced redirects, popunders, or ads that cover gameplay controls.
- Keep the existing Cricket Auction ad rules separate.

## Initial open-source candidates (reviewed 8 Dec 2026)

### HexGL — racing (on hold)
- Repository: https://github.com/BKcore/HexGL
- The README says MIT applies unless a file specifies otherwise.
- **Important file-level conflict found:** `bkcore/hexgl/HexGL.js` carries a CC BY-NC 3.0 notice. This non-commercial restriction conflicts with AQVERO's commercial monetisation plans.
- Candidate status: **not approved for AQVERO integration** until the rights holder confirms commercial rights in writing and all code/assets/dependencies are cleared.
- The external website iframe was removed; HexGL is not listed as a playable AQVERO game.

### Breakable — breakout-style puzzle
- Repository: https://github.com/didier-v/breakable
- Licence: MIT.
- Built with Godot 3.4; it is a source project, not a ready-to-drop-in browser build.
- README identifies a separate Godot Notification Center dependency; that dependency and all bundled assets must be reviewed independently.
- Candidate status: **possible**, pending dependency/asset review and a web export.
- Not yet copied, modified, tested, or deployed.

## Distributor track
Potential providers to evaluate:
- GameDistribution
- GameMonetize

No AQVERO publisher approval, account agreement, game feed access, or revenue share is assumed. Before integration, obtain and review:
- publisher eligibility and approval requirements;
- permitted countries and traffic sources;
- whether games may be self-hosted or must be embedded;
- who controls in-game advertising;
- revenue share, payment threshold, and payout method;
- data collection, consent, and privacy obligations;
- restrictions on page-level ads around embedded games.

## Integration checklist for every game
1. Record title, developer, source URL, version/commit, licence, and required attribution.
2. Check code, graphics, audio, fonts, libraries, and external dependencies separately.
3. Confirm commercial use and redistribution are allowed.
4. Prefer self-hosting on AQVERO when allowed; otherwise use the provider's approved embed.
5. Use a dedicated AQVERO game page with mobile layout and a safe ad reserve outside the play area.
6. Test on Android and desktop, including loading, controls, orientation, pause/resume, and back navigation.
7. Add analytics for game opens and meaningful play sessions without collecting unnecessary personal data.
8. Verify the final deployed URL before listing the game publicly.

## Release approach
- Pilot with 3–5 games, not hundreds at once.
- Measure genuine plays, repeat sessions, load failures, and ad performance.
- Expand only after licensing, mobile usability, and monetisation are verified.
