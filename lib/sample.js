"use client";
// Dati di esempio (presi dalle schermate di design) per provare l'app
import { bulkPut, uid, now } from "./db";
import { routeStats } from "./routes";

// Testi nella lingua dell'app (2.5): in italiano città, paesi, note e viaggi non restano in inglese
const IT = {
  Milan: "Milano", London: "Londra", Barcelona: "Barcellona", Seville: "Siviglia",
  Italy: "Italia", "United Kingdom": "Regno Unito", Spain: "Spagna", Norway: "Norvegia",
  "London weekend": "Weekend a Londra", "Norway ": "Norvegia", "Barcelona ": "Barcellona", "Stockholm ": "Stoccolma",
  "Second tier, blue": "Secondo anello blu", "Derby in the rain. Get there an hour early.": "Derby sotto la pioggia. Arrivare un'ora prima.",
  "Summer concert.": "Concerto d'estate.", "Green sky for two hours.": "Cielo verde per due ore.", Seafood: "Pesce", Milanese: "Milanese",
  "North Cape motorcycle tour": "Capo Nord in moto",
};

// Giro in moto Milano – Stelvio – München: tappe principali, i punti in mezzo sono interpolati
const RIDE = [[9.19, 45.464, 120], [9.39, 45.85, 214], [9.87, 46.17, 310], [10.15, 46.33, 700], [10.37, 46.468, 1225], [10.4531, 46.5286, 2757], [10.52, 46.6, 1500], [10.59, 46.62, 900], [10.52, 46.83, 1504], [10.57, 47.14, 816], [10.83, 47.36, 1212], [11.09, 47.49, 708], [11.3, 47.75, 650], [11.575, 48.137, 520]];
function ridePoints(day) {
  const pts = [];
  let t = Date.parse(`${day}T07:30:00Z`);
  for (let i = 0; i < RIDE.length - 1; i++) {
    const [a, b] = [RIDE[i], RIDE[i + 1]];
    for (let k = 0; k < 25; k++) {
      const f = k / 25;
      pts.push([+(a[0] + (b[0] - a[0]) * f + Math.sin(k) * 0.003).toFixed(5), +(a[1] + (b[1] - a[1]) * f).toFixed(5), Math.round(a[2] + (b[2] - a[2]) * f), t]);
      t += 80000;
    }
  }
  pts.push([11.575, 48.137, 520, t]);
  return pts;
}

export async function loadSample(lang = "en") {
  const L = (s) => (lang === "it" && IT[s]) || s.trim();
  const P = (name_en, category, lat, lng, city, country, country_code, extra = {}) => ({
    id: uid(), name_en, category, lat, lng, city: L(city), country: L(country), country_code, details: {}, created_at: now(), wish: false, ...extra,
  });
  const places = {
    mxp: P("Milan Malpensa Airport", "airport", 45.6301, 8.7255, "Milan", "Italy", "IT", { name_it: "Aeroporto di Milano Malpensa", details: { iata: "MXP" } }),
    bri: P("Bari Karol Wojtyła Airport", "airport", 41.1389, 16.7606, "Bari", "Italy", "IT", { name_it: "Aeroporto di Bari", details: { iata: "BRI" } }),
    lhr: P("London Heathrow Airport", "airport", 51.47, -0.4543, "London", "United Kingdom", "GB", { details: { iata: "LHR" } }),
    bcn: P("Barcelona El Prat Airport", "airport", 41.2974, 2.0833, "Barcelona", "Spain", "ES", { details: { iata: "BCN" } }),
    osl: P("Oslo Gardermoen Airport", "airport", 60.1976, 11.1004, "Oslo", "Norway", "NO", { details: { iata: "OSL" } }),
    tos: P("Tromsø Airport", "airport", 69.6833, 18.9189, "Tromsø", "Norway", "NO", { details: { iata: "TOS" } }),
    siro: P("San Siro Stadium", "stadium", 45.4781, 9.124, "Milan", "Italy", "IT", { name_it: "Stadio San Siro" }),
    emirates: P("Emirates Stadium", "stadium", 51.5549, -0.1084, "London", "United Kingdom", "GB"),
    sanNicola: P("San Nicola Stadium", "stadium", 41.0847, 16.8401, "Bari", "Italy", "IT", { name_it: "Stadio San Nicola" }),
    porto: P("Osteria del Porto", "restaurant", 41.1284, 16.8695, "Bari", "Italy", "IT"),
    trattoria: P("Trattoria Milanese", "restaurant", 45.4627, 9.1859, "Milan", "Italy", "IT"),
    borough: P("Borough Market", "restaurant", 51.5055, -0.091, "London", "United Kingdom", "GB"),
    boqueria: P("La Boqueria", "restaurant", 41.3817, 2.1716, "Barcelona", "Spain", "ES"),
    sagrada: P("Sagrada Família", "experience", 41.4036, 2.1744, "Barcelona", "Spain", "ES", { name_it: "Sagrada Família" }),
    fjord: P("Fjord cruise", "experience", 60.3913, 5.3221, "Bergen", "Norway", "NO", { name_it: "Crociera nei fiordi" }),
    aurora: P("Northern lights tour", "experience", 69.6492, 18.9553, "Tromsø", "Norway", "NO", { name_it: "Tour dell'aurora boreale" }),
    duomo: P("Milan Cathedral", "other", 45.4642, 9.1916, "Milan", "Italy", "IT", { name_it: "Duomo di Milano" }),
    campNou: P("Camp Nou", "stadium", 41.3809, 2.1228, "Barcelona", "Spain", "ES", { wish: true }),
    seville: P("Tapas in Seville", "restaurant", 37.3891, -5.9845, "Seville", "Spain", "ES", { name_it: "Tapas a Siviglia", wish: true }),
    northCape: P("North Cape", "other", 71.1685, 25.7838, "Nordkapp", "Norway", "NO", { name_it: "Capo Nord", wish: true }),
  };
  const y = new Date().getFullYear();
  const trips = {
    london: { id: uid(), name: L("London weekend"), start_date: `${y - 1}-03-14`, end_date: `${y - 1}-03-17` },
    norway: { id: uid(), name: L("Norway "), start_date: `${y}-02-08`, end_date: `${y}-02-15` },
    barcelona: { id: uid(), name: L("Barcelona "), start_date: `${y}-05-01`, end_date: `${y}-05-04` },
    stockholm: { id: uid(), name: L("Stockholm "), start_date: `${y + 1}-01-16`, end_date: `${y + 1}-01-19` },
  };
  // created_at crescente: due aeroporti nello stesso giorno restano nell'ordine scritto qui (andata e ritorno giusti)
  let seq = 0;
  const t0 = Date.now();
  const V = (place, date, rating, extra = {}) => ({ id: uid(), place_id: places[place].id, trip_id: null, visited_on: date, rating, notes: "", price: null, with_whom: "", details: {}, created_at: new Date(t0 + seq++).toISOString(), ...extra });
  const visits = [
    V("siro", `${y}-10-12`, 5, { details: { match: "Inter – Milan", score: "2–1", section: L("Second tier, blue") }, with_whom: "Marco", notes: L("Derby in the rain. Get there an hour early.") }),
    V("siro", `${y - 2}-07-06`, 4, { notes: L("Summer concert.") }),
    V("siro", `${y - 7}-04-20`, 5),
    V("trattoria", `${y}-10-12`, 4, { details: { cuisine: L("Milanese"), dishes: "Risotto, cotoletta" }, price: 38 }),
    V("duomo", `${y - 1}-12-08`, 5),
    V("porto", `${y}-09-14`, 5, { details: { cuisine: L("Seafood"), dishes: "Crudo di mare" }, price: 45 }),
    V("porto", `${y - 1}-08-02`, 4),
    V("sanNicola", `${y}-09-13`, 3, { details: { match: "Bari – Palermo", score: "1–1" } }),
    V("bri", `${y - 1}-03-14`, null, { trip_id: trips.london.id, details: { airline: "Ryanair", flight: "FR1234" } }),
    V("lhr", `${y - 1}-03-14`, null, { trip_id: trips.london.id }),
    V("emirates", `${y - 1}-03-15`, 5, { trip_id: trips.london.id, details: { match: "Arsenal – Chelsea", score: "3–1" } }),
    V("borough", `${y - 1}-03-16`, 4, { trip_id: trips.london.id }),
    V("lhr", `${y - 1}-03-17`, null, { trip_id: trips.london.id }),
    V("bri", `${y - 1}-03-17`, null, { trip_id: trips.london.id }),
    V("mxp", `${y}-02-08`, null, { trip_id: trips.norway.id }),
    V("osl", `${y}-02-08`, null, { trip_id: trips.norway.id }),
    V("fjord", `${y}-02-10`, 5, { trip_id: trips.norway.id }),
    V("tos", `${y}-02-12`, null, { trip_id: trips.norway.id }),
    V("aurora", `${y}-02-13`, 5, { trip_id: trips.norway.id, notes: L("Green sky for two hours.") }),
    V("mxp", `${y}-05-01`, null, { trip_id: trips.barcelona.id }),
    V("bcn", `${y}-05-01`, null, { trip_id: trips.barcelona.id }),
    V("sagrada", `${y}-05-02`, 5, { trip_id: trips.barcelona.id }),
    V("boqueria", `${y}-05-02`, 4, { trip_id: trips.barcelona.id }),
  ];
  const goals = [
    { id: uid(), kind: "countries", target: 25, due_date: `${y + 1}-12-31`, done: false, title: null },
    { id: uid(), kind: "stadiums", target: 15, due_date: `${y + 1}-12-31`, done: false, title: null },
    { id: uid(), kind: "custom", target: 1, due_date: `${y + 1}-08-31`, done: false, title: L("North Cape motorcycle tour") },
  ];
  const rideDay = `${y}-07-10`;
  const pts = ridePoints(rideDay);
  const st = routeStats(pts);
  const routes = [{
    id: uid(), name: "Milano – Stelvio – München", type: "moto", date: rideDay, notes: "", trip_id: null, points: pts,
    distance_km: st.distance_km, elevation_gain: st.elevation_gain, duration_s: st.duration_s, source: "sample", created_at: now(),
  }];
  await bulkPut({ places: Object.values(places), trips: Object.values(trips), visits, goals, routes });
}
