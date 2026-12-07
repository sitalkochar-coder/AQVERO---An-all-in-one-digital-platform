/* Shared AQVERO Cricket Auction player tiers.
   International tier evidence is based on available Test, ODI and T20I aggregates.
   Missing feed rows fall back to curated overrides, then Emerging; no rating-based tiering. */
(() => {
  'use strict';
  const INTERNATIONAL = new Set(['Test', 'ODI', 'T20I']);
  // Associate cricket nations receive a Gold minimum as requested. UAE is
  // intentionally absent because AQVERO's directory excludes UAE players.
  const ASSOCIATE_COUNTRIES = new Set([
    'nepal', 'netherlands', 'scotland', 'namibia', 'united states', 'usa',
    'canada', 'oman', 'papua new guinea', 'png', 'jersey', 'uganda',
    'hong kong', 'singapore', 'malaysia', 'kenya', 'nigeria', 'germany',
    'italy', 'spain', 'denmark', 'norway', 'tanzania', 'bahrain',
    'kuwait', 'qatar', 'saudi arabia', 'botswana', 'bermuda'
  ]);
  const TIER_RANK = { Emerging: 0, Silver: 1, Gold: 2, Platinum: 3, Pro: 4, Marquee: 5, GOAT: 6 };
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
    const item = statsByPlayer?.[curatedKey];
    let tier = curatedTier || 'Emerging';
    if (!curatedTier && item && item.formats?.size) {
      const formats = item.formats.size;
      const runs = Number(item.runs) || 0;
      const wickets = Number(item.wickets) || 0;
      if (runs >= 25000 || wickets >= 700) tier = 'GOAT';
      else if (runs >= 15000 || wickets >= 500) tier = 'Marquee';
      else if (runs >= 10000 || wickets >= 350) tier = 'Pro';
      else if (runs >= 5000 || wickets >= 200) tier = 'Platinum';
      else if (formats >= 3 || runs >= 2500 || wickets >= 100) tier = 'Gold';
      else if (formats >= 2 || runs >= 1500 || wickets >= 50) tier = 'Silver';
    }
    const country = String(player?.country || '').trim().toLowerCase();
    if (ASSOCIATE_COUNTRIES.has(country) && (TIER_RANK[tier] ?? 0) < TIER_RANK.Gold) tier = 'Gold';
    return tier;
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
