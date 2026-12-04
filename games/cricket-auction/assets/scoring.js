/* AQVERO Cricket Auction scoring engine. Missing/unavailable fields count as zero. */
(function(){
  const FORMAT_RULES={
    T20I:{duck:-2,runMilestones:[[25,4],[50,8],[75,12],[100,16]],wicket:30,haul:[[3,4],[4,8],[5,12]],maiden:12,dotDivisor:1,lbw:8,threeCatch:true},
    IPL:{duck:-2,runMilestones:[[25,4],[50,8],[75,12],[100,16]],wicket:30,haul:[[3,4],[4,8],[5,12]],maiden:12,dotDivisor:1,lbw:8,threeCatch:true},
    "IPL 2026":{duck:-2,runMilestones:[[25,4],[50,8],[75,12],[100,16]],wicket:30,haul:[[3,4],[4,8],[5,12]],maiden:12,dotDivisor:1,lbw:8,threeCatch:true},
    ODI:{duck:-3,runMilestones:[[30,4],[50,8],[90,12],[100,16],[140,20],[150,24],[200,32],[250,40]],wicket:30,haul:[[4,4],[5,8],[6,12],[10,30]],maiden:4,dotDivisor:3,lbw:8,threeCatch:true},
    Test:{duck:-4,runMilestones:[[30,4],[50,8],[90,12],[100,16],[140,20],[150,24],[200,32],[250,40],[300,48],[400,64]],wicket:30,haul:[[4,4],[5,8],[6,12],[10,30]],maiden:5,dotDivisor:null,lbw:8,threeCatch:false}
  };
  const n=v=>Number.isFinite(Number(v))?Number(v):0;
  function calculateCareer(stats,format){
    const r=FORMAT_RULES[format]; if(!r)return null;
    const s=stats&&typeof stats==="object"?stats:{}, has=(k)=>s[k]!==undefined&&s[k]!==null&&s[k]!=="";
    const required=["runs","fours","sixes","wickets","lbwBowled","catches","stumpings","otherRunouts","unclassifiedRunouts","ducks","economyPoints","strikeRatePoints"];
    const supplied=required.filter(has);
    let points=n(s.runs)+4*n(s.fours)+6*n(s.sixes)+r.wicket*n(s.wickets)+r.lbw*n(s.lbwBowled)+8*n(s.catches)+12*n(s.stumpings)+12*n(s.directRunouts)+6*n(s.otherRunouts)+r.duck*n(s.ducks);
    const breakdown={batting:n(s.runs)+4*n(s.fours)+6*n(s.sixes),bowling:r.wicket*n(s.wickets)+r.lbw*n(s.lbwBowled),fielding:8*n(s.catches)+12*n(s.stumpings)+12*n(s.directRunouts)+6*n(s.otherRunouts),ducks:r.duck*n(s.ducks)};
    // Optional career counts of qualifying innings/matches, only when explicitly supplied.
    if(s.milestones&&typeof s.milestones==="object")for(const [threshold,bonus] of r.runMilestones)points+=n(s.milestones[String(threshold)])*bonus;
    if(s.hauls&&typeof s.hauls==="object"){
      const counts=s.hauls; for(const [threshold,bonus] of r.haul)points+=n(counts[String(threshold)])*bonus;
    }
    if(has("dotBalls")&&r.dotDivisor)points+=Math.floor(n(s.dotBalls)/r.dotDivisor);
    if(has("maidens"))points+=n(s.maidens)*r.maiden;
    if(has("economyPoints"))points+=n(s.economyPoints);
    if(has("strikeRatePoints"))points+=n(s.strikeRatePoints);
    if(r.threeCatch&&has("threeCatchMatches"))points+=n(s.threeCatchMatches)*4;
    const complete=supplied.length===required.length&&n(s.unclassifiedRunouts)===0;
    const reason=n(s.unclassifiedRunouts)>0?"Run-out attribution unavailable":complete?"":"Some career fields are unavailable";
    return {points,breakdown,fieldsProvided:supplied.length,fieldsExpected:required.length,complete,reason};
  }
  function playerKey(name,country){return String(name||"").trim()+"|"+String(country||"").trim();}
  window.AQCricketScoring={formats:Object.keys(FORMAT_RULES),calculateCareer,playerKey};
})();