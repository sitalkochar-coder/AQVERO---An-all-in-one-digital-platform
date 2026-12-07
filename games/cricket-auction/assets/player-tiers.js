/* Shared AQVERO Cricket Auction player tiers.
   International tier evidence is based on available Test, ODI and T20I aggregates.
   Missing feed rows fall back to curated overrides, then Emerging; no rating-based tiering. */
(() => {
  'use strict';
  const INTERNATIONAL = new Set(['Test', 'ODI', 'T20I']);
  const key = player => String(player?.name ?? player?.player_name ?? '').trim().toLowerCase() + '|' +
    String(player?.country || '').trim().toLowerCase();

  function aggregate(rows) {
    const result = Object.create(null);
    (Array.isArray(rows) ? rows : []).forEach(row => {
      if (!INTERNATIONAL.has(row?.format) || Number(row?.matches) <= 0) return;
      const k = key(row);
      const item = result[k] || (result[k] = { formats: new Set(), runs: 0, wickets: 0, matches: 0 });
      item.formats.add(row.format);
      item.runs += Number(row.stats?.runs) || 0;
      item.wickets += Number(row.stats?.wickets) || 0;
      item.matches += Number(row.matches) || 0;
    });
    return result;
  }

  function category(player, statsByPlayer) {
    const curatedKey = key(player);
    const curatedTier = window.AQVERO_PLAYER_TIER_OVERRIDES?.[curatedKey];
    if (curatedTier) return curatedTier;
    const item = statsByPlayer?.[curatedKey];
    if (item && item.formats?.size) {
      const formats = item.formats.size;
      const runs = Number(item.runs) || 0;
      const wickets = Number(item.wickets) || 0;
      if (runs >= 25000 || wickets >= 700) return 'GOAT';
      if (runs >= 15000 || wickets >= 500) return 'Marquee';
      if (runs >= 10000 || wickets >= 350) return 'Pro';
      if (runs >= 5000 || wickets >= 200) return 'Platinum';
      if (formats >= 3 || runs >= 2500 || wickets >= 100) return 'Gold';
      if (formats >= 2 || runs >= 1500 || wickets >= 50) return 'Silver';
      return 'Emerging';
    }
    return 'Emerging';
  }

  function basePrice(tier) {
    return ({
      GOAT: 100000000,
      Marquee: 50000000,
      Pro: 20000000,
      Platinum: 20000000,
      Gold: 10000000,
      Silver: 5000000,
      Emerging: 2000000
    })[tier] || 2000000;
  }

  function enrich(players, statsByPlayer) {
    return (Array.isArray(players) ? players : []).map(player => {
      const tier = category(player, statsByPlayer);
      return { ...player, category: tier, base_price: basePrice(tier), base: basePrice(tier) };
    });
  }

  window.AQVEROPlayerTiers = { aggregate, category, basePrice, enrich, key };
})();
