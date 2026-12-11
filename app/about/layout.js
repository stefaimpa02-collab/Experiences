// Pagina di presentazione: titolo, descrizione e anteprima per i link condivisi (WhatsApp, social, store)
export const metadata = {
  title: "Experiences – Your travel atlas on a 3D globe",
  description:
    "Track restaurants, stadiums, airports, experiences, motorcycle routes and trips on a 3D globe. Unlock badges, set goals and share your map. In English and Italian.",
  alternates: { canonical: "https://www.experiencesatlas.com/about" },
  openGraph: {
    type: "website",
    url: "https://www.experiencesatlas.com/about",
    siteName: "Experiences",
    title: "Experiences – Every place you've been, on one globe",
    description: "Restaurants, stadiums, airports, routes and trips: your travel atlas, with badges and goals.",
    images: [{ url: "https://www.experiencesatlas.com/landing/og.png", width: 1200, height: 630, alt: "Experiences – Travel Atlas" }],
  },
  twitter: { card: "summary_large_image", images: ["https://www.experiencesatlas.com/landing/og.png"] },
};

export default function AboutLayout({ children }) {
  return children;
}
