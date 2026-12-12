#!/usr/bin/env python3
"""Build career aggregates from Cricsheet JSON scorecards and upsert to Supabase."""
import io, json, os, re, zipfile, urllib.request, datetime, unicodedata, time
from collections import defaultdict

SUPABASE_URL=os.environ["SUPABASE_URL"].rstrip("/")
SERVICE_KEY=os.environ["SUPABASE_SERVICE_ROLE_KEY"]
ROOT="https://cricsheet.org/downloads/"
CATALOG="games/cricket-auction/assets/player-catalog.js"
REPO_RAW="https://raw.githubusercontent.com/sitalkochar-coder/AQVERO---An-all-in-one-digital-platform/main/"
HEADERS={"apikey":SERVICE_KEY,"Authorization":"Bearer "+SERVICE_KEY,"Content-Type":"application/json","Prefer":"resolution=merge-duplicates"}

def norm(s):
    s=unicodedata.normalize("NFKD",str(s)).encode("ascii","ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+","",s)

def catalog_players():
    raw=urllib.request.urlopen(REPO_RAW+CATALOG,timeout=45).read().decode()
    # Mirror the final visible catalogue: men only and UAE removed.
    women_block=re.search(r"const womensNames=new Set\(\[(.*?)\]\);",raw,re.S)
    women_names=set(re.findall(r'"([^"]+)"',women_block.group(1))) if women_block else set()
    rows=re.findall(r"""\[['"]([^\]'"]+)['"],\s*['"]([^'"]+)['"],\s*['"](Batter|Bowler|All-rounder|Wicketkeeper)['"]""",raw)
    result={}
    for name,country,role in rows:
        if name in women_names or country.strip().lower()=="uae":
            continue
        result.setdefault(norm(name),(name,country,role))
    print("Visible directory players loaded for stats:",len(result))
    print("Excluded from stats catalogue: women",len(women_names),"and UAE entries")
    return result

# Explicit Cricsheet scorecard aliases. Keys are normalized by norm(), and
# values point to the canonical AQVERO directory name. Keep this conservative:
# never guess a player from an ambiguous surname/initial.
PLAYER_ALIASES = {
    "vkohli": "viratkohli",
    "viratkohli": "viratkohli",
    "rgsharma": "rohitsharma",
    "kcsangakkara": "kumarsangakkara",
    "tmdilshan": "tillakaratnedilshan",
    "dpmdjayawardene": "mahelajayawardene",
    "ejgmorgan": "eoinmorgan",
    "lrpltaylor": "rosstaylor",
    "skraina": "sureshraina",
    "admathews": "angelomathews",
    "rajadeja": "ravindrajadeja",
    "slmalinga": "lasithmalinga",
    "bbmccullum": "brendonmccullum",
    "chgayle": "chrisgayle",
    "rtponting": "rickyponting",
    "jcbuttler": "josbuttler",
    "jeroot": "joeroot",
    "mjguptill": "martinguptill",
    "kmdnkulasekara": "nuwankulasekara",
    "jmanderson": "jamesanderson",
    "hmamla": "hashimamla",
    "kswilliamson": "kanewilliamson",
    "twmlatham": "tomlatham",
    "spdsmith": "stevesmith",
    "damiller": "davidmiller",
    "qdekock": "quintondekock",
    "srwatson": "shanewatson",
    "dlvettori": "danielvettori",
    "tgsouthee": "timsouthee",
    "djbravo": "dwaynebravo",
    "gjmaxwell": "glennmaxwell",
    "ajfinch": "aaronfinch",
    "ldchandimal": "dineshchandimal",
    "fduplessis": "fafduplessis",
    "jhkallis": "jacqueskallis",
    "ggambhir": "gautamgambhir",
    "zkhan": "zaheerkhan",
    "mmuralitharan": "muttiahmuralitharan",
    "rdravid": "rahuldravid",
    "acgilchrist": "adamgilchrist",
    "rashwin": "ravichandranashwin",
    "bkumar": "bhuvneshwarkumar",
    "smandhana": "smritimandhana",
    "hkaur": "harmanpreetkaur",
    "dbsharma": "deeptisharma",
    "eaperry": "ellyseperry",
    "hcknight": "heatherknight",
    "blmooney": "bethmooney",
    "jirodrigues": "jemimahrodrigues",
    "lwolvaardt": "laurawolvaardt",
    "mkapp": "marizannekapp",
    "ybkjaiswal": "yashasvijaiswal",
    "khpandya": "krunalpandya",
    "krabada": "kagisorabada",
    "jcarcher": "jofraarcher",
    "tmhead": "travishead",
    "arpatel": "axarpatel",
    "npooran": "nicholaspooran",
    "svsamson": "sanjusamson",
    "rmpatidar": "rajatpatidar",
    "hklaasen": "heinrichklaasen",
    "rshepherd": "romarioshepherd",
    "rtewatia": "rahultewatia",
    "dpadikkal": "devduttpadikkal",
    "siyer": "shreyasiyer",
    "ikishan": "ishankishan",
    "amarkram": "aidenmarkram",
    "mstarc": "mitchellstarc",
    "pcummins": "patcummins",
    "tboult": "trentboult",
    "whasaranga": "waninduhasaranga",
    "mpathirana": "matheeshapathirana",
    "msiraj": "mohammedsiraj",
    "mshami": "mohammedshami",
    "syadav": "suryakumaryadav",
    "arahane": "ajinkyarahane",
    "dwarner": "davidwarner",
    "ruthappa": "robinuthappa",
    "kdkarthik": "dineshkarthik",
    "rvuthappa": "robinuthappa",
    "amrahane": "ajinkyarahane",
    "spnarine": "sunilnarine",
    "nmlyon": "nathanlyon",
    "scjbroad": "stuartbroad",
    "ancook": "alastaircook",
    "bastokes": "benstokes",
    "snarine": "sunilnarine",
    "kwilliamson": "kanewilliamson",
    "mmorkel": "mornemorkel",
    "mjayawardene": "mahelajayawardene",
    "sjayasuriya": "sanathjayasuriya",
    "wutharanga": "upultharanga",
    "mjclarke": "michaelclarke",
    "brmtaylor": "brendantaylor",
    "vsehwag": "virendersehwag",
    "sdhawan": "shikhardhawan",
    "nltcperera": "thisaraperera",
    "aurashid": "adilrashid",
    "hmasakadza": "hamiltonmasakadza",
    "mekhussey": "michaelhussey",
    "dawarner": "davidwarner",
    "pdcollingwood": "paulcollingwood",
    "blee": "brettlee",
    "gcsmith": "graemesmith",
    "bkgmendis": "kusalmendis",
    "mnsamuels": "marlonsamuels",
    "mgjohnson": "mitchelljohnson",
    "sdhope": "shaihope",
    "srtendulkar": "sachintendulkar",
    "stjayasuriya": "sanathjayasuriya",
    "kdmills": "kylemills",
    "mmali": "moeenali",
    "mjsantner": "mitchellsantner",
    "mvboucher": "markboucher",
    "joholder": "jasonholder",
    "azampa": "adamzampa",
    "dwsteyn": "dalesteyn",
    "sluus": "suneluus",
    "asymonds": "andrewsymonds",
    "kppietersen": "kevinpietersen",
    "djgsammy": "darrensammy",
    "bjhaddin": "bradhaddin",
    "crwoakes": "chriswoakes",
    "rrsarwan": "ramnareshsarwan",
    "dmbravo": "dwaynebravo",
    "kapollard": "kieronpollard",
    "rsbopara": "ravibopara",
    "ajstrauss": "andrewstrauss",
    "prstirling": "paulstirling",
    "jjroy": "jasonroy",
    "taboult": "trentboult",
    "sbstyris": "scottstyris",
    "swbates": "suziebates",
    "mrmarsh": "mitchellmarsh",
    "hhgibbs": "herschellegibbs",
    "jdporam": "jacoboram",
    "ttaibu": "tatendataibu",
    "crervine": "craigervine",
    "jmbairstow": "jonnybairstow",
    "ajhealy": "alyssahealy",
    "nwbracken": "nathanbracken",
    "rdberrington": "richieberrington",
    "aejones": "amyjones",
    "ikpathan": "irfanpathan",
    "mlhayden": "matthewhayden",
    "ghdockrell": "georgedockrell",
    "smpollock": "shaunpollock",
    "jrhazlewood": "joshhazlewood",
    "gbhogg": "bradhogg",
    "wpujcvaas": "chamindavaas",
    "hmnicholls": "henrynicholls",
    "atcarey": "alexcarey",
    "cltryon": "chloetryon",
    "mjhenry": "matthenry",
    "agardner": "ashleighgardner",
    "hhpandya": "hardikpandya",
    "sfmdevine": "sophiedevine",
    "acjayangani": "chamariathapaththu",
    "hkmatthews": "hayleymatthews",
    "mswade": "matthewwade",
    "pjcummins": "patcummins",
    "wtsporterfield": "williamporterfield",
    "abalbirnie": "andrewbalbirnie",
    "jjbumrah": "jaspritbumrah",
    "acker": "ameliakerr",
    "mntini": "makhayantini",
    "rkpaudel": "rohitpaudel",
    "mfmaharoof": "farveezmaharoof",
    "dnwyatt": "danniwyatthodge",
    "mdshanaka": "dasunshanaka",
    "mehedihasanmiraz": "mehidyhasanmiraz",
    "shaheenshahafridi": "shaheenafridi",
    "rrpant": "rishabhpant",
    "yuvrajsingh": "yuvrajsingh",
    "nathanastle": "nathanastle",
    "scwilliams": "seanwilliams",
    "sarfrazahmed": "sarfarazahmed",
    "drsmith": "dwaynesmith",
    "gjbailey": "georgebailey",
    "nlmccullum": "nathanmccullum",
    "sismail": "shabnimismail",
    "asjoseph": "alzarrijoseph",
    "dmdesilva": "dhananjayadesilva",
    "aflintoff": "andrewflintoff",
    "akmarkram": "aidenmarkram",
    "mrjwatt": "markwatt",
    "dsairee": "dipendrasinghairee",
    "sacampbelle": "shemainecampbelle",
    "ssiyer": "shreyasiyer",
    "anehra": "ashishnehra",
    "bawmendis": "ajanthamendis",
    "mgerasmus": "gerharderasmus",
    "slamichhane": "sandeeplamichhane",
    "smsharif": "safyaansharif",
    "capujara": "cheteshwarpujara",
    "isharma": "ishantsharma",
    "fdmkarunaratne": "dimuthkarunaratne",
    "utkhawaja": "usmankhawaja",
    "hmrkbherath": "ranganaherath",
    "mjprior": "matthewprior",
    "nwagner": "neilwagner",
    "vdphilander": "vernonphilander",
    "kamaharaj": "keshavmaharaj",
    "mvijay": "muralivijay",
    "csmartin": "chrismartin",
    "ijltrott": "jonathantrott",
    "tablundell": "tomblundell",
    "ttsamaraweera": "thilansamaraweera",
    "bmduckett": "benduckett",
    "mspanesar": "montypanesar",
    "nazmulhossainshanto": "najmulhossainshanto",
    "smkatich": "simonkatich",
    "djmitchell": "darylmitchell",
    "hcbrook": "harrybrook",
    "cgreen": "camerongreen",
    "jksilva": "kaushalsilva",
    "atrayudu": "ambatirayudu",
    "ppchawla": "piyushchawla",
    "yschahal": "yuzvendrachahal",
    "mkpandey": "manishpandey",
    "ykpathan": "yusufpathan",
    "amishra": "amitmishra",
    "wpsaha": "wriddhimansaha",
    "adrussell": "andrerussell",
    "papatel": "parthivpatel",
    "mpstoinis": "marcusstoinis",
    "pkumar": "praveenkumar",
    "snthakur": "shardulthakur",
    "dlchahar": "deepakchahar",
    "nvojha": "namanojha",
    "ratripathi": "rahultripathi",
    "mktiwary": "manojtiwary",
    "rparag": "riyanparag",
    "sohetmyer": "shimronhetmyer",
    "sdube": "shivamdube",
    "rdgaikwad": "ruturajgaikwad",
    "rdchahar": "rahulchahar",
    "ppshaw": "prithvishaw",
    "vshankar": "vijayshankar",
    "sayadav": "suryakumaryadav", "mastarc": "mitchellstarc",
    "tstubbs": "tristanstubbs", "bsaisudharsan": "saisudharsan",
    "psimransingh": "prabhsimransingh", "nithishkumarreddy": "nitishkumarreddy",
    "jpinglis": "joshinglis", "pdsalt": "philsalt",
    "isodhi": "ishsodhi", "mschapman": "markchapman", "fhallen": "finnallen",
    "gdphillips": "glennphillips", "pnissanka": "pathumnissanka",
    "mtheekshana": "maheeshtheekshana", "pwhdesilva": "waninduhasaranga",
    "rpowell": "rovmanpowell", "smcurran": "samcurran", "mjansen": "marcojansen",
    "lngidi": "lungingidi", "tbavuma": "tembabavuma",
    "httector": "harrytector", "tlseifert": "timseifert", "rrhendricks": "reezahendricks",
    "akumble": "anilkumble", "scganguly": "souravganguly", "skwarne": "shanewarne",
    "mlabuschagne": "marnuslabuschagne", "rravindra": "rachinravindra", "wayoung": "willyoung",
    "schanderpaul": "shivnarinechanderpaul",
    "maleask": "michaelleask",
    "jetaylor": "jerometaylor",
    "bmscholtz": "bernardscholtz",
    "kbhurtel": "kushalbhurtel",
    "drmartyn": "damienmartyn",
    "armcbrine": "andymcbrine",
    "wdparnell": "wayneparnell",
    "snnetravalkar": "saurabhnetravalkar",
    "ojpope": "olliepope",
    "pmsiddle": "petersiddle",
    "zcrawley": "zakcrawley",
    "sjharmison": "steveharmison",
    "dpconway": "devonconway",
    "mawood": "markwood",
    "mpvaughan": "michaelvaughan",
    "mjhoggard": "matthewhoggard",
    "dssmith": "dwaynesmith",
    "jllanger": "justinlanger",
    "cdegrandhomme": "colindegrandhomme",
    "metrescothick": "marcustrescothick",
    "ndmckenzie": "neilmckenzie",
    "jlsmith": "jamiesmith",
    "spfleming": "stephenfleming",
    "kajamieson": "kylejamieson",
    "maagarwal": "mayankagarwal",
    "anortje": "anrichnortje",
    "issodhi": "ishsodhi",
    "rpburl": "ryanburl",
    "bdeleede": "basdeleede",
    "ajhosein": "akealhosein",
    "cjjordan": "chrisjordan",
    "hvpatel": "harshalpatel",
    "djhooda": "deepakhooda",
    "jmsharma": "jiteshsharma",
    "vriyer": "venkateshiyer",
    "thdavid": "timdavid",
    "tudeshpande": "tushardeshpande",
    "lhferguson": "lockieferguson",
    "lslivingstone": "liamlivingstone",
    "abagarkar": "ajitagarkar",
    "dferreira": "donovanferreira",
    "rdrickelton": "ryanrickelton",
    "dbrevis": "dewaldbrevis",
    "jgbethell": "jacobbethell",
    "bmuzarabani": "blessingmuzarabani",
}

def resolve_catalog_player(raw_name, players):
    key=norm(raw_name)
    canonical=PLAYER_ALIASES.get(key,key)
    return players.get(canonical)

unmatched_names=defaultdict(lambda:defaultdict(int))

def empty():
    return dict(runs=0,fours=0,sixes=0,wickets=0,lbwBowled=0,catches=0,stumpings=0,
      otherRunouts=0,ducks=0,dotBalls=0,maidens=0,matches=0,
      ballsFaced=0,ballsBowled=0,runsConceded=0,batDismissals=0,
      battingInnings=0,notOuts=0,highestScore=0,bowlingInnings=0,fourWicketHauls=0,fiveWicketHauls=0,tenWicketHauls=0,bestBowlingWickets=0,bestBowlingRuns=None,
      milestones={},fifties=0,hundreds=0,doubleCenturies=0,tripleCenturies=0,quadrupleCenturies=0,hauls={},threeCatchMatches=0,economyPoints=0,strikeRatePoints=0,
      directRunouts=None,lastMatchDate=None)

def download_zip(name):
    url=ROOT+name+"_json.zip"
    last_error=None
    for attempt,delay in enumerate((0,5,15,30),start=1):
        if delay: time.sleep(delay)
        req=urllib.request.Request(url,headers={"User-Agent":"AQVERO-CricketStats/1.0","Accept":"*/*"})
        try:
            with urllib.request.urlopen(req,timeout=180) as response:
                payload=response.read()
            if not payload.startswith(b"PK") or not zipfile.is_zipfile(io.BytesIO(payload)):
                preview=payload[:120].decode("utf-8","replace")
                raise zipfile.BadZipFile("Cricsheet returned a non-ZIP response: "+preview)
            return zipfile.ZipFile(io.BytesIO(payload)),url
        except Exception as exc:
            last_error=exc
            print("Download attempt",attempt,"failed for",name,str(exc)[:240])
    raise RuntimeError("Could not download valid Cricsheet archive "+name+": "+str(last_error))

def parse_file(data,source_format,players,totals,seen):
    try: m=json.loads(data)
    except Exception: return
    info=m.get("info",{})
    match_dates=info.get("dates") or []
    match_date=max((str(x) for x in match_dates if re.fullmatch(r"\d{4}-\d{2}-\d{2}",str(x))),default=None)
    mt=str(info.get("match_type","")).upper()
    season=str(info.get("season",""))
    team_type=str(info.get("team_type","")).lower()
    if source_format=="T20I" and (mt not in ("T20","T20I") or team_type!="international"): return
    if source_format=="ODI" and mt!="ODI": return
    if source_format=="Test" and mt!="TEST": return
    if source_format.startswith("IPL") and mt not in ("T20","T20I"): return
    if source_format=="IPL 2026" and season!="2026": return
    registry=info.get("registry",{}).get("people",{})
    match_seen=set()
    match_bat=defaultdict(int); match_balls=defaultdict(int); innings_runs=defaultdict(list); innings_balls_faced=defaultdict(list); innings_ducks=defaultdict(int)
    innings_not_outs=defaultdict(list); innings_bowling=defaultdict(list)
    match_bowl=defaultdict(lambda:{"w":0,"balls":0,"runs":0,"dots":0,"maidens":0,"lbw":0})
    match_field=defaultdict(lambda:{"catches":0,"stumpings":0,"directRunouts":0,"otherRunouts":0})
    for innings in m.get("innings",[]):
      innings_bat=defaultdict(int); innings_balls=defaultdict(int)
      innings_bowl=defaultdict(lambda:{"w":0,"balls":0,"runs":0})
      for over in innings.get("overs",[]):
       over_bowler=None; legal_in_over=0; conceded_in_over=0
       for d in over.get("deliveries",[]):
        batter=d.get("batter",""); bowler=d.get("bowler","")
        br=d.get("runs",{}).get("batter",0); total=d.get("runs",{}).get("total",0)
        ex=d.get("extras",{}); illegal=("wides" in ex or "noballs" in ex)
        if batter: match_seen.add(batter)
        if bowler: match_seen.add(bowler)
        if batter:
          match_bat[batter]+=br; innings_bat[batter]+=br
          if "wides" not in ex: match_balls[batter]+=1; innings_balls[batter]+=1
        if bowler:
          b=match_bowl[bowler]; ib=innings_bowl[bowler]; conceded=total-ex.get("byes",0)-ex.get("legbyes",0)-ex.get("penalty",0); b["runs"]+=conceded; ib["runs"]+=conceded
          if not illegal: b["balls"]+=1; ib["balls"]+=1; legal_in_over+=1
          conceded_in_over+=total-ex.get("byes",0)-ex.get("legbyes",0)-ex.get("penalty",0)
          if total==0: b["dots"]+=1
        for w in d.get("wickets",[]):
          kind=w.get("kind",""); out=w.get("player_out","")
          if out: match_seen.add(out)
          if kind not in ("run out","retired hurt","obstructing the field","retired out","timed out"):
            match_bowl[bowler]["w"]+=1; innings_bowl[bowler]["w"]+=1
            if kind in ("lbw","bowled"): match_bowl[bowler]["lbw"]+=1
          fielders=w.get("fielders",[])
          for f in fielders:
            fn=f.get("name","")
            if fn: match_seen.add(fn)
            if kind=="caught": match_field[fn]["catches"]+=1
            elif kind=="stumped": match_field[fn]["stumpings"]+=1
            elif kind=="run out":
              # Cricsheet does not consistently encode directness; do not guess.
              match_field[fn]["otherRunouts"]+=1
       # End of over: count maiden for bowler only when all legal balls and no runs conceded.
       if legal_in_over>=6 and conceded_in_over==0 and over.get("deliveries"):
          last_bowler=over["deliveries"][-1].get("bowler")
          if last_bowler: match_bowl[last_bowler]["maidens"]+=1
      for pname,iruns in innings_bat.items():
        innings_runs[pname].append(iruns)
        innings_balls_faced[pname].append(innings_balls[pname])
        dismissed=any(w.get("player_out")==pname and w.get("kind")!="retired hurt" for ov in innings.get("overs",[]) for d in ov.get("deliveries",[]) for w in d.get("wickets",[]))
        innings_not_outs[pname].append(not dismissed)
        if iruns==0 and innings_balls[pname]>0 and any(w.get("player_out")==pname and w.get("kind")!="retired hurt" for ov in innings.get("overs",[]) for d in ov.get("deliveries",[]) for w in d.get("wickets",[])):
          innings_ducks[pname]+=1
      for pname,figures in innings_bowl.items():
        innings_bowling[pname].append(figures)
    # Only scorecard participants are added. Map their names to the curated directory.
    for rawname in match_seen:
      matched=resolve_catalog_player(rawname,players)
      if not matched:
        unmatched_names[source_format][rawname]+=1
        continue
      name,country,role=matched
      pk=name+"|"+country
      if pk not in totals[source_format]: totals[source_format][pk]=empty()
      s=totals[source_format][pk]
      if rawname in match_bat:
        s["battingInnings"]+=len(innings_runs[rawname]); s["notOuts"]+=sum(innings_not_outs[rawname]); s["highestScore"]=max(s["highestScore"],max(innings_runs[rawname],default=0))
        runs=match_bat[rawname]; balls=match_balls[rawname]
        s["runs"]+=runs; s["ballsFaced"]+=balls
        s["ducks"]+=innings_ducks[rawname]
        for inn in m.get("innings",[]):
          for ov in inn.get("overs",[]):
            for d in ov.get("deliveries",[]):
              if d.get("batter")==rawname:
                if d.get("runs",{}).get("batter")==4: s["fours"]+=1
                if d.get("runs",{}).get("batter")==6: s["sixes"]+=1
        for innings_score in innings_runs[rawname]:
          if 50 <= innings_score < 100: s["fifties"]+=1
          elif 100 <= innings_score < 200: s["hundreds"]+=1
          elif 200 <= innings_score < 300: s["doubleCenturies"]+=1
          elif 300 <= innings_score < 400: s["tripleCenturies"]+=1
          elif innings_score >= 400: s["quadrupleCenturies"]+=1
          for threshold in (25,30,50,75,90,100,140,150,200,250,300,400):
            if innings_score>=threshold: s["milestones"][str(threshold)]=s["milestones"].get(str(threshold),0)+1
        s["batDismissals"]+=sum(1 for inn in m.get("innings",[]) for ov in inn.get("overs",[]) for d in ov.get("deliveries",[]) for w in d.get("wickets",[]) if w.get("player_out")==rawname and w.get("kind")!="retired hurt")
      if rawname in match_bowl:
        b=match_bowl[rawname]
        s["bowlingInnings"]+=len(innings_bowling[rawname])
        s["fourWicketHauls"]+=sum(1 for figures in innings_bowling[rawname] if figures["w"]==4)
        s["fiveWicketHauls"]+=sum(1 for figures in innings_bowling[rawname] if figures["w"]>=5)
        if source_format=="Test" and b["w"]>=10: s["tenWicketHauls"]+=1
        s["wickets"]+=b["w"]
        for figures in innings_bowling[rawname]:
          if figures["w"]>s["bestBowlingWickets"] or (figures["w"]==s["bestBowlingWickets"] and figures["w"]>0 and (s["bestBowlingRuns"] is None or figures["runs"]<s["bestBowlingRuns"])):
            s["bestBowlingWickets"]=figures["w"]
            s["bestBowlingRuns"]=figures["runs"]
        s["lbwBowled"]+=b["lbw"]
        s["dotBalls"]+=b["dots"]; s["maidens"]+=b["maidens"]
        s["ballsBowled"]+=b["balls"]; s["runsConceded"]+=b["runs"]
        # Award only the highest qualifying haul tier in a match.
        tiers=(3,4,5) if source_format in ("T20I","IPL","IPL 2026") else (4,5,6,10)
        eligible=[h for h in tiers if b["w"]>=h]
        if eligible:
          h=max(eligible)
          s["hauls"][str(h)]=s["hauls"].get(str(h),0)+1
      if rawname in match_field:
        for k,v in match_field[rawname].items():
          if k!="directRunouts": s[k]+=v
        if match_field[rawname]["catches"]>=3: s["threeCatchMatches"]+=1
      # Match-level rate bonuses. These are accumulated only after checking
      # the format's minimum participation and role rules.
      if rawname in match_bat:
        if source_format in ("T20I","IPL","IPL 2026") and role!="Bowler" and match_balls[rawname]>=1:
          sr=100*match_bat[rawname]/match_balls[rawname]
          s["strikeRatePoints"] += 6 if sr>170 else 4 if sr>150 else 2 if sr>=130 else -2 if 60<=sr<=70 else -4 if 50<=sr<60 else -6 if sr<50 else 0
        elif source_format=="ODI" and role!="Bowler" and match_balls[rawname]>=20:
          sr=100*match_bat[rawname]/match_balls[rawname]
          s["strikeRatePoints"] += 6 if sr>140 else 4 if sr>120 else 2 if sr>=100 else -2 if 40<=sr<=50 else -4 if 30<=sr<40 else -6 if sr<30 else 0
        elif source_format=="Test":
          for runs_in_innings,balls_in_innings in zip(innings_runs[rawname],innings_balls_faced[rawname]):
            if balls_in_innings>=25:
              sr=100*runs_in_innings/balls_in_innings
              s["strikeRatePoints"] += 10 if sr>150 else 8 if sr>125 else 6 if sr>100 else 4 if sr>=80 else 0
      if rawname in match_bowl and source_format in ("T20I","IPL","IPL 2026","ODI"):
        b=match_bowl[rawname]
        min_balls=12 if source_format in ("T20I","IPL","IPL 2026") else 30
        if b["balls"]>=min_balls:
          economy=6*b["runs"]/b["balls"]
          if source_format in ("T20I","IPL","IPL 2026"):
            s["economyPoints"] += 6 if economy<5 else 4 if economy<6 else 2 if economy<=7 else 0 if economy<10 else -2 if economy<=11 else -4 if economy<=12 else -6
          else:
            s["economyPoints"] += 6 if economy<2.5 else 4 if economy<3.5 else 2 if economy<=4.5 else 0 if economy<7 else -2 if economy<=8 else -4 if economy<=9 else -6
      s["matches"]+=1
      if match_date and (not s["lastMatchDate"] or match_date>s["lastMatchDate"]): s["lastMatchDate"]=match_date
    seen[source_format].add(os.path.basename(current_file))

def main():
    players=catalog_players()
    totals=defaultdict(dict); seen=defaultdict(set); sources={}
    feeds=[("ODI","odis"),("Test","tests"),("T20I","t20s"),("IPL","ipl"),("IPL 2026","ipl")]
    requested=os.environ.get("CRICKET_STATS_FORMAT","").strip()
    if requested:
      requested_formats=[x.strip().lower() for x in requested.split(",") if x.strip()]
      available={item[0].lower() for item in feeds}
      invalid=[x for x in requested_formats if x not in available]
      if invalid:
        raise ValueError("Unsupported CRICKET_STATS_FORMAT: "+", ".join(invalid))
      feeds=[item for item in feeds if item[0].lower() in requested_formats]
      print("TARGETED FORMAT REFRESH:",", ".join(item[0] for item in feeds))
    else:
      print("FULL FORMAT REFRESH: all formats")
    for fmt,archive in feeds:
      z,url=download_zip(archive); sources[fmt]=url
      for entry in z.namelist():
        if not entry.lower().endswith(".json"): continue
        global current_file
        current_file=entry
        try: parse_file(z.read(entry),fmt,players,totals,seen)
        except Exception as e: print("Skipping",entry,fmt,str(e)[:180])
      print(fmt,"players",len(totals[fmt]),"matches",len(seen[fmt]))
      print(fmt,"MATCHED DIRECTORY PLAYERS:",", ".join(sorted(pk.split("|",1)[0] for pk in totals[fmt])))
      print(fmt,"UNMATCHED CRICSHEET NAMES:",json.dumps(sorted(unmatched_names[fmt].items(),key=lambda x:(-x[1],x[0]))[:100],ensure_ascii=False))
    rows=[]
    for fmt,by_player in totals.items():
      for pk,s in by_player.items():
        name,country=pk.split("|",1)
        stats={k:v for k,v in s.items() if k not in ("matches","ballsFaced","ballsBowled","runsConceded","batDismissals")}
        stats["lastMatchDate"]=s.get("lastMatchDate")
        stats["battingAverage"]=round(s["runs"]/s["batDismissals"],2) if s["batDismissals"] else None
        stats["strikeRate"]=round(100*s["runs"]/s["ballsFaced"],2) if s["ballsFaced"] else None
        stats["economy"]=round(6*s["runsConceded"]/s["ballsBowled"],2) if s["ballsBowled"] else None
        stats["bowlingAverage"]=round(s["runsConceded"]/s["wickets"],2) if s["wickets"] else None
        stats["bowlingStrikeRate"]=round(s["ballsBowled"]/s["wickets"],2) if s["wickets"] else None
        stats["bestBowlingFigures"]=str(s["bestBowlingWickets"])+"/"+str(s["bestBowlingRuns"]) if s["bestBowlingRuns"] is not None else None
        rows.append(dict(player_key=pk,player_name=name,country=country,format=fmt,stats=stats,
          matches=s["matches"],source_name="Cricsheet",source_url=sources[fmt],
          synced_at=datetime.datetime.now(datetime.timezone.utc).isoformat()))
    endpoint=SUPABASE_URL+"/rest/v1/cricket_player_stats_feed?on_conflict=player_key,format"
    for i in range(0,len(rows),100):
      req=urllib.request.Request(endpoint,data=json.dumps(rows[i:i+100]).encode(),
        headers={**HEADERS,"Prefer":"resolution=merge-duplicates,return=minimal"},method="POST")
      with urllib.request.urlopen(req,timeout=60) as response: print("Upsert batch",i//100+1,response.status)
    dated_rows=sum(1 for row in rows if row["stats"].get("lastMatchDate"))
    verified_players={row["player_key"] for row in rows if row["stats"].get("lastMatchDate") and row["stats"]["lastMatchDate"]>="2011-01-01" and row["matches"]>0}
    print("Rows with a recorded last-match date:",dated_rows,"/",len(rows))
    print("Players with a source-confirmed appearance on/after 2011-01-01:",len(verified_players))
    print("Synced rows:",len(rows))

if __name__=="__main__": main()
