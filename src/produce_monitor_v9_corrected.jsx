import { useState, useRef, useEffect } from "react";

// ─── TIER META ────────────────────────────────────────────────────────────────
const TIER_META = {
  conventional:    { label:"Conventional",    short:"Conv.",  color:"#5F5E5A", bg:"#F1EFE8", border:"#C5C3BA", note:"Standard production — field-grown or basic greenhouse. Import or local." },
  hydroponic:      { label:"Hydroponic / CEA",short:"Hydro.", color:"#0C447C", bg:"#E6F1FB", border:"#7EB8F7", note:"Controlled environment agriculture. NL greenhouse or UAE vertical farm." },
  organic:         { label:"Organic",         short:"Org.",   color:"#1B5E20", bg:"#E8F5E9", border:"#81C784", note:"EU or UAE certified organic production. GlobalGAP organic or equivalent." },
  premium_branded: { label:"Premium branded", short:"Brand.", color:"#633806", bg:"#FAEEDA", border:"#F5A623", note:"Named premium brand — Pure Harvest, Bustanica, Prince de Bretagne, etc." },
};

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const CONF = {
  verified: { label:"Live data",  dot:"#1D9E75", bg:"#E1F5EE", color:"#085041", tip:"Scraped live from Carrefour UAE / LuLu" },
  estimated:{ label:"Estimated",  dot:"#F5A623", bg:"#FAEEDA", color:"#633806", tip:"Derived from FAO GIEWS / Tridge comparable data" },
  modeled:  { label:"Modeled",    dot:"#378ADD", bg:"#E6F1FB", color:"#0C447C", tip:"Calculated from known GCC margin ratios" },
  none:     { label:"No data",    dot:"#C5C3BA", bg:"#F1EFE8", color:"#B4B2A9", tip:"Not yet available for this market" },
};
const PFMT = {
  loose_kg: { label:"Loose / Bulk",      icon:"ti-stack",        bg:"#F1EFE8", color:"#5F5E5A", uLabel:"kg" },
  per_head: { label:"Per head / unit",   icon:"ti-circle",       bg:"#E1F5EE", color:"#085041", uLabel:"head" },
  leaves_kg:{ label:"Individual leaves", icon:"ti-leaf",         bg:"#E8F5E9", color:"#1B5E20", uLabel:"kg" },
  punnet:   { label:"Punnet (MAP)",      icon:"ti-box",          bg:"#E6F1FB", color:"#0C447C", uLabel:"pack" },
  bag_map:  { label:"Bag (MAP)",         icon:"ti-shopping-bag", bg:"#EDE7F6", color:"#4527A0", uLabel:"pack" },
  vine_pack:{ label:"Vine / Truss pack", icon:"ti-plant-2",      bg:"#FFF3E0", color:"#E65100", uLabel:"pack" },
};
const STATUS_M = {
  established:{ label:"Established", bg:"#E1F5EE", color:"#085041" },
  growing:    { label:"Growing",     bg:"#E6F1FB", color:"#0C447C" },
  entering:   { label:"Entering",    bg:"#FAEEDA", color:"#633806" },
  not_in_gcc: { label:"Not in GCC",  bg:"#F1EFE8", color:"#B4B2A9" },
};
const PERSONAS = [
  { id:"importer", label:"Importer / Distributor", icon:"ti-ship",           color:"#378ADD", bg:"#E6F1FB", tagline:"What should I be paying?" },
  { id:"horeca",   label:"HORECA Procurement",     icon:"ti-building-store", color:"#D85A30", bg:"#FAEEDA", tagline:"Am I overpaying vs market?" },
  { id:"producer", label:"Local Producer",         icon:"ti-plant",          color:"#1D9E75", bg:"#E1F5EE", tagline:"What should I be charging?" },
];
const GCC_MKTS = [
  { id:"uae", label:"UAE (Dubai)",      emoji:"🇦🇪", mult:1.00, note:"Primary source — live scraped retail" },
  { id:"ksa", label:"KSA (Riyadh)",     emoji:"🇸🇦", mult:1.18, note:"Est. — higher import duties + logistics" },
  { id:"kwt", label:"Kuwait City",      emoji:"🇰🇼", mult:1.25, note:"Est. — premium market, lower volumes" },
  { id:"qat", label:"Qatar (Doha)",     emoji:"🇶🇦", mult:1.15, note:"Est. — partial re-export via Dubai" },
  { id:"omn", label:"Oman (Muscat)",    emoji:"🇴🇲", mult:1.08, note:"Est. — partial UAE re-export" },
  { id:"bhr", label:"Bahrain (Manama)", emoji:"🇧🇭", mult:1.20, note:"Est. — small market, high shelf premium" },
];
const MONTHS_S = ["Jun","Jul","Aug","Sep","Oct","Nov","Dec","Jan","Feb","Mar","Apr","May"];
const SC = { fob:"#888780", landed:"#378ADD", wholesale:"#1D9E75", retail:"#D85A30" };
const SL = { fob:"FOB", landed:"Landed", wholesale:"Wholesale", retail:"Retail" };
const ANOM_C = { margin:{color:"#A32D2D",bg:"#FCEBEB"}, price_spike:{color:"#854F0B",bg:"#FAEEDA"}, volume_drop:{color:"#185FA5",bg:"#E6F1FB"}, supply_risk:{color:"#5F1C8A",bg:"#F3E5F5"} };
const PRESSURE_META = { 0:{label:"Low",color:"#085041",bg:"#E1F5EE"}, 1:{label:"Med",color:"#633806",bg:"#FAEEDA"}, 2:{label:"High",color:"#791F1F",bg:"#FCEBEB"} };
const SIGNAL_META = { abundant:{label:"Supply abundant",color:"#085041",bg:"#E1F5EE",icon:"ti-trending-down"}, balanced:{label:"Supply balanced",color:"#5F5E5A",bg:"#F1EFE8",icon:"ti-minus"}, tight:{label:"Supply tight",color:"#791F1F",bg:"#FCEBEB",icon:"ti-trending-up"} };
const NO_GCC = "This variety is not yet commercially established in the GCC/UAE market. Price data unavailable. We are monitoring import and production trends.";
const FORECAST_DISCLAIMER = "Price forecasting in fresh produce is not reliable. Too many variables — weather events, logistics disruptions, currency shifts, geopolitical factors — make accurate price predictions impractical. What we show here is historical seasonal behaviour and known risk factors, not a price forecast.";

// ─── SUPPLIERS (with per-supplier scorecard) ──────────────────────────────────
// scorecard: rel=reliability, qual=quality, transit=days FOB→Al Aweer, rej=rejection%, consistency=FOB price stability 0-100
// composite score = rel×0.25 + qual×0.35 + (100−rej×8)×0.25 + consistency×0.15
const SUPPLIERS = {
  NL:[
    { id:"nl01", name:"The Greenery",       city:"Rotterdam",  website:"https://www.thegreenery.com",           certs:["GlobalGAP","GRASP","MPS"],         products:["lettuce","tomato","cucumber","capsicum"],  scorecard:{rel:93,qual:95,transit:7,rej:0.9,consistency:88} },
    { id:"nl02", name:"Harvest House",      city:"Maasdijk",   website:"https://www.harvesthouse.nl",           certs:["GlobalGAP","MPS-A","Rainforest Alliance"], products:["tomato","pepper","cucumber"],       scorecard:{rel:89,qual:94,transit:7,rej:1.2,consistency:85} },
    { id:"nl03", name:"Prominent",          city:"Monster",    website:"https://www.prominent.nl",              certs:["GlobalGAP","GRASP","MPS-SQ"],       products:["tomato","cherry tomato","capsicum"],       scorecard:{rel:91,qual:96,transit:7,rej:1.0,consistency:87} },
    { id:"nl04", name:"Van Geest",          city:"Poeldijk",   website:"https://www.vangeest.nl",               certs:["GlobalGAP","BRC"],                  products:["lettuce","herbs","baby leaf"],             scorecard:{rel:90,qual:93,transit:7,rej:1.5,consistency:82} },
    { id:"nl05", name:"AFC Growers",        city:"Westland",   website:"https://www.afcgrowers.nl",             certs:["GlobalGAP","GRASP"],                products:["lettuce","tomato"],                        scorecard:{rel:88,qual:92,transit:7,rej:1.6,consistency:80} },
    { id:"nlD",  name:"More NL suppliers →",city:"",           website:"https://www.groentenfruithuis.nl/en/members", certs:[], products:[], dir:true },
  ],
  ES:[
    { id:"es01", name:"Anecoop",            city:"Valencia",   website:"https://www.anecoop.com",               certs:["GlobalGAP","IFS Food","GRASP"],     products:["tomato","cucumber","capsicum","lettuce"],  scorecard:{rel:88,qual:91,transit:5,rej:1.8,consistency:83} },
    { id:"es02", name:"Grupo Agroponiente", city:"Almería",    website:"https://www.agroponiente.com",          certs:["GlobalGAP","GRASP","BRC"],          products:["tomato","capsicum","cucumber"],            scorecard:{rel:86,qual:90,transit:5,rej:2.1,consistency:79} },
    { id:"es03", name:"Hortoponiente",      city:"El Ejido",   website:"https://www.hortoponiente.com",         certs:["GlobalGAP","IFS"],                  products:["tomato","capsicum","lettuce"],             scorecard:{rel:85,qual:89,transit:5,rej:2.3,consistency:78} },
    { id:"es04", name:"BioSol Fresh",       city:"Murcia",     website:"https://www.biosolfresh.com",           certs:["GlobalGAP","Organic EU"],           products:["lettuce","tomato","herbs"],                scorecard:{rel:84,qual:91,transit:5,rej:1.9,consistency:81} },
    { id:"esD",  name:"More ES suppliers →",city:"",           website:"https://www.fepex.es/paginas/empresas-asociadas", certs:[], products:[], dir:true },
  ],
  MA:[
    { id:"ma01", name:"Delassus Group",     city:"Meknès",     website:"https://www.delassus.com",              certs:["GlobalGAP","IFS Food","GRASP"],     products:["tomato","citrus","pepper"],                scorecard:{rel:82,qual:86,transit:4,rej:2.8,consistency:74} },
    { id:"ma02", name:"Azura Group",        city:"Agadir",     website:"https://www.azura-group.com",           certs:["GlobalGAP","GRASP","Tesco Nurture"],products:["tomato","cherry tomato","pepper"],         scorecard:{rel:80,qual:85,transit:4,rej:2.9,consistency:72} },
    { id:"ma03", name:"Idyl",               city:"Agadir",     website:"https://www.idyl.com",                  certs:["GlobalGAP","BRC","IFS"],            products:["tomato","pepper","courgette"],             scorecard:{rel:81,qual:87,transit:4,rej:2.6,consistency:75} },
    { id:"maD",  name:"More MA suppliers →",city:"",           website:"https://www.eacce.org.ma",              certs:[], products:[], dir:true },
  ],
  IT:[
    { id:"it01", name:"Orogel Fresco",      city:"Cesena",     website:"https://www.orogelfresco.it",           certs:["GlobalGAP","BRC"],                  products:["lettuce","herbs","baby leaf"],             scorecard:{rel:85,qual:93,transit:8,rej:1.8,consistency:79} },
    { id:"it02", name:"Consorzio Agrobio",  city:"Lazio",      website:"https://www.agrobio.it",                certs:["Organic EU","GlobalGAP"],           products:["lettuce","radicchio","rocket"],            scorecard:{rel:83,qual:94,transit:8,rej:2.0,consistency:77} },
    { id:"itD",  name:"More IT suppliers →",city:"",           website:"https://www.freshplaza.it",             certs:[], products:[], dir:true },
  ],
  FR:[
    { id:"fr01", name:"Prince de Bretagne", city:"Brittany",   website:"https://www.princedebretagne.com",      certs:["GlobalGAP","IFS","Label Rouge"],    products:["lettuce","frisée","oakleaf"],              scorecard:{rel:87,qual:95,transit:8,rej:1.6,consistency:84} },
    { id:"fr02", name:"Savéol",             city:"Plougastel", website:"https://www.saveol.com",                certs:["GlobalGAP","MPS","Label Rouge"],    products:["tomato","lettuce","herbs"],                scorecard:{rel:88,qual:94,transit:8,rej:1.5,consistency:85} },
    { id:"frD",  name:"More FR suppliers →",city:"",           website:"https://www.interfel.com",              certs:[], products:[], dir:true },
  ],
  BE:[
    { id:"be01", name:"Greenyard Fresh",    city:"Antwerp",    website:"https://www.greenyard.group",           certs:["GlobalGAP","BRC","IFS"],            products:["endive","lettuce","chicory"],              scorecard:{rel:90,qual:96,transit:8,rej:1.0,consistency:88} },
    { id:"be02", name:"Inova Fresh",        city:"Ghent",      website:"https://www.inovafresh.be",             certs:["GlobalGAP","GRASP"],                products:["endive","chicory","lettuce"],              scorecard:{rel:88,qual:94,transit:8,rej:1.2,consistency:86} },
    { id:"beD",  name:"More BE suppliers →",city:"",           website:"https://www.vlam.be",                   certs:[], products:[], dir:true },
  ],
  EG:[
    { id:"eg01", name:"HEIA Egypt members", city:"Cairo",      website:"https://www.heiaegypt.com/members",     certs:["GlobalGAP"],                        products:["tomato","onion","potato","pepper"],        scorecard:{rel:81,qual:84,transit:4,rej:3.5,consistency:70} },
    { id:"eg02", name:"Nile Pride Exports", city:"Cairo",      website:"https://www.nilepride.com",             certs:["GlobalGAP"],                        products:["tomato","onion","potato"],                 scorecard:{rel:80,qual:83,transit:4,rej:3.8,consistency:68} },
    { id:"egD",  name:"More EG suppliers →",city:"",           website:"https://www.heiaegypt.com",             certs:[], products:[], dir:true },
  ],
  JO:[
    { id:"jo01", name:"Jordan Fresh",       city:"Amman",      website:"https://www.jordanfresh.com",           certs:["GlobalGAP"],                        products:["tomato","cucumber","pepper"],              scorecard:{rel:80,qual:84,transit:2,rej:3.5,consistency:72} },
    { id:"joD",  name:"More JO suppliers →",city:"",           website:"https://www.jaexport.org",              certs:[], products:[], dir:true },
  ],
  AE:[
    { id:"ae01", name:"Pure Harvest Smart Farms", city:"Abu Dhabi", website:"https://www.pureharvestsmartfarms.com", certs:["GlobalGAP","GRASP","SQF"], products:["tomato","cucumber","leafy greens","herbs"], scorecard:{rel:97,qual:98,transit:1,rej:0.3,consistency:96} },
    { id:"ae02", name:"Bustanica",           city:"Dubai",      website:"https://www.bustanica.com",             certs:["GlobalGAP","ISO 22000"],            products:["lettuce","baby leaf","herbs","rocket"],    scorecard:{rel:96,qual:97,transit:1,rej:0.4,consistency:95} },
    { id:"ae03", name:"Emirates Bio Farm",   city:"Al Ain",     website:"https://www.emiratesbio.com",           certs:["Organic UAE","GlobalGAP"],          products:["lettuce","vegetables","herbs"],            scorecard:{rel:93,qual:95,transit:1,rej:0.8,consistency:90} },
    { id:"ae04", name:"Al Rawdah Farms",     city:"Abu Dhabi",  website:"https://www.alrawdah.ae",               certs:["GlobalGAP"],                        products:["lettuce","cucumber","tomato"],             scorecard:{rel:91,qual:93,transit:1,rej:1.0,consistency:88} },
  ],
  IR:[
    { id:"irD",  name:"Iran agri-food exporters", city:"Tehran", website:"https://www.tpo.ir",                  certs:[], products:["tomato","cucumber","onion"], dir:true },
  ],
};
function getSup(cc){ return SUPPLIERS[cc]||[]; }
function supScore(s){ return Math.round(s.rel*.25+s.qual*.35+(100-s.rej*8)*.25+s.consistency*.15); }

// ─── METHODOLOGY DATA ─────────────────────────────────────────────────────────
const METHODOLOGY = [
  { channel:"Retail (UAE)",         source:"Carrefour UAE, LuLu, Kibsons, Noon Grocery", url:"https://www.carrefouruae.com", freq:"Daily scrape",   conf:"verified",  note:"Live price scraping of online store product pages. ~85% of UAE organised retail." },
  { channel:"Wholesale (Al Aweer)", source:"Trader submissions + FAO GIEWS comparable",  url:"https://www.dm.gov.ae/al-aweer-market", freq:"Weekly", conf:"estimated", note:"Estimated from trader network. Partner-verified API integration in development." },
  { channel:"FOB (origin price)",   source:"FAO GIEWS, Tridge, Wikifarmer",              url:"https://www.fao.org/giews/en", freq:"Weekly",          conf:"modeled",   note:"Modeled from published international price indices and known margin ratios." },
  { channel:"Landed cost (CIF Dubai)", source:"Derived calculation",                     url:"",                             freq:"Weekly",          conf:"modeled",   note:"FOB + estimated freight (historical avg by origin) + insurance + customs duty." },
  { channel:"GCC non-UAE markets",  source:"UAE price × market multiplier",              url:"",                             freq:"Weekly",          conf:"modeled",   note:"Estimated using UAE prices × market-specific multipliers. Not independently verified." },
];

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function seededRnd(s){ let x=s; return ()=>{ x=Math.sin(x)*43758.5453; return x-Math.floor(x); }; }
function genTrend(chain){
  const base=chain.fob||chain.wholesale||5;
  const r=seededRnd(base*17+3);
  return ["fob","landed","wholesale","retail"].map(k=>{
    const v=chain[k]; if(!v) return null;
    return MONTHS_S.map((_,i)=>parseFloat((v*(1+Math.sin(i*.52+base)*.13+(r()-.5)*.08)).toFixed(2)));
  });
}
function applyTierMult(chain, mult){
  return Object.fromEntries(Object.entries(chain).map(([k,v])=>[k, v?parseFloat((v*mult).toFixed(2)):null]));
}

// ─── DEFAULT TIERS for stub varieties ─────────────────────────────────────────
const STUB_TIERS = {
  conventional:    { mult:1.00, available:true,  note:"Standard imported product" },
  hydroponic:      { mult:1.35, available:false, note:"Data in progress" },
  organic:         { mult:1.50, available:false, note:"Data in progress" },
  premium_branded: { mult:1.60, available:false, note:"Data in progress" },
};

// ─── CROP DATA ─────────────────────────────────────────────────────────────────
// Each variety: full data (8 showcase) or stub (remainder with basic numbers)
// tiers: mult applied to base chain for pricing; available=false = greyed-out pill

const CROPS = [

  // ══════════════ LETTUCE ══════════════════════════════════════════════════════
  { id:"lettuce", label:"Lettuce & Salad Greens", emoji:"🥬", category:"Leafy", status:"live",
    desc:"21 varieties · 2 groups · Whole lettuce, Packed leaves",
    groups:[

      // ── L2: WHOLE LETTUCE ──────────────────────────────────────────────────
      { id:"whole_lettuce", label:"Whole lettuce",
        desc:"Any variety bought as a complete plant — heads, rosettes, loose-leaf heads, chicons. Priced per head/unit or per kg (loose wholesale).",
        varieties:[

          // ── ICEBERG — FULL DATA ────────────────────────────────────────────
          { id:"iceberg", label:"Iceberg", status:"established", gcclisted:true,
            marketNote:"Most traded lettuce in UAE by volume. NL MAP heads achieve 14-day shelf life. Priced per head in retail, per kg in wholesale.",
            presentations:[
              { id:"ph", fmt:"per_head", label:"Whole head (shrink-wrap)", weight:"~500–600g/head", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:1.8,share:50},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:1.4,share:35},{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:1.6,share:15}],
                chain:{fob:1.1,landed:1.7,wholesale:2.8,retail:7.5},
                conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail:"verified"},
                margin:{landed:55,wholesale:65,retail:168},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"Standard NL/Spain/Morocco import. 14-day MAP shelf life." },
                  hydroponic:      { mult:1.30, available:true,  note:"UAE Bustanica CEA production. Year-round. AED 9.50–11.00/head at Kibsons." },
                  organic:         { mult:1.45, available:true,  note:"EU organic certified import from NL or Spain. Limited UAE listing." },
                  premium_branded: { mult:1.55, available:false, note:"No established premium branded iceberg SKU in UAE yet." },
                },
                season:[1,1,1,0,0,0,0,0,1,1,1,1], seasonalPressure:[0,0,1,2,2,1,0,0,0,1,1,0],
                riskFactors:["European heatwaves Jul–Sep reduce field yields","NL greenhouse energy costs rising, impacting FOB","UAE summer demand stable — indoor production fills gap"],
                signals:{supply:"abundant", narrative:"Morocco new season normalising. Spain summer incoming. NL greenhouse stable."},
                anomaly:null, alert:false,
                scorecard:{NL:{rel:92,qual:95,transit:7,rej:1.2},ES:{rel:88,qual:90,transit:5,rej:2.1},AE:{rel:96,qual:95,transit:1,rej:0.5}},
                insight:"Primary retail format at Carrefour and LuLu — AED 6.95–8.50/head conventional. Hydroponic UAE local at AED 9.50–11.00.",
                patternNote:"Retail price stable. Spain eases 5–8% Jul–Aug. Ramadan +8–12% uplift Jan–Mar.",
                horecaCost:8.5,horecaBenchmark:7.5,horecaUsage:"Burger wraps, base salads, high-volume prep",horecaRisk:"low",localPremium:5,localShare:15 },
              { id:"lk", fmt:"loose_kg", label:"Loose bulk", weight:"per kg", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:1.8,share:45},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:1.4,share:35},{flag:"🇲🇦",name:"Morocco",cc:"MA",fob:1.1,share:20}],
                chain:{fob:1.8,landed:2.8,wholesale:4.2,retail:null},
                conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail:"none"},
                margin:{landed:56,wholesale:50,retail:null},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"Loose wholesale channel. Al Aweer and traditional retail." },
                  hydroponic:      { mult:1.28, available:true,  note:"UAE local hydroponic — Bustanica sells at AED 5.20–5.80/kg loose to HORECA." },
                  organic:         { mult:1.42, available:false, note:"Organic loose not established in UAE wholesale yet." },
                  premium_branded: { mult:1.50, available:false, note:"No bulk branded channel." },
                },
                season:[1,1,1,0,0,0,0,0,1,1,1,1], seasonalPressure:[0,0,1,2,2,1,0,0,0,1,1,0],
                riskFactors:["Spain field crop heat damage Jul–Sep","Morocco quality rejection rate 3.4% — monitor carefully"],
                signals:{supply:"abundant", narrative:"Spain summer peak approaching. Wholesale prices easing toward Jun–Aug trough."},
                anomaly:null, alert:false,
                scorecard:{NL:{rel:92,qual:95,transit:7,rej:1.2},ES:{rel:88,qual:90,transit:5,rej:2.1},MA:{rel:78,qual:82,transit:4,rej:3.4}},
                insight:"Sold loose by weight at Al Aweer and traditional retail. NL dominates bulk supply.",
                patternNote:"Wholesale price eases 5–8% Jul–Aug on Spanish peak. Firms Oct–Nov.",
                horecaCost:5.1,horecaBenchmark:4.8,horecaUsage:"Burger wraps, base salads, hotel catering",horecaRisk:"low",localPremium:-8,localShare:12 },
            ]
          },

          // ── LITTLE GEM — FULL DATA ─────────────────────────────────────────
          { id:"little_gem", label:"Little Gem", status:"established", gcclisted:true,
            marketNote:"Compact sweet romaine. Fine dining HORECA staple. UK name: Little Gem; some EU markets: Mini Romaine. NL = quality; Morocco = cost alternative.",
            presentations:[
              { id:"ph", fmt:"per_head", label:"Single head", weight:"~150–200g/head", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:3.8,share:50},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:3.1,share:40},{flag:"🇲🇦",name:"Morocco",cc:"MA",fob:2.6,share:10}],
                chain:{fob:0.7,landed:1.0,wholesale:1.8,retail:8.5},
                conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail:"verified"},
                margin:{landed:43,wholesale:80,retail:372},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"NL or Spain import. AED 7.95–9.50/head at retail." },
                  hydroponic:      { mult:1.38, available:true,  note:"NL hydroponic greenhouse. Superior consistency. AED 11–13/head. Kibsons stocks regularly." },
                  organic:         { mult:1.52, available:true,  note:"EU organic certified. Available sporadically at Kibsons. AED 12–14/head." },
                  premium_branded: { mult:1.65, available:false, note:"No established premium branded Little Gem in UAE yet." },
                },
                season:[1,1,1,0,0,0,0,0,0,1,1,1], seasonalPressure:[0,0,1,2,2,1,0,0,0,0,1,1],
                riskFactors:["NL cold snaps Jan–Mar spike FOB 15–25%","Summer supply gap Jun–Aug as NL switches crops","Morocco quality rejection rate 3.2%"],
                signals:{supply:"tight", narrative:"FOB Netherlands +22% — cold snap. Morocco bridging at AED 2.60 FOB. Spain recommended as primary alternative."},
                anomaly:{type:"price_spike",msg:"FOB Netherlands +22% in 3 weeks — cold snap. Morocco available at AED 2.60 FOB — 32% saving. Check scorecard before switching."}, alert:true,
                scorecard:{NL:{rel:94,qual:97,transit:7,rej:0.9},ES:{rel:89,qual:93,transit:5,rej:1.6},MA:{rel:79,qual:83,transit:4,rej:3.2}},
                insight:"AED 7.95–9.50/head conventional. Hydroponic NL at AED 11–13. Organic sporadic at Kibsons AED 12–14.",
                patternNote:"Tightest Dec–Feb and Jul–Aug. Best buying: Oct–Nov and Mar–May.",
                horecaCost:11.2,horecaBenchmark:9.5,horecaUsage:"Whole-head fine dining, grilled gem, salad starters",horecaRisk:"high",localPremium:28,localShare:5 },
              { id:"tp", fmt:"punnet", label:"Twin-pack (2 heads)", weight:"~350g", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:3.8,share:65},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:3.1,share:35}],
                chain:{fob:1.3,landed:1.9,wholesale:3.2,retail:18.5},
                conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail:"verified"},
                margin:{landed:46,wholesale:68,retail:478},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"NL/Spain MAP twin-pack. Carrefour/Kibsons AED 16.95–19.95." },
                  hydroponic:      { mult:1.35, available:true,  note:"NL hydroponic twin-pack. AED 22–25. Kibsons premium listing." },
                  organic:         { mult:1.50, available:false, note:"Organic twin-pack not yet established in UAE retail." },
                  premium_branded: { mult:1.60, available:false, note:"No established branded twin-pack in UAE." },
                },
                season:[1,1,1,0,0,0,0,0,0,1,1,1], seasonalPressure:[0,0,1,2,2,1,0,0,0,0,1,1],
                riskFactors:["Tied to NL supply chain — same cold snap risk","MAP packaging adds AED 1.50/pack vs loose equivalent"],
                signals:{supply:"tight", narrative:"Same supply pressure as loose format. MAP provides some shelf-life buffer vs transport disruption."},
                anomaly:null, alert:false,
                scorecard:{NL:{rel:94,qual:97,transit:7,rej:0.9},ES:{rel:89,qual:93,transit:5,rej:1.6}},
                insight:"Fastest-growing retail SKU in premium salad section. Retail price more stable than loose.",
                patternNote:"Retail format price insulated from short-term spikes. Seasonal effect muted by quarterly contracts.",
                horecaCost:16.5,horecaBenchmark:15.0,horecaUsage:"Pre-portioned fine dining mise en place",horecaRisk:"medium",localPremium:32,localShare:4 },
            ]
          },

          // ── LOLLO ROSSA — FULL DATA ────────────────────────────────────────
          { id:"lollo_rossa", label:"Lollo Rossa", status:"established", gcclisted:true,
            marketNote:"Red frilled leaves. Italy and NL dominant. 4–5 day shelf life makes timing critical. Multiple formats: loose wholesale, per-head retail, individual leaves for fine dining, MAP bag for premium shelf.",
            presentations:[
              { id:"lk", fmt:"loose_kg", label:"Loose bulk", weight:"per kg", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:4.1,share:55},{flag:"🇮🇹",name:"Italy",cc:"IT",fob:3.5,share:30},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:3.0,share:15}],
                chain:{fob:4.1,landed:5.9,wholesale:9.2,retail:null},
                conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail:"none"},
                margin:{landed:44,wholesale:56,retail:null},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"NL or Italy conventional. HORECA bulk channel." },
                  hydroponic:      { mult:1.32, available:true,  note:"NL hydroponic greenhouse Lollo Rossa. More consistent leaf size." },
                  organic:         { mult:1.48, available:false, note:"Organic Lollo Rossa import — very limited UAE availability." },
                  premium_branded: { mult:1.55, available:false, note:"No branded Lollo Rossa in UAE." },
                },
                season:[1,1,0,0,0,0,0,0,0,1,1,1], seasonalPressure:[0,0,0,1,2,2,0,0,0,0,1,1],
                riskFactors:["Italian transport strikes disrupt supply unpredictably","European summer heat Jul–Sep causes field damage — FOB +15–20%","Short shelf life: any logistics delay causes quality loss"],
                signals:{supply:"tight", narrative:"Italian supply disrupted by transport strike — volumes down 28% vs 30-day avg. NL compensating. Expect 5–8% price uplift for 2–3 weeks."},
                anomaly:{type:"volume_drop",msg:"Import volumes down 28% vs 30-day avg — Italian transport strike. NL compensating. Expect 5–8% price uplift."}, alert:true,
                scorecard:{NL:{rel:90,qual:94,transit:7,rej:1.6},IT:{rel:83,qual:92,transit:8,rej:2.0},ES:{rel:85,qual:89,transit:5,rej:2.3}},
                insight:"HORECA bulk only at this format. 5-day shelf life makes retail loose impractical at UAE logistics distances.",
                patternNote:"Jul–Sep highest risk — European heat. Oct–Nov best value window. Forward-contract in May.",
                horecaCost:11.8,horecaBenchmark:10.5,horecaUsage:"Garnish, mixed salad packs, fine dining plating",horecaRisk:"high",localPremium:25,localShare:6 },
              { id:"ph", fmt:"per_head", label:"Whole head", weight:"~120–150g/head", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:4.1,share:60},{flag:"🇮🇹",name:"Italy",cc:"IT",fob:3.5,share:40}],
                chain:{fob:0.6,landed:0.9,wholesale:1.6,retail:12.5},
                conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail:"verified"},
                margin:{landed:50,wholesale:78,retail:681},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"NL or Italy per head. Kibsons AED 10.95–13.50." },
                  hydroponic:      { mult:1.30, available:true,  note:"NL hydroponic. More uniform. AED 14–17/head." },
                  organic:         { mult:1.45, available:false, note:"Organic not established as per-head retail SKU in UAE." },
                  premium_branded: { mult:1.50, available:false, note:"No branded per-head Lollo Rossa in UAE." },
                },
                season:[1,1,0,0,0,0,0,0,0,1,1,1], seasonalPressure:[0,0,0,1,2,2,0,0,0,0,1,1],
                riskFactors:["Premium retailers only — short shelf life limits distribution","Italian quality preferred by fine dining chefs — disruption impacts satisfaction"],
                signals:{supply:"tight", narrative:"Transport strike reducing Italian supply. Premium retailers risk out-of-stock in 7–10 days without NL bridge."},
                anomaly:null, alert:false,
                scorecard:{NL:{rel:90,qual:94,transit:7,rej:1.6},IT:{rel:83,qual:92,transit:8,rej:2.0}},
                insight:"AED 10.95–13.50/head conventional. Hydroponic NL at AED 14–17. Italian quality preferred by fine dining.",
                patternNote:"Premium retailers absorb price swings more easily. Retail price changes lag wholesale by 4–6 weeks.",
                horecaCost:12.5,horecaBenchmark:11.0,horecaUsage:"Garnish, individual plating portions",horecaRisk:"high",localPremium:28,localShare:5 },
              { id:"lv", fmt:"leaves_kg", label:"Individual leaves", weight:"per kg", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:null,share:65},{flag:"🇮🇹",name:"Italy",cc:"IT",fob:null,share:35}],
                chain:{fob:null,landed:null,wholesale:14.5,retail:null},
                conf:{fob:"none",landed:"none",wholesale:"estimated",retail:"none"},
                margin:{landed:null,wholesale:null,retail:null},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"Separated leaves sold by weight. HORECA direct supply only." },
                  hydroponic:      { mult:1.28, available:true,  note:"NL hydroponic leaves. More uniform size — preferred by fine dining." },
                  organic:         { mult:1.42, available:false, note:"Organic separated leaves not established in UAE HORECA supply." },
                  premium_branded: { mult:1.50, available:false, note:"No branded leaf format." },
                },
                season:[1,1,0,0,0,0,0,0,0,1,1,1], seasonalPressure:[0,0,0,1,2,2,0,0,0,0,1,1],
                riskFactors:["Exclusively HORECA — no retail exposure","Requires direct delivery within 24–48hrs of processing"],
                signals:{supply:"tight", narrative:"Italian transport strike reducing leaf availability. Premium kitchens sourcing NL — quality slightly lower but reliable."},
                anomaly:null, alert:false, scorecard:{NL:{rel:90,qual:94,transit:7,rej:1.6},IT:{rel:83,qual:92,transit:8,rej:2.0}},
                insight:"Sold by weight to fine dining kitchens and 5-star hotel plating stations. Significant premium over whole head.",
                patternNote:"HORECA demand peaks Ramadan (Jan–Mar). Summer lowest demand. No retail channel.",
                horecaCost:18.5,horecaBenchmark:16.0,horecaUsage:"Fine dining plating, sushi garnish, 5-star catering",horecaRisk:"high",localPremium:30,localShare:3 },
              { id:"bm", fmt:"bag_map", label:"150g MAP retail bag", weight:"150g", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:null,share:65},{flag:"🇮🇹",name:"Italy",cc:"IT",fob:null,share:35}],
                chain:{fob:null,landed:null,wholesale:1.8,retail:19.5},
                conf:{fob:"none",landed:"none",wholesale:"estimated",retail:"verified"},
                margin:{landed:null,wholesale:null,retail:null},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"MAP-sealed 150g bag. Carrefour AED 18.95–21.00." },
                  hydroponic:      { mult:1.28, available:true,  note:"NL hydroponic MAP bag. More uniform leaves. AED 24–27." },
                  organic:         { mult:1.42, available:false, note:"Organic bag SKU not yet in UAE retail." },
                  premium_branded: { mult:1.50, available:false, note:"No branded Lollo Rossa bag in UAE." },
                },
                season:[1,1,0,0,0,0,0,0,0,1,1,1], seasonalPressure:[0,0,0,1,2,2,0,0,0,0,1,1],
                riskFactors:["MAP packaging provides buffer — retail price change lags wholesale by 4–6 weeks"],
                signals:{supply:"balanced", narrative:"MAP packaging providing buffer vs transport disruption. Retail shelf stable for 7–10 days."},
                anomaly:null, alert:false,
                scorecard:{NL:{rel:90,qual:94,transit:7,rej:1.6},IT:{rel:83,qual:92,transit:8,rej:2.0}},
                insight:"Carrefour UAE AED 18.95–21.00 conventional. Highest per-gram price in lettuce category.",
                patternNote:"Retail bag insulated from short-term supply shocks. Price changes lag wholesale by 4–6 weeks.",
                horecaCost:17.5,horecaBenchmark:16.0,horecaUsage:"Pre-portioned ready-to-use garnish for high-end kitchens",horecaRisk:"medium",localPremium:30,localShare:4 },
            ]
          },

          // ── STUBS — WHOLE LETTUCE ──────────────────────────────────────────
          ...[
            {id:"batavia_g",    label:"Batavia (green)",          status:"established", gcclisted:true, chain:{fob:2.1,landed:3.2,wholesale:5.0,retail:9.5},   origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:2.1,share:55},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:1.7,share:45}]},
            {id:"batavia_r",    label:"Batavia (red)",            status:"growing",     gcclisted:true, chain:{fob:2.6,landed:3.9,wholesale:6.2,retail:12.0},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:2.6,share:65},{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:2.3,share:35}]},
            {id:"butterhead",   label:"Butterhead (standard)",   status:"established", gcclisted:true, chain:{fob:2.0,landed:3.0,wholesale:4.8,retail:9.0},   origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:2.0,share:50},{flag:"🇧🇪",name:"Belgium",cc:"BE",fob:1.9,share:25},{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:1.8,share:25}]},
            {id:"bibb",         label:"Bibb / Boston",           status:"established", gcclisted:true, chain:{fob:3.0,landed:4.4,wholesale:7.0,retail:13.5},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:3.0,share:60},{flag:"🇧🇪",name:"Belgium",cc:"BE",fob:2.7,share:40}]},
            {id:"crystal",      label:"Crystal (Batavian butterhead)", status:"growing",gcclisted:true, chain:{fob:3.4,landed:5.0,wholesale:7.8,retail:15.5}, origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:3.4,share:70},{flag:"🇩🇪",name:"Germany",cc:"DE",fob:3.0,share:30}]},
            {id:"romaine_std",  label:"Romaine (standard)",      status:"established", gcclisted:true, chain:{fob:2.2,landed:3.4,wholesale:5.5,retail:10.5},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:2.2,share:40},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:1.8,share:35},{flag:"🇪🇬",name:"Egypt",cc:"EG",fob:1.2,share:25}]},
            {id:"lollo_bionda", label:"Lollo Bionda",            status:"established", gcclisted:true, chain:{fob:3.9,landed:5.6,wholesale:8.8,retail:17.5},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:3.9,share:50},{flag:"🇮🇹",name:"Italy",cc:"IT",fob:3.3,share:35},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:2.8,share:15}]},
            {id:"lollo_batavia",label:"Lollo Batavia",           status:"growing",     gcclisted:true, chain:{fob:3.8,landed:5.5,wholesale:8.5,retail:16.5},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:3.8,share:65},{flag:"🇫🇷",name:"France",cc:"FR",fob:3.3,share:35}]},
            {id:"oakleaf_g",    label:"Oak Leaf (green)",        status:"established", gcclisted:true, chain:{fob:3.5,landed:5.1,wholesale:8.0,retail:15.5},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:3.5,share:60},{flag:"🇫🇷",name:"France",cc:"FR",fob:3.1,share:25},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:2.7,share:15}]},
            {id:"oakleaf_r",    label:"Oak Leaf (red)",          status:"growing",     gcclisted:true, chain:{fob:3.8,landed:5.5,wholesale:8.5,retail:16.5},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:3.8,share:65},{flag:"🇫🇷",name:"France",cc:"FR",fob:3.3,share:35}]},
            {id:"salanova_g",   label:"Salanova (green)",        status:"growing",     gcclisted:true, chain:{fob:6.5,landed:8.8,wholesale:13.5,retail:26.0}, origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:6.5,share:75},{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:5.8,share:25}]},
            {id:"salanova_r",   label:"Salanova (red)",          status:"growing",     gcclisted:true, chain:{fob:7.0,landed:9.5,wholesale:14.5,retail:28.5}, origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:7.0,share:80},{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:6.2,share:20}]},
            {id:"eazyleaf",     label:"Eazyleaf / Incised",      status:"not_in_gcc",  gcclisted:false,chain:{fob:null,landed:null,wholesale:null,retail:null}, origins:[]},
            {id:"endive",       label:"Belgian Endive (Witloof)", status:"established",gcclisted:true, chain:{fob:0.7,landed:1.0,wholesale:1.8,retail:25.0},  origins:[{flag:"🇧🇪",name:"Belgium",cc:"BE",fob:6.0,share:65},{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:5.5,share:35}]},
            {id:"radicchio",    label:"Radicchio (Treviso/Chioggia)", status:"established",gcclisted:true,chain:{fob:2.1,landed:3.0,wholesale:5.5,retail:23.0},origins:[{flag:"🇮🇹",name:"Italy",cc:"IT",fob:5.5,share:85},{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:5.0,share:15}]},
            {id:"frisee",       label:"Frisée (Curly endive)",   status:"growing",     gcclisted:true, chain:{fob:1.9,landed:2.8,wholesale:5.0,retail:22.0},  origins:[{flag:"🇫🇷",name:"France",cc:"FR",fob:5.2,share:60},{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:4.8,share:40}]},
            {id:"escarole",     label:"Escarole (Broad-leaf endive)", status:"not_in_gcc",gcclisted:false,chain:{fob:null,landed:null,wholesale:null,retail:null},origins:[]},
            {id:"lambs",        label:"Lamb's Lettuce (Mâche)",  status:"not_in_gcc",  gcclisted:false,chain:{fob:null,landed:null,wholesale:null,retail:null}, origins:[]},
          ].map(v=>({
            ...v,
            marketNote: v.gcclisted ? `${v.label} — full market data in progress. Basic price benchmarks shown.` : NO_GCC,
            presentations:[{
              id:"main", fmt: v.chain.retail ? "per_head" : "per_head",
              label: v.gcclisted ? "Whole head / unit" : "—", weight:"varies",
              noData: !v.gcclisted,
              origins: v.origins,
              chain: v.chain,
              conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail: v.chain.retail?"verified":"none"},
              margin:{landed:null,wholesale:null,retail:null},
              tiers: STUB_TIERS,
              season:[1,1,1,0,0,0,0,0,1,1,1,1], seasonalPressure:[0,0,1,1,2,1,0,0,0,0,1,0],
              riskFactors:["Full seasonal data in progress"],
              signals:{supply:"balanced",narrative:"Full supply signal data in progress."},
              anomaly:null, alert:false, scorecard:{},
              insight: v.gcclisted ? `Full market intelligence for ${v.label} in progress. Price benchmarks shown above.` : NO_GCC,
              patternNote:"Seasonal pattern data in progress.",
              horecaCost:null,horecaBenchmark:null,horecaUsage:"",horecaRisk:"low",localPremium:null,localShare:0
            }]
          }))
        ]
      },

      // ── L2: PACKED LEAVES ─────────────────────────────────────────────────
      { id:"packed_leaves", label:"Packed leaves",
        desc:"Pre-portioned packs — never sold as individual whole plants. Baby Gem, Baby Romaine, rocket, watercress, mixed baby leaf. Includes both small and larger leaf formats.",
        varieties:[

          // ── WILD ROCKET — FULL DATA ────────────────────────────────────────
          { id:"rocket", label:"Wild Rocket (Arugula / Rucola)", status:"established", gcclisted:true,
            marketNote:"Called Arugula (US), Rocket (UK/AUS), Rucola (IT/DE). Wild variety has stronger peppery flavour than cultivated. Italian origin preferred for HORECA flavour intensity.",
            presentations:[
              { id:"bm", fmt:"bag_map", label:"75–100g retail bag", weight:"75–100g", noData:false,
                origins:[{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:null,share:50},{flag:"🇮🇹",name:"Italy",cc:"IT",fob:null,share:35},{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:null,share:15}],
                chain:{fob:null,landed:null,wholesale:12.5,retail:22.0},
                conf:{fob:"none",landed:"none",wholesale:"estimated",retail:"verified"},
                margin:{landed:null,wholesale:null,retail:null},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"Standard import or UAE local. Carrefour AED 19–23." },
                  hydroponic:      { mult:1.28, available:true,  note:"UAE Bustanica hydroponics. Fresher, longer shelf life. Kibsons AED 24–28." },
                  organic:         { mult:1.45, available:true,  note:"EU organic import (IT or NL). Emirates Bio Farm organic local. AED 27–32." },
                  premium_branded: { mult:1.55, available:true,  note:"Bustanica branded bag — clean label, sustainability messaging. AED 30–35." },
                },
                season:[0,1,1,1,1,1,1,1,1,1,0,0], seasonalPressure:[1,0,0,0,0,0,0,0,0,0,1,1],
                riskFactors:["Short shelf life (3–4 days) — logistics efficiency critical","UAE local will dominate this format within 12 months"],
                signals:{supply:"abundant", narrative:"UAE vertical farms at full capacity. Italian import playing secondary role. Supply very comfortable."},
                anomaly:null, alert:false,
                scorecard:{AE:{rel:96,qual:95,transit:1,rej:0.5},IT:{rel:85,qual:96,transit:8,rej:2.0},NL:{rel:90,qual:93,transit:7,rej:1.4}},
                insight:"Conventional AED 19–23. Hydroponic (Bustanica) AED 24–28. Organic AED 27–32. Premium branded AED 30–35.",
                patternNote:"UAE local provides near-perfect year-round supply stability. Seasonal variation minimal. Italian summer gap Jul–Aug covered by UAE local.",
                horecaCost:16.0,horecaBenchmark:14.5,horecaUsage:"Pizza, pasta, steak accompaniment, salads",horecaRisk:"low",localPremium:30,localShare:50 },
              { id:"lk", fmt:"loose_kg", label:"Loose bulk", weight:"per kg", noData:false,
                origins:[{flag:"🇮🇹",name:"Italy",cc:"IT",fob:7.0,share:45},{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:6.2,share:35},{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:6.8,share:20}],
                chain:{fob:7.0,landed:9.5,wholesale:14.5,retail:null},
                conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail:"none"},
                margin:{landed:36,wholesale:53,retail:null},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"Italy or UAE local conventional. HORECA direct." },
                  hydroponic:      { mult:1.26, available:true,  note:"UAE Bustanica hydroponic bulk. Higher consistency." },
                  organic:         { mult:1.42, available:true,  note:"Emirates Bio Farm UAE organic or IT certified organic." },
                  premium_branded: { mult:1.50, available:false, note:"No bulk branded format." },
                },
                season:[0,1,1,1,1,1,1,1,1,1,0,0], seasonalPressure:[1,0,0,0,0,0,0,0,0,0,1,1],
                riskFactors:["Short shelf life amplified in bulk — requires direct HORECA delivery within 24–48hrs"],
                signals:{supply:"abundant", narrative:"UAE local dominant for bulk channel. Italian import as quality supplement for fine dining."},
                anomaly:null, alert:false,
                scorecard:{IT:{rel:85,qual:96,transit:8,rej:2.0},AE:{rel:96,qual:95,transit:1,rej:0.5},NL:{rel:90,qual:93,transit:7,rej:1.4}},
                insight:"Italian wild rocket preferred for HORECA flavour intensity. UAE local competitive on freshness and cost.",
                patternNote:"UAE local provides year-round supply baseline. Italian tighter Jul–Aug (summer heat) — covered by UAE local.",
                horecaCost:17.5,horecaBenchmark:16.0,horecaUsage:"Pizza, pasta, steak accompaniment, fine dining",horecaRisk:"low",localPremium:32,localShare:35 },
            ]
          },

          // ── BABY GEM — FULL DATA ───────────────────────────────────────────
          { id:"baby_gem", label:"Baby Gem (pack)", status:"growing", gcclisted:true,
            marketNote:"Miniature Little Gem. Sold exclusively in packs of 2–4, never individually. Fastest-growing HORECA variety in UAE. UAE vertical farms (Pure Harvest, Bustanica) now producing.",
            presentations:[
              { id:"p4", fmt:"punnet", label:"4-head pack (MAP)", weight:"~400g", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:5.2,share:60},{flag:"🇬🇧",name:"UK",cc:"GB",fob:4.8,share:15},{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:4.5,share:25}],
                chain:{fob:2.0,landed:3.0,wholesale:5.5,retail:22.0},
                conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail:"verified"},
                margin:{landed:50,wholesale:83,retail:300},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"NL or UAE local. Kibsons/Carrefour Gourmet AED 19.95–24.50." },
                  hydroponic:      { mult:1.32, available:true,  note:"UAE Pure Harvest or Bustanica hydroponic. AED 26–32. Superior freshness." },
                  organic:         { mult:1.48, available:false, note:"Organic 4-head pack not established in UAE retail yet." },
                  premium_branded: { mult:1.58, available:true,  note:"Bustanica branded 4-pack. Clean label, zero-pesticide. AED 32–36." },
                },
                season:[0,0,1,1,1,1,1,1,1,1,0,0], seasonalPressure:[1,1,0,0,0,0,0,0,0,0,1,1],
                riskFactors:["UK supply expensive post-Brexit — transitioning away","UAE local production growing but not yet at full scale"],
                signals:{supply:"balanced", narrative:"UAE Pure Harvest ramping production. NL supply consistent. UK share declining as UAE local fills gap."},
                anomaly:null, alert:false,
                scorecard:{NL:{rel:92,qual:96,transit:7,rej:1.1},GB:{rel:88,qual:94,transit:9,rej:1.4},AE:{rel:96,qual:97,transit:1,rej:0.6}},
                insight:"Conventional AED 19.95–24.50. Hydroponic UAE AED 26–32. Premium branded Bustanica AED 32–36.",
                patternNote:"UAE local production now providing year-round supply stability. UK sourcing not recommended — costly and slow.",
                horecaCost:18.5,horecaBenchmark:16.5,horecaUsage:"Whole-head starters, premium plating, hotel buffets",horecaRisk:"medium",localPremium:25,localShare:25 },
            ]
          },

          // ── STUBS — PACKED LEAVES ──────────────────────────────────────────
          ...[
            {id:"baby_romaine_p",label:"Baby Romaine (pack)",    status:"growing",    gcclisted:true, chain:{fob:0.6,landed:0.9,wholesale:1.8,retail:9.5},   origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:4.4,share:70},{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:3.9,share:30}]},
            {id:"mixed_baby",    label:"Mixed baby leaf (bag)",  status:"established",gcclisted:true, chain:{fob:null,landed:null,wholesale:16.5,retail:32.0}, origins:[{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:null,share:55},{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:null,share:45}]},
            {id:"watercress",    label:"Watercress (bag)",       status:"growing",    gcclisted:true, chain:{fob:null,landed:null,wholesale:14.5,retail:34.0}, origins:[{flag:"🇬🇧",name:"UK",cc:"GB",fob:null,share:45},{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:null,share:35},{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:null,share:20}]},
            {id:"spinach",       label:"Baby spinach (bag)",     status:"established",gcclisted:true, chain:{fob:null,landed:null,wholesale:14.0,retail:28.0}, origins:[{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:null,share:60},{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:null,share:40}]},
            {id:"mizuna",        label:"Mizuna (bag)",           status:"not_in_gcc", gcclisted:false,chain:{fob:null,landed:null,wholesale:null,retail:null}, origins:[]},
            {id:"purslane",      label:"Purslane (bag)",         status:"not_in_gcc", gcclisted:false,chain:{fob:null,landed:null,wholesale:null,retail:null}, origins:[]},
            {id:"tatsoi",        label:"Tatsoi (bag)",           status:"not_in_gcc", gcclisted:false,chain:{fob:null,landed:null,wholesale:null,retail:null}, origins:[]},
          ].map(v=>({
            ...v,
            marketNote: v.gcclisted ? `${v.label} — full market data in progress.` : NO_GCC,
            presentations:[{
              id:"main", fmt:"bag_map", label:"Retail bag", weight:"varies", noData:!v.gcclisted,
              origins:v.origins, chain:v.chain,
              conf:{fob:"none",landed:"none",wholesale:v.chain.wholesale?"estimated":"none",retail:v.chain.retail?"verified":"none"},
              margin:{landed:null,wholesale:null,retail:null},
              tiers:STUB_TIERS,
              season:[0,1,1,1,1,1,1,1,1,1,0,0], seasonalPressure:[1,0,0,0,0,0,0,0,0,0,1,1],
              riskFactors:["Full seasonal data in progress"],
              signals:{supply:"balanced",narrative:"Full supply signal data in progress."},
              anomaly:null,alert:false,scorecard:{},
              insight: v.gcclisted ? `Full market intelligence for ${v.label} in progress.` : NO_GCC,
              patternNote:"Seasonal pattern data in progress.",
              horecaCost:null,horecaBenchmark:null,horecaUsage:"",horecaRisk:"low",localPremium:null,localShare:0
            }]
          }))
        ]
      },
    ]
  },

  // ══════════════ TOMATO ═══════════════════════════════════════════════════════
  { id:"tomato", label:"Tomato", emoji:"🍅", category:"Fruiting", status:"live",
    desc:"24 variety types · 2 groups · Small/Snacking, Large/Salad & Cooking",
    groups:[

      // ── L2: SMALL / SNACKING ──────────────────────────────────────────────
      { id:"small_snacking", label:"Small / Snacking",
        desc:"Cherry size up to and including cocktail/saladette (~45mm). If medium-size, it belongs here.",
        varieties:[

          // ── CHERRY RED — FULL DATA ─────────────────────────────────────────
          { id:"cherry_red", label:"Cherry tomato (red)", status:"established", gcclisted:true,
            marketNote:"Standard cherry tomato. Round, small (≤25mm), juicy burst. NL FOB €3.50/kg (AED ~14) in Apr 2025 — up 43% vs 5-year avg on cold snap. Spain and Morocco are viable alternatives.",
            presentations:[
              { id:"lk", fmt:"loose_kg", label:"Loose bulk", weight:"per kg", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:14.0,share:50},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:10.5,share:35},{flag:"🇲🇦",name:"Morocco",cc:"MA",fob:8.5,share:15}],
                chain:{fob:14.0,landed:17.5,wholesale:22.0,retail:32.0},
                conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail:"verified"},
                margin:{landed:25,wholesale:26,retail:45},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"Standard NL/Spain/Morocco import. Wholesale AED 22/kg." },
                  hydroponic:      { mult:1.32, available:true,  note:"NL specialist hydroponic greenhouse cherry. Higher Brix (sweetness). AED 29/kg wholesale." },
                  organic:         { mult:1.48, available:true,  note:"EU organic certified cherry tomato. Available Kibsons. AED 32–36/kg." },
                  premium_branded: { mult:1.58, available:true,  note:"Pure Harvest UAE local. Zero-pesticide. AED 35–40/kg. Carrefour UAE listed." },
                },
                season:[0,0,0,1,1,1,1,1,1,1,0,0], seasonalPressure:[1,1,2,0,0,0,0,0,0,1,1,2],
                riskFactors:["NL cold snaps Jan–Mar drive 15–45% FOB spikes","European summer heat Jul–Sep reduces Spanish yields","EUR/AED currency fluctuation affects NL and Spain pricing"],
                signals:{supply:"tight", narrative:"NL cold snap driving FOB up 43%. Spain available at 25% discount. Morocco lower cost but higher rejection rate."},
                anomaly:{type:"price_spike",msg:"NL FOB up 43% vs 5-year avg (cold snap). Spain AED 10.5 FOB — 25% cheaper. Morocco AED 8.5 — 39% cheaper. See scorecard before switching."}, alert:true,
                scorecard:{NL:{rel:93,qual:97,transit:7,rej:1.1},ES:{rel:87,qual:92,transit:5,rej:1.9},MA:{rel:78,qual:83,transit:4,rej:3.0}},
                insight:"Conventional wholesale AED 22. Hydroponic AED 29. Organic AED 32–36. Premium branded (Pure Harvest) AED 35–40.",
                patternNote:"Oct–Apr: NL greenhouse season, premium pricing. Jun–Sep: Spanish/Moroccan field crop peak, prices 20–35% lower. Jan–Mar cold snap risk is the largest annual price event.",
                horecaCost:26.0,horecaBenchmark:22.0,horecaUsage:"Salads, amuse-bouche, garnish",horecaRisk:"high",localPremium:20,localShare:8 },
              { id:"p250", fmt:"punnet", label:"250g punnet (MAP)", weight:"250g", noData:false,
                origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:14.0,share:60},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:10.5,share:40}],
                chain:{fob:4.5,landed:5.8,wholesale:8.5,retail:13.5},
                conf:{fob:"modeled",landed:"modeled",wholesale:"estimated",retail:"verified"},
                margin:{landed:29,wholesale:47,retail:59},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"Primary UAE retail SKU. Carrefour AED 12.95–14.95." },
                  hydroponic:      { mult:1.30, available:true,  note:"NL hydroponic 250g punnet. AED 16.95–19.95 at Kibsons." },
                  organic:         { mult:1.45, available:true,  note:"EU organic 250g punnet. AED 18.95–22.00 at Kibsons/Carrefour Gourmet." },
                  premium_branded: { mult:1.55, available:true,  note:"Pure Harvest UAE Candy Tomatoes 300g. AED 17.95–21.95 at Carrefour." },
                },
                season:[0,0,0,1,1,1,1,1,1,1,0,0], seasonalPressure:[1,1,2,0,0,0,0,0,0,1,1,2],
                riskFactors:["Retail pack price lags FOB volatility by 4–6 weeks","MAP packaging cost AED 1.20–1.50/pack adds buffer"],
                signals:{supply:"tight", narrative:"Retail pack partially insulated by MAP and quarterly contracts. Retailers unlikely to reprice for 3–4 weeks."},
                anomaly:null, alert:false,
                scorecard:{NL:{rel:93,qual:97,transit:7,rej:1.1},ES:{rel:87,qual:92,transit:5,rej:1.9}},
                insight:"Conventional AED 12.95–14.95. Hydroponic AED 16.95–19.95. Organic AED 18.95–22. Premium branded (Pure Harvest) AED 17.95–21.95.",
                patternNote:"Retail format insulated from short-term FOB volatility. Seasonal effect muted by quarterly supermarket contracts.",
                horecaCost:10.5,horecaBenchmark:9.0,horecaUsage:"Fine dining plating, garnish punnets",horecaRisk:"medium",localPremium:25,localShare:6 },
            ]
          },

          // ── CANDY MIX — FULL DATA ──────────────────────────────────────────
          { id:"candy_mix", label:"Candy tomato mix (UAE local)", status:"established", gcclisted:true,
            marketNote:"Pure Harvest UAE product — Carrefour UAE listed. 6 varieties: pink, orange, chocolate cherry, nebula, ivory. Year-round UAE CEA production. Also available as imported NL/Spain medley punnets.",
            presentations:[
              { id:"p300", fmt:"punnet", label:"300g punnet (mixed)", weight:"300g", noData:false,
                origins:[{flag:"🇦🇪",name:"UAE local (Pure Harvest)",cc:"AE",fob:null,share:60},{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:14.5,share:30},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:11.0,share:10}],
                chain:{fob:5.0,landed:6.5,wholesale:9.5,retail:17.5},
                conf:{fob:"none",landed:"none",wholesale:"estimated",retail:"verified"},
                margin:{landed:30,wholesale:46,retail:84},
                tiers:{
                  conventional:    { mult:1.00, available:true,  note:"UAE Pure Harvest Candy Mix / NL medley. Carrefour AED 17.95–21.95." },
                  hydroponic:      { mult:1.00, available:true,  note:"Pure Harvest IS hydroponic CEA — this IS the hydroponic product. No separate tier needed." },
                  organic:         { mult:1.30, available:false, note:"Organic candy/medley mix not yet established in UAE retail." },
                  premium_branded: { mult:1.00, available:true,  note:"Pure Harvest Candy Tomatoes 350g (single variety). AED 16.95–19.95. This IS the premium branded product." },
                },
                season:[1,1,1,1,1,1,1,1,1,1,1,1], seasonalPressure:[0,0,0,0,0,0,0,0,0,0,0,0],
                riskFactors:["UAE Pure Harvest production — negligible supply risk year-round","NL/Spain imported medley share subject to NL cold snap risk"],
                signals:{supply:"abundant", narrative:"Pure Harvest UAE producing year-round. No supply disruption risk for local product."},
                anomaly:null, alert:false,
                scorecard:{AE:{rel:97,qual:98,transit:1,rej:0.3},NL:{rel:93,qual:96,transit:7,rej:1.0},ES:{rel:86,qual:91,transit:5,rej:2.1}},
                insight:"UAE local Pure Harvest Mixed Candy Tomatoes AED 17.95–21.95. Year-round production — no import dependency for local SKU.",
                patternNote:"UAE CEA eliminates seasonal effect entirely. Year-round stable supply and price.",
                horecaCost:13.5,horecaBenchmark:12.0,horecaUsage:"Premium plating mix, chef's garnish, fine dining amuse-bouche",horecaRisk:"low",localPremium:50,localShare:60 },
            ]
          },

          // ── STUBS — SMALL/SNACKING ─────────────────────────────────────────
          ...[
            {id:"cherry_y",     label:"Cherry tomato (yellow)",         status:"growing",    gcclisted:true,  chain:{fob:4.8,landed:6.2,wholesale:9.0,retail:16.0},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:15.0,share:70},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:12.0,share:30}]},
            {id:"cherry_o",     label:"Cherry tomato (orange)",         status:"entering",   gcclisted:false, chain:{fob:null,landed:null,wholesale:null,retail:null}, origins:[]},
            {id:"cherry_med",   label:"Cherry medley (mixed colours)",  status:"growing",    gcclisted:true,  chain:{fob:5.0,landed:6.5,wholesale:9.5,retail:17.5},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:14.5,share:55},{flag:"🇦🇪",name:"UAE local",cc:"AE",fob:null,share:35},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:11.0,share:10}]},
            {id:"cherry_vine",  label:"Cherry on the vine",             status:"growing",    gcclisted:true,  chain:{fob:4.5,landed:5.8,wholesale:8.5,retail:32.0},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:16.5,share:70},{flag:"🇧🇪",name:"Belgium",cc:"BE",fob:14.5,share:30}]},
            {id:"grape_r",      label:"Grape tomato / Baby plum (red)", status:"growing",    gcclisted:true,  chain:{fob:3.8,landed:5.0,wholesale:7.5,retail:14.5},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:12.0,share:55},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:9.5,share:35},{flag:"🇲🇦",name:"Morocco",cc:"MA",fob:8.0,share:10}]},
            {id:"grape_y",      label:"Grape tomato / Baby plum (yellow)", status:"entering",gcclisted:false, chain:{fob:null,landed:null,wholesale:null,retail:null}, origins:[]},
            {id:"cocktail_r",   label:"Cocktail / Saladette (red)",     status:"established",gcclisted:true,  chain:{fob:4.5,landed:5.8,wholesale:8.5,retail:16.5},  origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:8.5,share:55},{flag:"🇪🇸",name:"Spain",cc:"ES",fob:7.0,share:45}]},
            {id:"cocktail_vine",label:"Cocktail on the vine",           status:"growing",    gcclisted:true,  chain:{fob:5.5,landed:7.2,wholesale:11.5,retail:26.0}, origins:[{flag:"🇳🇱",name:"Netherlands",cc:"NL",fob:9.0,share:70},{flag:"🇧🇪",name:"Belgium",cc:"BE",fob:8.5,share:30}]},
            {id:"piccolo",      label:"Piccolo (Italian cherry-plum)",  status:"entering",   gcclisted:false, chain:{fob:null,landed:null,wholesale:null,retail:null}, origins:[]},
            {id:"tomberry",     label:"Tomberry® (micro tomato)",       status:"not_in_gcc", gcclisted:false, chain:{fob:null,landed:null,wholesale:null,retail:null}, origins:[]},
          ].map(v=>({
            ...v,
            marketNote: v.gcclisted ? `${v.label} — full data in progress.` : NO_GCC,
            presentations:[{
              id:"main", fmt:"punnet", label:"Punnet / loose", weight:"varies", noData:!v.gcclisted,
              origins:v.origins, chain:v.chain,
              conf:{fob:"modeled",landed:"modeled",wholesale:v.chain.wholesale?"estimated":"none",retail:v.chain.retail?"verified":"none"},
              margin:{landed:null,wholesale:null,retail:null}, tiers:STUB_TIERS,
              season:[0,0,0,1,1,1,1,1,1,1,0,0], seasonalPressure:[1,1,2,0,0,0,0,0,0,1,1,2],
              riskFactors:["Full data in progress"],
              signals:{supply:"balanced",narrative:"Full data in progress."},
              anomaly:null,alert:false,scorecard:{},
              insight: v.gcclisted ? `Full market intelligence for ${v.label} in progress.` : NO_GCC,
              patternNote:"Seasonal pattern data in progress.",
              horecaCost:null,horecaBenchmark:null,horecaUsage:"",horecaRisk:"low",localPremium:null,localShare:0
            }]
          }))
        ]
      },
    ]
  },

  // ══════════════ COMING SOON CROPS ════════════════════════════════════════════
  { id:"microgreens", label:"Microgreens",       emoji:"🌱", category:"Leafy",       status:"coming_soon", desc:"Radish · Sunflower · Pea shoots · Broccoli · Basil · Coriander · Mixed · UAE local dominant · Data Q3 2026", groups:[] },
  { id:"potato",      label:"Potato",            emoji:"🥔", category:"Root & Tuber",status:"coming_soon", desc:"Agria · Baby creamers · Sweet potato · Egypt, Netherlands, Pakistan · Data Q3 2026", groups:[] },
  { id:"cucumber",    label:"Cucumber",          emoji:"🥒", category:"Fruiting",    status:"coming_soon", desc:"Standard · Lebanese · Mini/snack · UAE local dominant · Data Q3 2026", groups:[] },
  { id:"capsicum",    label:"Capsicum & Pepper",  emoji:"🫑", category:"Fruiting",    status:"coming_soon", desc:"Red / Yellow / Green bell · Mini sweet · Chilli · Data Q3 2026", groups:[] },
  { id:"onion",       label:"Onion & Alliums",   emoji:"🧅", category:"Allium",      status:"coming_soon", desc:"White bulb · Red bulb · Spring onion · Garlic · India, Egypt, Pakistan · Data Q4 2026", groups:[] },
  { id:"herbs",       label:"Fresh Herbs",        emoji:"🌿", category:"Herbs",       status:"coming_soon", desc:"Basil · Mint · Coriander · Parsley · UAE local dominant · Data Q4 2026", groups:[] },
  { id:"berries",     label:"Berries",            emoji:"🍓", category:"Fruit",       status:"coming_soon", desc:"Strawberry · Blueberry · Raspberry · Spain, Morocco, Egypt, UAE local · Data Q1 2027", groups:[] },
  { id:"banana",      label:"Banana",             emoji:"🍌", category:"Fruit",       status:"coming_soon", desc:"Cavendish · Mini banana · Ecuador, Colombia, Philippines · Data Q1 2027", groups:[] },
  { id:"apple",       label:"Apple",              emoji:"🍎", category:"Fruit",       status:"coming_soon", desc:"Gala · Fuji · Pink Lady · Granny Smith · France, Italy, Chile · Data Q1 2027", groups:[] },
];

// ─── UI ATOMS ─────────────────────────────────────────────────────────────────
const Tag=({label,bg,color,size=10})=><span style={{fontSize:size,fontWeight:500,padding:"2px 7px",borderRadius:99,background:bg,color,whiteSpace:"nowrap"}}>{label}</span>;
const SL2=({children,mb=8})=><div style={{fontSize:10,fontWeight:500,color:"var(--color-text-tertiary)",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:mb}}>{children}</div>;
const ConfDot=({level})=>{const c=CONF[level]||CONF.none;return <span title={c.tip} style={{display:"inline-flex",alignItems:"center",gap:3,fontSize:10,color:c.color,background:c.bg,padding:"1px 6px",borderRadius:99,cursor:"help",whiteSpace:"nowrap"}}><span style={{width:6,height:6,borderRadius:"50%",background:c.dot,display:"inline-block"}}/>{c.label}</span>;};

function TrendChart({chain}){
  const ref=useRef(null);const inst=useRef(null);
  useEffect(()=>{
    if(!ref.current||!window.Chart)return;
    if(inst.current)inst.current.destroy();
    const trends=genTrend(chain);
    const stages=["fob","landed","wholesale","retail"];
    const dashes=[[],[5,3],[],[3,3]];
    inst.current=new window.Chart(ref.current,{type:"line",
      data:{labels:MONTHS_S,datasets:stages.map((s,i)=>{const d=trends[i];if(!d)return null;
        return{label:SL[s],data:d,borderColor:SC[s],backgroundColor:"transparent",borderWidth:1.5,pointRadius:2,tension:.4,borderDash:dashes[i]};}).filter(Boolean)},
      options:{responsive:true,maintainAspectRatio:false,
        plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>` ${ctx.dataset.label}: AED ${ctx.parsed.y.toFixed(2)}`}}},
        scales:{x:{grid:{color:"rgba(128,128,128,0.07)"},ticks:{font:{size:10}}},y:{grid:{color:"rgba(128,128,128,0.07)"},ticks:{font:{size:10},callback:v=>"AED "+v}}}}});
  },[chain]);
  return(<>
    <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:8}}>
      {Object.entries(SL).map(([k,l])=>chain[k]!==null&&<span key={k} style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:"var(--color-text-secondary)"}}><span style={{width:14,height:2,background:SC[k],display:"inline-block",borderRadius:2}}/>{l}</span>)}
    </div>
    <div style={{position:"relative",width:"100%",height:180}}><canvas ref={ref}/></div>
  </>);
}
function SeasonBar({season}){
  return <div style={{display:"flex",gap:3,alignItems:"center",marginBottom:12}}>
    {MONTHS_S.map((m,i)=><div key={i} style={{flex:1,height:22,borderRadius:3,background:season[i]?"#9FE1CB":"#F1EFE8",display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:500,color:season[i]?"#085041":"#C5C3BA"}}>{m[0]}</div>)}
  </div>;
}
function PressureBar({sp}){
  return <div style={{display:"flex",gap:3,alignItems:"center",marginBottom:12}}>
    {MONTHS_S.map((m,i)=>{const meta=PRESSURE_META[sp[i]||0];return <div key={i} title={meta.label} style={{flex:1,height:22,borderRadius:3,background:meta.bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:500,color:meta.color}}>{m[0]}</div>;})}
    <span style={{marginLeft:4,fontSize:9,color:"var(--color-text-tertiary)",flexShrink:0,lineHeight:1.4}}>
      {[0,1,2].map(p=><span key={p} style={{display:"flex",alignItems:"center",gap:2,marginBottom:1}}><span style={{width:8,height:8,borderRadius:2,background:PRESSURE_META[p].bg,border:`1px solid ${PRESSURE_META[p].color}44`,display:"inline-block"}}/>{["Low","Mid","High"][p]}</span>)}
    </span>
  </div>;
}

// ─── TIER SELECTOR ────────────────────────────────────────────────────────────
function TierSelector({tiers,activeTier,setActiveTier}){
  const TIER_KEYS=["conventional","hydroponic","organic","premium_branded"];
  return(
    <div style={{marginBottom:14}}>
      <SL2>Production method / quality tier</SL2>
      <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
        {TIER_KEYS.map(k=>{
          const t=tiers[k];const m=TIER_META[k];const isA=activeTier===k;
          if(!t) return null;
          return(
            <div key={k} onClick={()=>t.available&&setActiveTier(k)}
              style={{padding:"6px 11px",borderRadius:8,border:`1.5px solid ${isA?m.color:t.available?m.border:"var(--color-border-tertiary)"}`,background:isA?m.bg:"var(--color-background-primary)",cursor:t.available?"pointer":"not-allowed",opacity:t.available?1:.5,transition:"all .12s"}}>
              <div style={{fontSize:11,fontWeight:500,color:isA?m.color:t.available?"var(--color-text-primary)":"var(--color-text-tertiary)"}}>{m.label}</div>
              {t.available?<div style={{fontSize:10,color:isA?m.color:"var(--color-text-secondary)",marginTop:1}}>{t.note.length>40?t.note.slice(0,38)+"…":t.note}</div>
              :<div style={{fontSize:10,color:"var(--color-text-tertiary)",marginTop:1}}>Data coming</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── TIER COMPARE ─────────────────────────────────────────────────────────────
function TierCompare({pres,baseChain}){
  const avail=Object.entries(pres.tiers).filter(([,t])=>t&&t.available);
  if(avail.length<2) return <div style={{fontSize:12,color:"var(--color-text-tertiary)",padding:"10px 0"}}>Only conventional data available. Other tiers coming.</div>;
  const stages=["fob","landed","wholesale","retail"];
  return(
    <div>
      <div style={{background:"#E6F1FB",borderRadius:8,padding:"9px 12px",marginBottom:12,fontSize:11,color:"#0C447C"}}>
        <i className="ti ti-info-circle" style={{marginRight:5}}/>
        Price differences show the real cost of choosing a higher-quality or certified product. Uplifts are indicative — actual prices vary by supplier and contract terms.
      </div>
      <div style={{overflowX:"auto"}}>
        <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
          <thead>
            <tr style={{borderBottom:"1px solid var(--color-border-tertiary)"}}>
              <td style={{padding:"6px 8px",color:"var(--color-text-tertiary)",fontSize:10,textTransform:"uppercase",letterSpacing:"0.05em"}}>Tier</td>
              {stages.map(s=>baseChain[s]&&<th key={s} style={{padding:"6px 8px",color:SC[s],fontSize:11,fontWeight:500,textAlign:"right"}}>{SL[s]}</th>)}
              <th style={{padding:"6px 8px",color:"var(--color-text-tertiary)",fontSize:11,fontWeight:500,textAlign:"right"}}>vs Conventional</th>
            </tr>
          </thead>
          <tbody>
            {avail.map(([k,t])=>{
              const m=TIER_META[k];
              const tierChain=applyTierMult(baseChain,t.mult);
              const uplift=t.mult===1.0?0:Math.round((t.mult-1)*100);
              return(
                <tr key={k} style={{borderBottom:"0.5px solid var(--color-border-tertiary)"}}>
                  <td style={{padding:"8px"}}>
                    <div style={{fontSize:11,fontWeight:500,color:m.color,background:m.bg,display:"inline-block",padding:"2px 8px",borderRadius:99}}>{m.short}</div>
                    <div style={{fontSize:10,color:"var(--color-text-tertiary)",marginTop:2}}>{t.note.length>35?t.note.slice(0,33)+"…":t.note}</div>
                  </td>
                  {stages.map(s=>baseChain[s]&&<td key={s} style={{padding:"8px",textAlign:"right",fontWeight:500,color:SC[s]}}>AED {tierChain[s]?.toFixed(2)||"—"}</td>)}
                  <td style={{padding:"8px",textAlign:"right"}}>
                    {uplift===0?<span style={{fontSize:11,color:"var(--color-text-tertiary)"}}>baseline</span>
                    :<span style={{fontSize:12,fontWeight:600,color:uplift<20?"#085041":uplift<40?"#633806":"#A32D2D"}}>+{uplift}%</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── PRICE CHAIN ──────────────────────────────────────────────────────────────
function PriceChain({chain,conf,fmt}){
  const stages=["fob","landed","wholesale","retail"];
  const maxV=chain.retail||chain.wholesale||1;
  const uL=PFMT[fmt]?.uLabel||"kg";

  return (
    <div style={{
      display:"grid",
      gridTemplateColumns:"repeat(4,minmax(0,1fr))",
      gap:6,
      marginBottom:14
    }}>
      {stages.map((s,i)=>{
        const val = chain[s];
        const pct = val ? Math.round((val/maxV)*100) : 0;
        const cf  = conf[s] || "none";

        return (
          <div
            key={s}
            style={{
              background:"var(--color-background-primary)",
              border:"0.5px solid var(--color-border-tertiary)",
              borderRadius:10,
              padding:"10px 11px",
              opacity:val?1:.38
            }}
          >
            <div style={{
              fontSize:9,
              color:"var(--color-text-tertiary)",
              textTransform:"uppercase",
              letterSpacing:"0.06em",
              marginBottom:2
            }}>
              {String(i+1).padStart(2,"0")}
            </div>

            <div style={{
              fontSize:11,
              fontWeight:500,
              color:"var(--color-text-primary)",
              marginBottom:4
            }}>
              {SL[s]}
            </div>

            <div style={{
              fontSize:18,
              fontWeight:500,
              color:SC[s],
              marginBottom:1
            }}>
              {val ? `AED ${val.toFixed(2)}` : "—"}
            </div>

            <div style={{
              fontSize:10,
              color:"var(--color-text-secondary)",
              marginBottom:5
            }}>
              /{uL}
            </div>

            <div style={{
              height:4,
              borderRadius:2,
              background:"var(--color-background-secondary)",
              marginBottom:6,
              overflow:"hidden"
            }}>
              <div style={{
                height:"100%",
                borderRadius:2,
                background:SC[s],
                width:`${pct}%`
              }}/>
            </div>

            <ConfDot level={cf} />
          </div>
        );
      })}
    </div>
  );
}

// ─── SUPPLIER PANEL ───────────────────────────────────────────────────────────
function SupCard({s}){
  const [open,setOpen]=useState(false);
  if(s.dir) return <a href={s.website} target="_blank" rel="noopener noreferrer" style={{display:"flex",alignItems:"center",gap:6,padding:"7px 10px",background:"var(--color-background-secondary)",borderRadius:7,textDecoration:"none",color:"var(--color-text-secondary)",fontSize:12,fontWeight:500,border:"0.5px dashed var(--color-border-secondary)"}}><i className="ti ti-external-link" style={{fontSize:12}}/>{s.name}</a>;
  const score=s.scorecard?supScore(s.scorecard):null;
  const sc=score?{color:score>=88?"#085041":score>=80?"#633806":"#791F1F",bg:score>=88?"#E1F5EE":score>=80?"#FAEEDA":"#FCEBEB"}:{color:"#888780",bg:"#F1EFE8"};
  return(
    <div style={{background:"var(--color-background-secondary)",borderRadius:8,overflow:"hidden"}}>
      <div style={{display:"flex",alignItems:"center",gap:8,padding:"9px 12px",cursor:"pointer"}} onClick={()=>setOpen(!open)}>
        <div style={{flex:1}}>
          <div style={{fontSize:12,fontWeight:500,color:"var(--color-text-primary)"}}>{s.name}</div>
          <div style={{fontSize:10,color:"var(--color-text-secondary)"}}>{s.city}</div>
        </div>
        {score&&<span style={{fontSize:12,fontWeight:600,padding:"2px 8px",borderRadius:99,background:sc.bg,color:sc.color}}>{score}</span>}
        <i className={`ti ti-chevron-${open?"up":"down"}`} style={{fontSize:12,color:"var(--color-text-tertiary)"}}/>
      </div>
      {open&&<div style={{padding:"0 12px 10px",borderTop:"0.5px solid var(--color-border-tertiary)"}}>
        {s.certs.length>0&&<div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:8,marginTop:8}}>
          {s.certs.map(c=><span key={c} style={{fontSize:10,background:"#E1F5EE",color:"#085041",padding:"1px 6px",borderRadius:99}}>{c}</span>)}
        </div>}
        {s.scorecard&&<div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:4,marginBottom:8}}>
          {[["Reliability",s.scorecard.rel,"%"],["Quality",s.scorecard.qual,"%"],["Transit",s.scorecard.transit,"d"],["Rejection",s.scorecard.rej,"%"],["Consistency",s.scorecard.consistency,"%"]].map(([l,v,u])=>(
            <div key={l} style={{background:"var(--color-background-primary)",borderRadius:6,padding:"6px 8px",textAlign:"center"}}>
              <div style={{fontSize:13,fontWeight:600,color:l==="Rejection"&&v>2?"#A32D2D":"var(--color-text-primary)"}}>{v}{u}</div>
              <div style={{fontSize:9,color:"var(--color-text-tertiary)",marginTop:1}}>{l}</div>
            </div>
          ))}
        </div>}
        <div style={{display:"flex",gap:8}}>
          <a href={s.website} target="_blank" rel="noopener noreferrer" style={{fontSize:11,color:"#378ADD",display:"flex",alignItems:"center",gap:3,textDecoration:"none"}}><i className="ti ti-world" style={{fontSize:11}}/>Website</a>
          <span style={{color:"var(--color-text-tertiary)"}}>·</span>
          <a href={`https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(s.name)}`} target="_blank" rel="noopener noreferrer" style={{fontSize:11,color:"#378ADD",display:"flex",alignItems:"center",gap:3,textDecoration:"none"}}><i className="ti ti-brand-linkedin" style={{fontSize:11}}/>LinkedIn</a>
        </div>
      </div>}
    </div>
  );
}

function SupplierPanel({origins,onClose}){
  const [activeCC,setActiveCC]=useState((origins.find(o=>o.cc&&SUPPLIERS[o.cc])?.cc)||"");
  const sups=getSup(activeCC);
  return(
    <div style={{background:"var(--color-background-primary)",border:"1px solid var(--color-border-secondary)",borderRadius:12,padding:14,marginTop:10}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
        <span style={{fontSize:13,fontWeight:500,color:"var(--color-text-primary)"}}>Suppliers by origin</span>
        <button onClick={onClose} style={{fontSize:11,background:"transparent",border:"none",cursor:"pointer",color:"var(--color-text-secondary)"}}><i className="ti ti-x"/></button>
      </div>
      <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:10}}>
        {origins.filter(o=>o.cc&&SUPPLIERS[o.cc]).map(o=><button key={o.cc} onClick={()=>setActiveCC(o.cc)} style={{fontSize:11,padding:"4px 10px",borderRadius:99,background:activeCC===o.cc?"#1D9E75":"var(--color-background-secondary)",color:activeCC===o.cc?"#fff":"var(--color-text-secondary)",borderColor:activeCC===o.cc?"#1D9E75":"var(--color-border-tertiary)",display:"flex",alignItems:"center",gap:4}}>{o.flag} {o.name}</button>)}
      </div>
      {sups.length===0?<div style={{fontSize:12,color:"var(--color-text-tertiary)"}}>No supplier data available for this origin yet.</div>
      :<div style={{display:"flex",flexDirection:"column",gap:5}}>
        {sups.map(s=><SupCard key={s.id} s={s}/>)}
        <div style={{fontSize:10,color:"var(--color-text-tertiary)",marginTop:4,display:"flex",gap:4}}>
          <i className="ti ti-info-circle" style={{fontSize:11,flexShrink:0}}/>
          Data web-scraped from public directories (GroentenFruit Huis, FEPEX, EACCE, HEIA, company sites). Verify independently before entering supply agreements.
        </div>
      </div>}
    </div>
  );
}

// ─── FEATURE TABS ─────────────────────────────────────────────────────────────
function GCCTab({chain}){
  const ws=chain.wholesale;const rt=chain.retail;
  if(!ws&&!rt) return <div style={{fontSize:12,color:"var(--color-text-tertiary)",padding:"12px 0"}}>No UAE baseline price data available for GCC comparison.</div>;
  return(
    <div>
      <div style={{background:"#FAEEDA",borderRadius:8,padding:"9px 12px",marginBottom:12,display:"flex",gap:8,fontSize:11,color:"#633806"}}><i className="ti ti-info-circle" style={{flexShrink:0,marginTop:1}}/>Non-UAE prices are estimated using UAE prices × market multipliers. Indicative only — not independently verified.</div>
      <div style={{display:"flex",flexDirection:"column",gap:5}}>
        {GCC_MKTS.map(m=>{const isUAE=m.id==="uae";return(
          <div key={m.id} style={{background:isUAE?"#E1F5EE":"var(--color-background-secondary)",borderRadius:8,padding:"10px 12px",border:isUAE?"1px solid #5DCAA5":"none"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{display:"flex",alignItems:"center",gap:6}}><span style={{fontSize:16}}>{m.emoji}</span><div><div style={{fontSize:12,fontWeight:500,color:"var(--color-text-primary)"}}>{m.label}</div><div style={{fontSize:10,color:"var(--color-text-secondary)"}}>{m.note}</div></div></div>
              <div style={{display:"flex",gap:12,textAlign:"right"}}>
                {ws&&<div><div style={{fontSize:14,fontWeight:500,color:SC.wholesale}}>AED {(ws*m.mult).toFixed(2)}</div><div style={{fontSize:9,color:"var(--color-text-tertiary)"}}>Wholesale</div></div>}
                {rt&&<div><div style={{fontSize:14,fontWeight:500,color:SC.retail}}>AED {(rt*m.mult).toFixed(2)}</div><div style={{fontSize:9,color:"var(--color-text-tertiary)"}}>Retail</div></div>}
              </div>
            </div>
          </div>
        );})}
      </div>
      {ws&&<div style={{marginTop:8,fontSize:10,color:"var(--color-text-tertiary)"}}>Re-export signal: spread between UAE (lowest) and Kuwait (highest) = AED {((ws*1.25)-(ws*1.0)).toFixed(2)}/kg potential margin for UAE-based re-distributors.</div>}
    </div>
  );
}

function PatternsTab({pres}){
  return(
    <div>
      <div style={{background:"#FCEBEB",borderRadius:8,padding:"10px 14px",marginBottom:12,display:"flex",gap:8}}>
        <i className="ti ti-alert-triangle" style={{fontSize:14,color:"#A32D2D",marginTop:1,flexShrink:0}}/>
        <span style={{fontSize:12,color:"#A32D2D",lineHeight:1.6}}>{FORECAST_DISCLAIMER}</span>
      </div>
      <SL2>Supply season (historical availability)</SL2><SeasonBar season={pres.season}/>
      <SL2>Price pressure by month (historical pattern)</SL2><PressureBar sp={pres.seasonalPressure}/>
      <SL2>Known risk factors</SL2>
      <div style={{display:"flex",flexDirection:"column",gap:5,marginBottom:12}}>
        {(pres.riskFactors||[]).map((r,i)=><div key={i} style={{display:"flex",gap:8,padding:"7px 10px",background:"var(--color-background-secondary)",borderRadius:7}}><i className="ti ti-alert-circle" style={{fontSize:12,color:"#D85A30",flexShrink:0,marginTop:2}}/><span style={{fontSize:12,color:"var(--color-text-secondary)",lineHeight:1.5}}>{r}</span></div>)}
      </div>
      <SL2>Historical pattern note</SL2>
      <div style={{background:"var(--color-background-secondary)",borderRadius:8,padding:"10px 12px",fontSize:12,color:"var(--color-text-secondary)",lineHeight:1.6}}>{pres.patternNote}</div>
    </div>
  );
}

function SignalsTab({pres}){
  const sig=pres.signals||{supply:"balanced",narrative:"No current signals available."};
  const meta=SIGNAL_META[sig.supply]||SIGNAL_META.balanced;
  return(
    <div>
      <div style={{background:"#F1EFE8",borderRadius:8,padding:"9px 12px",marginBottom:12,display:"flex",gap:8,fontSize:11,color:"var(--color-text-secondary)"}}><i className="ti ti-info-circle" style={{flexShrink:0,marginTop:1}}/>Qualitative signals — editorial intelligence, not quantitative volume data. Combine with direct supplier conversations.</div>
      <div style={{background:meta.bg,borderRadius:10,padding:"12px 14px",marginBottom:12,display:"flex",gap:12,alignItems:"center"}}>
        <i className={`ti ${meta.icon}`} style={{fontSize:22,color:meta.color,flexShrink:0}}/>
        <div><div style={{fontSize:14,fontWeight:500,color:meta.color}}>{meta.label}</div><div style={{fontSize:12,color:meta.color,marginTop:3,lineHeight:1.5,opacity:.85}}>{sig.narrative}</div></div>
      </div>
      <SL2>Buyer recommendation</SL2>
      <div style={{background:"var(--color-background-secondary)",borderRadius:8,padding:"10px 12px",fontSize:12,color:"var(--color-text-secondary)",lineHeight:1.6}}>
        {sig.supply==="abundant"&&"Supply comfortable → buyers have leverage. Consider 4–8 week forward contracts at current pricing."}
        {sig.supply==="balanced"&&"Normal conditions. Standard procurement cycle appropriate. Monitor risk factors for changes."}
        {sig.supply==="tight"&&"Tight supply increases spot price risk. Consider alternative origins (Origins tab), forward-contract where possible, or identify menu substitutes."}
      </div>
    </div>
  );
}

function AlertsTab({pres,varId,alertRules,setAlertRules}){
  const [ch,setCh]=useState("wholesale");const [dir,setDir]=useState("above");const [val,setVal]=useState("");
  const rules=alertRules.filter(r=>r.varId===varId&&r.presId===pres.id);
  function add(){if(!val||isNaN(+val))return;setAlertRules(p=>[...p,{id:Date.now(),varId,presId:pres.id,ch,dir,val:+val,label:`${SL[ch]} ${dir} AED ${val}`}]);setVal("");}
  function remove(id){setAlertRules(p=>p.filter(r=>r.id!==id));}
  const chVal=pres.chain[ch];
  return(
    <div>
      <SL2>Set price alert for this variety & format</SL2>
      <div style={{background:"var(--color-background-secondary)",borderRadius:10,padding:"12px",marginBottom:12}}>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8,alignItems:"center"}}>
          <span style={{fontSize:12,color:"var(--color-text-secondary)"}}>Alert me when</span>
          <select value={ch} onChange={e=>setCh(e.target.value)} style={{fontSize:12,padding:"4px 8px",flex:1,minWidth:90}}>
            {["fob","landed","wholesale","retail"].filter(k=>pres.chain[k]).map(k=><option key={k} value={k}>{SL[k]}</option>)}
          </select>
          <select value={dir} onChange={e=>setDir(e.target.value)} style={{fontSize:12,padding:"4px 8px",flex:1,minWidth:80}}>
            <option value="above">goes above</option><option value="below">drops below</option>
          </select>
          <div style={{display:"flex",gap:4,alignItems:"center",flex:1,minWidth:90}}>
            <span style={{fontSize:12,color:"var(--color-text-secondary)"}}>AED</span>
            <input type="number" step="0.01" placeholder={chVal?chVal.toFixed(2):"price"} value={val} onChange={e=>setVal(e.target.value)} style={{flex:1,fontSize:12,padding:"4px 8px"}}/>
          </div>
        </div>
        {chVal&&<div style={{fontSize:11,color:"var(--color-text-tertiary)",marginBottom:8}}>Current {SL[ch]}: AED {chVal.toFixed(2)} / {PFMT[pres.fmt]?.uLabel||"kg"}</div>}
        <button onClick={add} style={{fontSize:12,padding:"6px 14px",background:"#1D9E75",color:"#fff",border:"none",borderRadius:6,cursor:"pointer",fontWeight:500}}><i className="ti ti-bell-plus" style={{marginRight:5}}/>Add alert</button>
      </div>
      {rules.length>0&&<><SL2>Active alerts</SL2>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          {rules.map(r=><div key={r.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",background:"#FAEEDA",borderRadius:7,padding:"7px 11px"}}>
            <span style={{fontSize:12,color:"#633806"}}><i className="ti ti-bell" style={{marginRight:5}}/>{r.label}</span>
            <button onClick={()=>remove(r.id)} style={{fontSize:11,padding:"2px 7px",color:"#A32D2D",background:"transparent",border:"0.5px solid #F09595",borderRadius:4,cursor:"pointer"}}>Remove</button>
          </div>)}
        </div></>}
      {rules.length===0&&<div style={{fontSize:12,color:"var(--color-text-tertiary)"}}>No alerts set. Email/WhatsApp delivery coming in production version.</div>}
    </div>
  );
}

function ScorecardTab({pres}){
  if(!pres.scorecard||Object.keys(pres.scorecard).length===0)
    return <div style={{fontSize:12,color:"var(--color-text-tertiary)",padding:"12px 0"}}>No scorecard data. Full supplier-level scorecard available for showcase varieties.</div>;
  const entries=Object.entries(pres.scorecard);
  return(
    <div>
      <div style={{background:"#E6F1FB",borderRadius:8,padding:"8px 12px",marginBottom:10,fontSize:11,color:"#0C447C"}}>
        <i className="ti ti-info-circle" style={{marginRight:5}}/>Country-level scorecard shown. Open Origins tab → "View suppliers" for individual supplier scores.
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:6,marginBottom:8}}>
        {entries.map(([cc,s])=>{
          const flag=pres.origins?.find(o=>o.cc===cc)?.flag||"";
          const score=Math.round(s.rel*.25+s.qual*.35+(100-s.rej*8)*.25+(s.consistency||80)*.15);
          const sc={color:score>=88?"#085041":score>=80?"#633806":"#791F1F",bg:score>=88?"#E1F5EE":score>=80?"#FAEEDA":"#FCEBEB"};
          return(
            <div key={cc} style={{background:"var(--color-background-secondary)",borderRadius:10,padding:"11px 12px"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:7}}>
                <div style={{fontSize:12,fontWeight:600,color:"var(--color-text-primary)"}}>{flag} {cc}</div>
                <span style={{fontSize:12,fontWeight:600,padding:"2px 7px",borderRadius:99,background:sc.bg,color:sc.color}}>{score}</span>
              </div>
              {[["Reliability",s.rel,"%"],["Quality",s.qual,"%"],["Transit",s.transit,"d"],["Rejection",s.rej,"%"]].map(([l,v,u])=>(
                <div key={l} style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                  <span style={{fontSize:11,color:"var(--color-text-secondary)"}}>{l}</span>
                  <span style={{fontSize:11,fontWeight:500,color:l==="Rejection"&&v>2?"#A32D2D":"var(--color-text-primary)"}}>{v}{u}</span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <div style={{fontSize:10,color:"var(--color-text-tertiary)"}}>Composite score (0–100) = 25% reliability + 35% quality + 25% rejection rate + 15% price consistency. Per-supplier detail available in Origins tab.</div>
    </div>
  );
}

function MethodologyDrawer({onClose}){
  return(
    <div style={{position:"fixed",top:0,right:0,bottom:0,width:"min(420px,100vw)",background:"var(--color-background-primary)",boxShadow:"-4px 0 24px rgba(0,0,0,0.12)",zIndex:1000,overflow:"auto",padding:20}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <h2 style={{fontSize:15,fontWeight:500,color:"var(--color-text-primary)",margin:0}}>Data & Methodology</h2>
        <button onClick={onClose} style={{fontSize:14,padding:"4px 8px",color:"var(--color-text-secondary)",background:"var(--color-background-secondary)",border:"none",borderRadius:6,cursor:"pointer"}}>✕</button>
      </div>
      <div style={{background:"#FAEEDA",borderRadius:8,padding:"10px 12px",marginBottom:14,fontSize:12,color:"#633806",lineHeight:1.5}}><strong>Demo notice:</strong> All wholesale and FOB prices are simulated. Only retail data from Carrefour UAE and LuLu represents real scraped prices.</div>
      <SL2>Confidence levels</SL2>
      <div style={{display:"flex",flexDirection:"column",gap:5,marginBottom:14}}>
        {Object.entries(CONF).map(([k,c])=><div key={k} style={{display:"flex",gap:8,alignItems:"flex-start",padding:"7px 10px",background:"var(--color-background-secondary)",borderRadius:7}}>
          <span style={{width:8,height:8,borderRadius:"50%",background:c.dot,display:"inline-block",flexShrink:0,marginTop:3}}/>
          <div><div style={{fontSize:12,fontWeight:500,color:c.color,marginBottom:1}}>{c.label}</div><div style={{fontSize:11,color:"var(--color-text-secondary)"}}>{c.tip}</div></div>
        </div>)}
      </div>
      <SL2>Data sources by channel</SL2>
      <div style={{display:"flex",flexDirection:"column",gap:7,marginBottom:14}}>
        {METHODOLOGY.map((m,i)=><div key={i} style={{background:"var(--color-background-secondary)",borderRadius:8,padding:"9px 12px"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:3}}><span style={{fontSize:12,fontWeight:500,color:"var(--color-text-primary)"}}>{m.channel}</span><ConfDot level={m.conf}/></div>
          <div style={{fontSize:11,color:"var(--color-text-secondary)",marginBottom:3}}>{m.source}</div>
          {m.url&&<a href={m.url} target="_blank" rel="noopener noreferrer" style={{fontSize:11,color:"#378ADD",textDecoration:"none",display:"flex",alignItems:"center",gap:3,marginBottom:3}}><i className="ti ti-external-link" style={{fontSize:11}}/>{m.url.replace("https://","")}</a>}
          <div style={{fontSize:10,color:"var(--color-text-tertiary)",fontStyle:"italic"}}>{m.note}</div>
        </div>)}
      </div>
      <SL2>Price tier methodology</SL2>
      <div style={{display:"flex",flexDirection:"column",gap:5,marginBottom:14}}>
        {Object.entries(TIER_META).map(([k,m])=><div key={k} style={{display:"flex",gap:8,padding:"7px 10px",background:"var(--color-background-secondary)",borderRadius:7,alignItems:"flex-start"}}>
          <div style={{fontSize:11,fontWeight:500,color:m.color,background:m.bg,padding:"1px 7px",borderRadius:99,flexShrink:0}}>{m.label}</div>
          <div style={{fontSize:11,color:"var(--color-text-secondary)"}}>{m.note}</div>
        </div>)}
      </div>
      <div style={{fontSize:11,color:"var(--color-text-tertiary)",lineHeight:1.7}}>
        <div style={{marginBottom:4}}>• Tier price uplifts are indicative percentages based on published market research and known GCC retail premium data</div>
        <div style={{marginBottom:4}}>• Actual prices vary by supplier, contract volume, and certification cost</div>
        <div>• Organic and premium branded tiers marked "data coming" will be populated through verified partner submissions</div>
      </div>
    </div>
  );
}

function AnomalyFeed({allPres,onClose}){
  const anomalies=allPres.filter(p=>p.anomaly);
  return(
    <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:12,padding:14,marginBottom:14}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
        <span style={{fontSize:13,fontWeight:500,color:"var(--color-text-primary)"}}>All active anomalies</span>
        <button onClick={onClose} style={{fontSize:11,color:"var(--color-text-secondary)",background:"transparent",border:"none",cursor:"pointer"}}><i className="ti ti-x"/></button>
      </div>
      {anomalies.length===0?<div style={{fontSize:12,color:"var(--color-text-tertiary)"}}>No active anomalies.</div>
      :anomalies.map((p,i)=>{const c=ANOM_C[p.anomaly.type]||ANOM_C.margin;return(
        <div key={i} style={{display:"flex",gap:10,padding:"9px 12px",background:c.bg,borderRadius:8,marginBottom:6}}>
          <i className="ti ti-bolt" style={{fontSize:14,color:c.color,marginTop:2,flexShrink:0}}/>
          <div><div style={{fontSize:12,fontWeight:500,color:c.color,marginBottom:2}}>{p.cropLabel} · {p.varietyLabel} · {p.label}</div>
          <div style={{fontSize:11,color:c.color,opacity:.85,lineHeight:1.5}}>{p.anomaly.msg}</div></div>
        </div>
      );})}
    </div>
  );
}

// ─── DETAIL PANEL ─────────────────────────────────────────────────────────────
function DetailPanel({pres,variety,persona,alertRules,setAlertRules}){
  const [tab,setTab]=useState("overview");
  const [activeTier,setActiveTier]=useState("conventional");
  const [showCompare,setShowCompare]=useState(false);
  const [showSup,setShowSup]=useState(false);
  const p=PERSONAS.find(x=>x.id===persona);
  const TABS=["overview","trend","origins","scorecard","patterns","signals","gcc","alerts"];
  const TAB_LABELS={overview:"Overview",trend:"Trend",origins:"Origins",scorecard:"Scorecard",patterns:"Patterns",signals:"Signals",gcc:"GCC Markets",alerts:"Alerts"};

  // Apply tier multiplier to base chain
  const tierMult=(pres.tiers?.[activeTier]?.mult)||1.0;
  const activeChain=applyTierMult(pres.chain,tierMult);
  const activeConf=pres.conf;
  const anomaly=pres.anomaly;const anomC=anomaly?(ANOM_C[anomaly.type]||ANOM_C.margin):null;

  // horeca
  const horecaCostTiered=pres.horecaCost?parseFloat((pres.horecaCost*tierMult).toFixed(2)):null;
  const over=horecaCostTiered&&pres.horecaBenchmark&&horecaCostTiered>pres.horecaBenchmark;
  const gap=horecaCostTiered&&pres.horecaBenchmark?((horecaCostTiered-pres.horecaBenchmark)/pres.horecaBenchmark*100).toFixed(1):null;
  const rb={low:"#E1F5EE",medium:"#FAEEDA",high:"#FCEBEB"};const rc={low:"#085041",medium:"#633806",high:"#791F1F"};
  const maxV=(activeChain.retail||activeChain.wholesale||1)*1.1;

  // producer
  const hasLocal=pres.origins?.some(o=>o.cc==="AE");
  const localFob=pres.origins?.find(o=>o.cc==="AE")?.fob;
  const importFob=pres.origins?.find(o=>o.cc!=="AE")?.fob;

  if(pres.noData) return(
    <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderTop:`2px solid ${p.color}`,borderRadius:12,padding:16}}>
      <h2 style={{fontSize:15,fontWeight:500,color:"var(--color-text-primary)",margin:"0 0 8px"}}>{variety.label}</h2>
      <div style={{background:"#F1EFE8",borderRadius:10,padding:20,textAlign:"center"}}>
        <i className="ti ti-database-off" style={{fontSize:28,color:"#B4B2A9",display:"block",marginBottom:10}}/>
        <div style={{fontSize:13,fontWeight:500,color:"#5F5E5A",marginBottom:8}}>Not yet in the GCC market</div>
        <div style={{fontSize:12,color:"#888780",lineHeight:1.6,maxWidth:400,margin:"0 auto 8px"}}>{pres.insight}</div>
        {pres.patternNote&&<div style={{fontSize:11,color:"#888780",fontStyle:"italic"}}>{pres.patternNote}</div>}
      </div>
    </div>
  );

  if(pres.stub) return(
    <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderTop:`2px solid ${p.color}`,borderRadius:12,padding:16}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10,flexWrap:"wrap",gap:6}}>
        <div>
          <h2 style={{fontSize:15,fontWeight:500,color:"var(--color-text-primary)",margin:"0 0 4px"}}>{variety.label}</h2>
          <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
            <Tag label={STATUS_M[variety.status]?.label} bg={STATUS_M[variety.status]?.bg} color={STATUS_M[variety.status]?.color} size={10}/>
            <Tag label="Data in progress" bg="#F1EFE8" color="#888780" size={10}/>
          </div>
        </div>
        {pres.chain.wholesale&&<div style={{textAlign:"right"}}><div style={{fontSize:20,fontWeight:500,color:SC.wholesale}}>AED {pres.chain.wholesale.toFixed(2)}</div><div style={{fontSize:10,color:"var(--color-text-secondary)"}}>Wholesale est.</div></div>}
      </div>
      {variety.marketNote&&<div style={{background:"var(--color-background-secondary)",borderRadius:7,padding:"8px 10px",marginBottom:10,fontSize:11,color:"var(--color-text-secondary)",lineHeight:1.5}}><i className="ti ti-info-circle" style={{fontSize:12,marginRight:5,color:p.color}}/>{variety.marketNote}</div>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:6,marginBottom:10}}>
        {["fob","landed","wholesale","retail"].map((s,i)=>{const v=pres.chain[s];return(
          <div key={s} style={{background:"var(--color-background-secondary)",borderRadius:8,padding:"9px 10px",opacity:v?1:.35,textAlign:"center"}}>
            <div style={{fontSize:9,color:"var(--color-text-tertiary)",textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:3}}>{SL[s]}</div>
            <div style={{fontSize:16,fontWeight:500,color:SC[s]}}>{v?`AED ${v.toFixed(2)}`:"—"}</div>
            <div style={{fontSize:9,color:"var(--color-text-tertiary)",marginTop:1}}><ConfDot level={v?pres.conf[s]:"none"}/></div>
          </div>
        );})}
      </div>
      <div style={{background:"#E6F1FB",borderRadius:8,padding:"9px 12px",fontSize:12,color:"#0C447C"}}>
        <i className="ti ti-clock" style={{marginRight:5}}/>Full price chain, tier comparison, seasonal patterns, supplier scorecard and GCC market data for this variety are in progress. Check back soon.
      </div>
    </div>
  );

  return(
    <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderTop:`2px solid ${p.color}`,borderRadius:12,padding:16}}>
      {/* Header */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10,flexWrap:"wrap",gap:6}}>
        <div>
          <h2 style={{fontSize:15,fontWeight:500,color:"var(--color-text-primary)",margin:"0 0 4px"}}>{variety.label}</h2>
          <div style={{display:"flex",gap:4,flexWrap:"wrap",alignItems:"center"}}>
            <Tag label={PFMT[pres.fmt]?.label} bg={PFMT[pres.fmt]?.bg} color={PFMT[pres.fmt]?.color} size={10}/>
            <Tag label={STATUS_M[variety.status]?.label} bg={STATUS_M[variety.status]?.bg} color={STATUS_M[variety.status]?.color} size={10}/>
            {!variety.gcclisted&&<Tag label="Not in GCC" bg="#F1EFE8" color="#B4B2A9" size={10}/>}
            {pres.weight&&<span style={{fontSize:10,color:"var(--color-text-tertiary)"}}>{pres.weight}</span>}
          </div>
        </div>
        {activeChain.wholesale&&<div style={{textAlign:"right"}}>
          <div style={{fontSize:22,fontWeight:500,color:SC.wholesale}}>AED {activeChain.wholesale.toFixed(2)}</div>
          <div style={{display:"flex",gap:4,alignItems:"center",justifyContent:"flex-end"}}>
            <div style={{fontSize:10,color:"var(--color-text-secondary)"}}>Wholesale /{PFMT[pres.fmt]?.uLabel||"kg"}</div>
            <ConfDot level={activeConf?.wholesale||"none"}/>
          </div>
          {activeTier!=="conventional"&&<div style={{fontSize:10,color:TIER_META[activeTier].color,background:TIER_META[activeTier].bg,padding:"1px 7px",borderRadius:99,marginTop:2,display:"inline-block"}}>{TIER_META[activeTier].label}</div>}
        </div>}
      </div>

      {/* Market note */}
      {variety.marketNote&&<div style={{background:"var(--color-background-secondary)",borderRadius:7,padding:"7px 10px",marginBottom:10,fontSize:11,color:"var(--color-text-secondary)",lineHeight:1.5}}><i className="ti ti-info-circle" style={{fontSize:12,marginRight:5,color:p.color}}/>{variety.marketNote}</div>}

      {/* Anomaly */}
      {anomaly&&<div style={{background:anomC.bg,borderRadius:8,padding:"9px 12px",marginBottom:10,display:"flex",gap:8}}><i className="ti ti-alert-triangle" style={{fontSize:14,color:anomC.color,marginTop:1,flexShrink:0}}/><span style={{fontSize:12,color:anomC.color,lineHeight:1.5}}>{anomaly.msg}</span></div>}

      {/* Tier selector */}
      {pres.tiers&&<TierSelector tiers={pres.tiers} activeTier={activeTier} setActiveTier={k=>{setActiveTier(k);setShowCompare(false);}}/>}

      {/* Compare button */}
      {pres.tiers&&Object.values(pres.tiers).filter(t=>t?.available).length>1&&
        <button onClick={()=>setShowCompare(!showCompare)} style={{fontSize:11,padding:"5px 12px",marginBottom:12,background:showCompare?"#1D9E75":"var(--color-background-secondary)",color:showCompare?"#fff":"var(--color-text-secondary)",border:"0.5px solid",borderColor:showCompare?"#1D9E75":"var(--color-border-tertiary)",borderRadius:6,cursor:"pointer",display:"flex",alignItems:"center",gap:5}}>
          <i className="ti ti-arrows-diff"/>Compare all tiers
        </button>
      }
      {showCompare&&<div style={{marginBottom:14}}><TierCompare pres={pres} baseChain={pres.chain}/></div>}

      {/* Tabs */}
      <div style={{display:"flex",gap:3,marginBottom:12,flexWrap:"wrap",borderBottom:"0.5px solid var(--color-border-tertiary)",paddingBottom:8}}>
        {TABS.map(t=><button key={t} onClick={()=>{setTab(t);setShowSup(false);}} style={{fontSize:11,padding:"4px 8px",borderRadius:6,background:tab===t?"var(--color-background-secondary)":"transparent",border:`0.5px solid ${tab===t?"var(--color-border-secondary)":"transparent"}`,color:tab===t?"var(--color-text-primary)":"var(--color-text-secondary)"}}>{TAB_LABELS[t]}</button>)}
      </div>

      {/* ── OVERVIEW ─── */}
      {tab==="overview"&&<>
        <SL2>Price chain</SL2><PriceChain chain={activeChain} conf={activeConf} fmt={pres.fmt}/>
        {persona==="importer"&&<><SL2>Market insight</SL2><div style={{background:"var(--color-background-secondary)",borderRadius:8,padding:"10px 12px",display:"flex",gap:8,marginBottom:10}}><i className="ti ti-bulb" style={{fontSize:14,color:"#378ADD",marginTop:1,flexShrink:0}}/><span style={{fontSize:12,color:"var(--color-text-secondary)",lineHeight:1.5}}>{pres.insight}</span></div><SL2>Seasonality</SL2><SeasonBar season={pres.season}/></>}
        {persona==="horeca"&&pres.horecaCost&&<>
          <div style={{background:over?"#FCEBEB":"#E1F5EE",borderRadius:10,padding:"12px 14px",marginBottom:10,display:"flex",gap:12,alignItems:"center"}}>
            <i className={`ti ${over?"ti-trending-up":"ti-trending-down"}`} style={{fontSize:20,color:over?"#A32D2D":"#1D9E75",flexShrink:0}}/>
            <div><div style={{fontSize:13,fontWeight:500,color:over?"#791F1F":"#085041"}}>{over?`Paying ${gap}% above market benchmark`:`Within ${Math.abs(Number(gap))}% of benchmark`}</div>
            <div style={{fontSize:11,color:over?"#A32D2D":"#0F6E56",marginTop:2}}>Your cost: AED {horecaCostTiered?.toFixed(2)} · Benchmark: AED {pres.horecaBenchmark?.toFixed(2)} · {activeTier!=="conventional"?`(${TIER_META[activeTier].label} tier)`:""}</div></div>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:4,marginBottom:10}}>
            {[["Wholesale",activeChain.wholesale,SC.wholesale],["Retail shelf",activeChain.retail,SC.retail],["Your cost",horecaCostTiered,"#378ADD"],["Benchmark",pres.horecaBenchmark,"#888780"]].map(([l,v,c])=><div key={l} style={{display:"flex",alignItems:"center",gap:8}}>
              <div style={{fontSize:11,color:"var(--color-text-secondary)",width:90,flexShrink:0}}>{l}</div>
              <div style={{flex:1,height:12,background:"var(--color-background-secondary)",borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",width:`${((v||0)/maxV)*100}%`,background:c,borderRadius:3}}/></div>
              <div style={{fontSize:11,fontWeight:500,color:c,width:60,textAlign:"right"}}>{v?`AED ${v.toFixed(2)}`:"—"}</div>
            </div>)}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:7}}>
            <div style={{background:"var(--color-background-secondary)",borderRadius:8,padding:"9px 11px"}}><div style={{fontSize:10,color:"var(--color-text-tertiary)",marginBottom:2}}>Typical use</div><div style={{fontSize:12,color:"var(--color-text-primary)"}}>{pres.horecaUsage||"—"}</div></div>
            <div style={{background:"var(--color-background-secondary)",borderRadius:8,padding:"9px 11px"}}><div style={{fontSize:10,color:"var(--color-text-tertiary)",marginBottom:3}}>Supply risk</div><Tag label={(pres.horecaRisk||"low")[0].toUpperCase()+(pres.horecaRisk||"low").slice(1)+" risk"} bg={rb[pres.horecaRisk||"low"]} color={rc[pres.horecaRisk||"low"]} size={11}/></div>
          </div>
        </>}
        {persona==="producer"&&pres.localPremium!==null&&<>
          <div style={{background:(pres.localPremium||0)>=0?"#E1F5EE":"#FAEEDA",borderRadius:10,padding:"12px 14px",marginBottom:10,display:"flex",gap:12,alignItems:"center"}}>
            <i className={`ti ${(pres.localPremium||0)>=0?"ti-plant":"ti-alert-triangle"}`} style={{fontSize:20,color:(pres.localPremium||0)>=0?"#1D9E75":"#854F0B",flexShrink:0}}/>
            <div><div style={{fontSize:13,fontWeight:500,color:(pres.localPremium||0)>=0?"#085041":"#633806"}}>{(pres.localPremium||0)>=0?`UAE local commands +${pres.localPremium}% premium`:`UAE local trading ${Math.abs(pres.localPremium||0)}% below import`}</div>
            <div style={{fontSize:11,marginTop:2,color:(pres.localPremium||0)>=0?"#0F6E56":"#854F0B"}}>{hasLocal&&localFob?`Local FOB: AED ${localFob.toFixed(2)} · Import equiv: AED ${importFob?.toFixed(2)||"—"}`:hasLocal?"UAE local production exists":"No UAE local production tracked"}</div></div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
            {[["Wholesale benchmark",activeChain.wholesale,SC.wholesale,"What Al Aweer pays"],["Retail benchmark",activeChain.retail,SC.retail,"Shelf price"]].map(([l,v,c,sub])=><div key={l} style={{background:"var(--color-background-secondary)",borderRadius:10,padding:"11px 13px"}}><div style={{fontSize:10,color:"var(--color-text-tertiary)",marginBottom:3}}>{l}</div><div style={{fontSize:20,fontWeight:500,color:c}}>{v?`AED ${v.toFixed(2)}`:"—"}</div><div style={{fontSize:10,color:"var(--color-text-secondary)",marginTop:1}}>{sub}</div></div>)}
          </div>
          <div style={{background:"var(--color-background-secondary)",borderRadius:8,padding:"9px 12px"}}><div style={{fontSize:10,color:"var(--color-text-tertiary)",marginBottom:4}}>UAE local supply share</div><div style={{display:"flex",alignItems:"center",gap:8}}><div style={{flex:1,height:8,background:"var(--color-background-primary)",borderRadius:4,overflow:"hidden"}}><div style={{height:"100%",width:`${pres.localShare||2}%`,background:"#1D9E75",borderRadius:4}}/></div><span style={{fontSize:12,fontWeight:500,color:"#1D9E75"}}>{pres.localShare||"<2"}%</span></div></div>
        </>}
      </>}

      {tab==="trend"&&<><SL2>12-month price trend {activeTier!=="conventional"?`(${TIER_META[activeTier].label} tier)`:""}</SL2><TrendChart chain={activeChain}/><div style={{marginTop:8,fontSize:10,color:"var(--color-text-tertiary)"}}>Trend generated from seeded simulation based on real price baselines and typical seasonal patterns. Not a price forecast.</div></>}

      {tab==="origins"&&<>
        <SL2>Supply origins & FOB prices</SL2>
        {pres.origins?.length>0?<>
          <div style={{display:"flex",flexDirection:"column",gap:4,marginBottom:8}}>
            {pres.origins.map((o,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 10px",background:"var(--color-background-secondary)",borderRadius:7}}>
              <span style={{fontSize:18,width:22,textAlign:"center"}}>{o.flag}</span>
              <div style={{flex:1}}><div style={{fontSize:12,fontWeight:500,color:"var(--color-text-primary)"}}>{o.name}</div><div style={{fontSize:10,color:"var(--color-text-secondary)"}}>{o.share}% supply share</div></div>
              <div style={{textAlign:"right"}}><div style={{fontSize:12,fontWeight:500,color:"var(--color-text-primary)"}}>{o.fob?`AED ${(o.fob*tierMult).toFixed(2)}`:"local"}</div><div style={{fontSize:10,color:"var(--color-text-tertiary)"}}>FOB/{PFMT[pres.fmt]?.uLabel||"kg"}</div></div>
            </div>)}
          </div>
          {pres.origins.length>1&&pres.origins[0]?.fob&&pres.origins[pres.origins.length-1]?.fob&&<div style={{background:"#E6F1FB",borderRadius:8,padding:"9px 12px",marginBottom:8,fontSize:12,color:"#0C447C"}}>
            <i className="ti ti-replace" style={{marginRight:5}}/>
            <strong>Origin substitution:</strong> {pres.origins[0].name} (AED {(pres.origins[0].fob*tierMult).toFixed(2)}) → {pres.origins[pres.origins.length-1].name} (AED {(pres.origins[pres.origins.length-1].fob*tierMult).toFixed(2)}) = <strong>AED {((pres.origins[0].fob-pres.origins[pres.origins.length-1].fob)*tierMult).toFixed(2)} FOB saving</strong> ({Math.round((pres.origins[0].fob-pres.origins[pres.origins.length-1].fob)/pres.origins[0].fob*100)}% reduction). Verify scorecard first.
          </div>}
          {!showSup?<button onClick={()=>setShowSup(true)} style={{width:"100%",fontSize:12,padding:"9px 14px",background:"#1D9E75",color:"#fff",border:"none",borderRadius:8,cursor:"pointer",fontWeight:500,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
            <i className="ti ti-building-warehouse"/>View available suppliers by origin
          </button>:<SupplierPanel origins={pres.origins} onClose={()=>setShowSup(false)}/>}
        </>:<div style={{fontSize:12,color:"var(--color-text-tertiary)"}}>No origin data available.</div>}
      </>}

      {tab==="scorecard"&&<><SL2>Origin scorecard (country level)</SL2><ScorecardTab pres={pres}/></>}
      {tab==="patterns"&&<PatternsTab pres={pres}/>}
      {tab==="signals"&&<SignalsTab pres={pres}/>}
      {tab==="gcc"&&<><SL2>GCC price comparison {activeTier!=="conventional"?`(${TIER_META[activeTier].label})`:"(Conventional)"}</SL2><GCCTab chain={activeChain}/></>}
      {tab==="alerts"&&<AlertsTab pres={pres} varId={variety.id} alertRules={alertRules} setAlertRules={setAlertRules}/>}
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App(){
  const liveCrops=CROPS.filter(c=>c.status==="live");
  const [activeCrop,setActiveCrop]=useState(liveCrops[0]);
  const [activeGroup,setActiveGroup]=useState(liveCrops[0].groups[0]?.id);
  const [activeVariety,setActiveVariety]=useState(liveCrops[0].groups[0]?.varieties[0]);
  const [activePres,setActivePres]=useState(liveCrops[0].groups[0]?.varieties[0]?.presentations[0]);
  const [persona,setPersona]=useState("importer");
  const [showAnomalies,setShowAnomalies]=useState(false);
  const [showMethodology,setShowMethodology]=useState(false);
  const [alertRules,setAlertRules]=useState([]);
  const [search,setSearch]=useState("");

  const p=PERSONAS.find(x=>x.id===persona);
  const allPres=CROPS.filter(c=>c.status==="live").flatMap(c=>c.groups.flatMap(g=>g.varieties.flatMap(v=>v.presentations.map(pr=>({...pr,cropLabel:c.label,cropEmoji:c.emoji,varietyLabel:v.label})))));
  const anomalyCount=allPres.filter(pr=>pr.anomaly).length;
  const alertCount=alertRules.length;

  function pickCrop(crop){
    if(crop.status!=="live")return;
    const g=crop.groups[0];const v=g?.varieties[0];const pr=v?.presentations[0];
    setActiveCrop(crop);setActiveGroup(g?.id);setActiveVariety(v);setActivePres(pr);setSearch("");
  }
  function pickVariety(v){setActiveVariety(v);setActivePres(v.presentations[0]);}
  function pickPres(pr){setActivePres(pr);}

  const currentGroups=activeCrop?.groups||[];
  const currentGroup=currentGroups.find(g=>g.id===activeGroup);
  const currentVarieties=search?currentGroups.flatMap(g=>g.varieties).filter(v=>v.label.toLowerCase().includes(search.toLowerCase())):currentGroup?.varieties||[];

  return(
    <div style={{fontFamily:"var(--font-sans)",padding:"0.75rem 0",maxWidth:740}}>
      {showMethodology&&<MethodologyDrawer onClose={()=>setShowMethodology(false)}/>}

      {/* TOP BAR */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14,flexWrap:"wrap",gap:8}}>
        <div>
          <h1 style={{fontSize:17,fontWeight:500,color:"var(--color-text-primary)",margin:0}}>Produce Price Monitor</h1>
          <p style={{fontSize:12,color:"var(--color-text-secondary)",margin:"2px 0 0"}}>UAE · GCC market intelligence · Demo data · May 2026</p>
        </div>
        <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
          <button onClick={()=>setShowAnomalies(!showAnomalies)} style={{fontSize:11,padding:"5px 10px",display:"flex",alignItems:"center",gap:4,background:showAnomalies?"#FCEBEB":"var(--color-background-primary)",borderColor:showAnomalies?"#F09595":"var(--color-border-tertiary)",color:showAnomalies?"#791F1F":"var(--color-text-secondary)"}}>
            <i className="ti ti-bolt"/>{anomalyCount} anomal{anomalyCount!==1?"ies":"y"}
          </button>
          <button style={{fontSize:11,padding:"5px 10px",display:"flex",alignItems:"center",gap:4,background:"var(--color-background-primary)",borderColor:"var(--color-border-tertiary)",color:"var(--color-text-secondary)",position:"relative"}}>
            <i className="ti ti-bell"/>{alertCount} alert{alertCount!==1?"s":""}
            {alertCount>0&&<span style={{position:"absolute",top:2,right:2,width:7,height:7,borderRadius:"50%",background:"#E24B4A"}}/>}
          </button>
          <button onClick={()=>setShowMethodology(true)} style={{fontSize:11,padding:"5px 10px",display:"flex",alignItems:"center",gap:4,background:"var(--color-background-primary)",borderColor:"var(--color-border-tertiary)",color:"var(--color-text-secondary)"}}>
            <i className="ti ti-database"/>Methodology
          </button>
        </div>
      </div>

      {showAnomalies&&<AnomalyFeed allPres={allPres} onClose={()=>setShowAnomalies(false)}/>}

      {/* PERSONAS */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:6,marginBottom:16}}>
        {PERSONAS.map(px=><div key={px.id} onClick={()=>setPersona(px.id)} style={{padding:"10px 12px",borderRadius:10,border:`1.5px solid ${persona===px.id?px.color:"var(--color-border-tertiary)"}`,background:persona===px.id?px.bg:"var(--color-background-primary)",cursor:"pointer"}}>
          <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}><i className={`ti ${px.icon}`} style={{fontSize:15,color:persona===px.id?px.color:"var(--color-text-tertiary)"}}/><span style={{fontSize:11,fontWeight:500,color:persona===px.id?px.color:"var(--color-text-secondary)"}}>{px.label}</span></div>
          <div style={{fontSize:10,color:persona===px.id?px.color:"var(--color-text-tertiary)",fontStyle:"italic"}}>"{px.tagline}"</div>
        </div>)}
      </div>

      {/* CROP SELECTOR */}
      <SL2>Select crop</SL2>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(100px,1fr))",gap:5,marginBottom:16}}>
        {CROPS.map(c=>{const isLive=c.status==="live";const isA=activeCrop?.id===c.id;return(
          <div key={c.id} onClick={()=>pickCrop(c)} style={{padding:"9px 10px",borderRadius:10,border:`1.5px solid ${isA?p.color:"var(--color-border-tertiary)"}`,background:isA?p.bg:"var(--color-background-primary)",cursor:isLive?"pointer":"default",opacity:isLive?1:.52}}>
            <div style={{fontSize:20,marginBottom:3}}>{c.emoji}</div>
            <div style={{fontSize:11,fontWeight:500,color:isA?p.color:"var(--color-text-primary)",marginBottom:3,lineHeight:1.2}}>{c.label}</div>
            <div style={{fontSize:9,background:isLive?(isA?p.color:"#E1F5EE"):"#F1EFE8",color:isLive?(isA?"#fff":"#085041"):"#B4B2A9",padding:"1px 6px",borderRadius:99,fontWeight:500,display:"inline-block"}}>{isLive?"Live":"Soon"}</div>
          </div>
        );})}
      </div>

      {/* VARIETY EXPLORER */}
      {activeCrop?.groups.length>0&&<>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder={`Search ${activeCrop.label.toLowerCase()} varieties...`} style={{width:"100%",marginBottom:10}}/>
        {!search&&<div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:8}}>
          {currentGroups.map(g=><button key={g.id} onClick={()=>{setActiveGroup(g.id);pickVariety(g.varieties[0]);}} style={{fontSize:11,padding:"4px 11px",borderRadius:99,background:activeGroup===g.id?p.color:"transparent",color:activeGroup===g.id?"#fff":"var(--color-text-secondary)",borderColor:activeGroup===g.id?p.color:"var(--color-border-tertiary)"}}>
            {g.label}
            {g.varieties.some(v=>v.presentations.some(pr=>pr.alert))&&<span style={{width:5,height:5,borderRadius:"50%",background:activeGroup===g.id?"rgba(255,255,255,0.8)":"#E24B4A",display:"inline-block",marginLeft:4,verticalAlign:"middle"}}/>}
          </button>)}
        </div>}
        {!search&&currentGroup?.desc&&<p style={{fontSize:12,color:"var(--color-text-secondary)",marginBottom:10,lineHeight:1.5}}>{currentGroup.desc}</p>}

        <div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:10}}>
          {currentVarieties.map(v=>{const sm=STATUS_M[v.status];const isA=activeVariety?.id===v.id;return(
            <div key={v.id} onClick={()=>pickVariety(v)} style={{padding:"4px 10px",borderRadius:99,border:`0.5px solid ${isA?p.color:"var(--color-border-tertiary)"}`,background:isA?p.color:"var(--color-background-primary)",color:isA?"#fff":"var(--color-text-secondary)",fontSize:12,cursor:"pointer",display:"flex",alignItems:"center",gap:4}}>
              {v.label}
              {!v.gcclisted?<Tag label="Not in GCC" bg={isA?"rgba(255,255,255,0.2)":"#F1EFE8"} color={isA?"#fff":"#B4B2A9"} size={9}/>
              :<Tag label={sm.label} bg={isA?"rgba(255,255,255,0.2)":sm.bg} color={isA?"#fff":sm.color} size={9}/>}
              {v.presentations.some(pr=>pr.alert)&&<span style={{width:5,height:5,borderRadius:"50%",background:isA?"rgba(255,255,255,0.9)":"#E24B4A",display:"inline-block"}}/>}
            </div>
          );})}
        </div>

        {activeVariety?.presentations.length>1&&<div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:12,alignItems:"center"}}>
          <span style={{fontSize:11,color:"var(--color-text-tertiary)"}}>Format:</span>
          {activeVariety.presentations.map(pr=>{const fm=PFMT[pr.fmt];const isA=activePres?.id===pr.id;return(
            <div key={pr.id} onClick={()=>pickPres(pr)} style={{display:"flex",alignItems:"center",gap:5,padding:"5px 10px",borderRadius:8,border:`1.5px solid ${isA?p.color:"var(--color-border-tertiary)"}`,background:isA?p.bg:"var(--color-background-primary)",cursor:"pointer"}}>
              <i className={`ti ${fm?.icon}`} style={{fontSize:12,color:isA?p.color:fm?.color}}/>
              <div><div style={{fontSize:11,fontWeight:500,color:isA?p.color:"var(--color-text-primary)"}}>{pr.label}</div>
              <div style={{fontSize:9,color:isA?p.color:"var(--color-text-tertiary)"}}>{pr.weight||fm?.label}</div></div>
              {pr.alert&&<span style={{width:5,height:5,borderRadius:"50%",background:"#E24B4A"}}/>}
            </div>
          );})}
        </div>}

        {activePres&&activeVariety&&<DetailPanel pres={activePres} variety={activeVariety} persona={persona} alertRules={alertRules} setAlertRules={setAlertRules}/>}
      </>}

      {/* FOOTER */}
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:14,paddingTop:10,borderTop:"0.5px solid var(--color-border-tertiary)"}}>
        {[["ti-refresh","Demo data · retail prices calibrated to real 2025–2026 market data"],["ti-database","Carrefour UAE, LuLu, FAO GIEWS, GroentenFruit Huis, FEPEX, EACCE, HEIA"],["ti-lock","FOB & wholesale are modeled — see Methodology for confidence levels"]].map(([icon,txt])=><span key={icon} style={{fontSize:10,color:"var(--color-text-tertiary)",display:"flex",alignItems:"center",gap:4}}><i className={`ti ${icon}`}/>{txt}</span>)}
        <button onClick={()=>setShowMethodology(true)} style={{fontSize:10,color:"#378ADD",background:"transparent",border:"none",cursor:"pointer",padding:0,display:"flex",alignItems:"center",gap:3}}><i className="ti ti-external-link" style={{fontSize:11}}/>Full methodology →</button>
      </div>
    </div>
  );
}
