// ============================================================
// data.js — Product data, modellen en gedeelde mappen
// ============================================================

// ─── PRODUCT STYLING MAPS (gedeeld door meerdere componenten) ───
const PROD_TAGS = {
  Zonnepanelen: 'ptag-zp',
  Thuisbatterij: 'ptag-tb',
  Warmtepomp:   'ptag-wp'
};
const PROD_ICONS = {
  Zonnepanelen: '☀️',
  Thuisbatterij: '🔋',
  Warmtepomp:   '🌡️'
};

// ─── BATTERIJ MODELLEN (uit Easyway PDFs) ───
const BAT_MODELS = [
  // UNIV5000 serie (IP65, compacter formaat, 52Ah cellen)
  {model:'UNIV-HV ST10k',serie:'UNIV5000',kwh:9.98,usable:9.38,ip:'IP65'},
  {model:'UNIV-HV ST15k',serie:'UNIV5000',kwh:14.97,usable:14.07,ip:'IP65'},
  {model:'UNIV-HV ST20k',serie:'UNIV5000',kwh:19.97,usable:18.77,ip:'IP65'},
  {model:'UNIV-HV ST25k',serie:'UNIV5000',kwh:24.96,usable:23.46,ip:'IP65'},
  {model:'UNIV-HV ST30k',serie:'UNIV5000',kwh:29.95,usable:28.15,ip:'IP65'},
  // UNIV7600 H serie (IP20, 100Ah cellen)
  {model:'UNIV-HV ST15k',serie:'UNIV7600-H',kwh:15.36,usable:14.44,ip:'IP20'},
  {model:'UNIV-HV ST23k',serie:'UNIV7600-H',kwh:23.04,usable:21.66,ip:'IP20'},
  {model:'UNIV-HV ST31k',serie:'UNIV7600-H',kwh:30.72,usable:28.88,ip:'IP20'},
  {model:'UNIV-HV ST38k',serie:'UNIV7600-H',kwh:38.4,usable:36.10,ip:'IP20'},
  {model:'UNIV-HV ST46k',serie:'UNIV7600-H',kwh:46.08,usable:43.32,ip:'IP20'},
  {model:'UNIV-HV ST54k',serie:'UNIV7600-H',kwh:53.76,usable:50.53,ip:'IP20'},
  {model:'UNIV-HV ST62k',serie:'UNIV7600-H',kwh:61.44,usable:57.75,ip:'IP20'},
  // UNIV7600 HP serie (IP65, 100Ah cellen)
  {model:'UNIV-HV ST15k',serie:'UNIV7600-HP',kwh:15.36,usable:14.44,ip:'IP65'},
  {model:'UNIV-HV ST23k',serie:'UNIV7600-HP',kwh:23.04,usable:21.66,ip:'IP65'},
  {model:'UNIV-HV ST31k',serie:'UNIV7600-HP',kwh:30.72,usable:28.88,ip:'IP65'},
  {model:'UNIV-HV ST38k',serie:'UNIV7600-HP',kwh:38.4,usable:36.10,ip:'IP65'},
  {model:'UNIV-HV ST46k',serie:'UNIV7600-HP',kwh:46.08,usable:43.32,ip:'IP65'},
  {model:'UNIV-HV ST54k',serie:'UNIV7600-HP',kwh:53.76,usable:50.53,ip:'IP65'},
  {model:'UNIV-HV ST62k',serie:'UNIV7600-HP',kwh:61.44,usable:57.75,ip:'IP65'},
];

// ─── WARMTEPOMP DATA ───
const WPP = {
  tussenwoning: {1940:80,1980:70,1995:60,2005:40,2020:30},
  hoekwoning:   {1940:95,1980:85,1995:75,2005:50,2020:38},
  vrijstaand:   {1940:105,1980:95,1995:85,2005:55,2020:42}
};
const AFG = {
  vloer:     {label:'Alleen vloerverwarming (<45°C)',factor:1.0},
  vloer_lt:  {label:'Vloerverwarming + LT radiatoren (45–50°C)',factor:1.1},
  vloer_ht:  {label:'Vloerverwarming + HT radiatoren (50–55°C)',factor:1.2},
  ht:        {label:'Alleen HT radiatoren (50–55°C)',factor:1.2}
};
const WTYPE_NL = {tussenwoning:'Tussenwoning',hoekwoning:'Hoekwoning',vrijstaand:'Vrijstaande woning'};
const BJAAR_NL  = {'1940':'Voor 1970','1980':'1970–1990','1995':'1990–2000','2005':'2000–2010','2020':'Nieuwbouw'};
const ISO_NL    = {dak:'Dakisolatie',vloer:'Vloerisolatie',spouw:'Spouwmuurisolatie',glas:'Dubbel/triple glas',gevel:'Gevelisolatie'};
