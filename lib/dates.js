// Data del giorno nel fuso orario del telefono ("YYYY-MM-DD").
// toISOString() usa l'ora UTC: in Italia, dopo mezzanotte, darebbe ancora il giorno prima.
export function localDay(d = new Date()) {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}
