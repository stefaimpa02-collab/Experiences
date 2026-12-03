// Continenti: per scegliere quale parte del mondo mostrare nella mappa da condividere.
// Ogni luogo va nel continente del suo paese (codice ISO); senza codice si usa la posizione.
const LISTS = {
  europe: "AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK",
  asia: "AE AF AM AZ BD BH BN BT CN GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE",
  africa: "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW",
  namerica: "AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI",
  samerica: "AR BO BR CL CO EC FK GF GY PE PY SR UY VE",
  oceania: "AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV VU WF WS",
};
const BY_CODE = {};
for (const [k, list] of Object.entries(LISTS)) for (const c of list.split(" ")) BY_CODE[c] = k;

// riquadro [[ovest, sud], [est, nord]] da inquadrare
export const CONTINENTS = {
  world: null,
  europe: [[-25, 34], [45, 71]],
  asia: [[25, -11], [150, 56]],
  africa: [[-20, -36], [55, 38]],
  namerica: [[-170, 7], [-50, 72]],
  samerica: [[-92, -57], [-30, 14]],
  oceania: [[110, -48], [180, 0]],
};

export function continentOf(place) {
  const c = (place.country_code || "").toUpperCase();
  if (BY_CODE[c]) return BY_CODE[c];
  for (const [k, b] of Object.entries(CONTINENTS)) {
    if (!b) continue;
    if (place.lng >= b[0][0] && place.lng <= b[1][0] && place.lat >= b[0][1] && place.lat <= b[1][1]) return k;
  }
  return null;
}

export const inContinent = (place, region) => region === "world" || continentOf(place) === region;
