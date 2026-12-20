import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter, Manrope } from "next/font/google";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";
import { NoPinchZoom } from "@/components/NoPinchZoom";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
// staff (direction « Parquet ») : sans arrondie, lisible en tableau
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });
// titres et chiffres : condensée sportive. Droite côté staff, italique côté
// joueur (la direction du site vpf-basket).
const barlow = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  style: ["normal", "italic"],
  variable: "--font-barlow",
});

export const metadata: Metadata = {
  title: "VPF — Centre de Performance",
  description: "Suivi de performance et de discipline des joueurs VPF",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "VPF",
    startupImage: [
      { url: "/splash/splash-640x1136.png", media: "(device-width: 320px) and (device-height: 568px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" },
      { url: "/splash/splash-750x1334.png", media: "(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" },
      { url: "/splash/splash-828x1792.png", media: "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2) and (orientation: portrait)" },
      { url: "/splash/splash-1125x2436.png", media: "(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/splash/splash-1170x2532.png", media: "(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/splash/splash-1179x2556.png", media: "(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/splash/splash-1242x2208.png", media: "(device-width: 414px) and (device-height: 736px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/splash/splash-1242x2688.png", media: "(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/splash/splash-1284x2778.png", media: "(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
      { url: "/splash/splash-1290x2796.png", media: "(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" },
    ],
  },
  icons: {
    // onglet navigateur : monogramme VPF (le logo complet est illisible en 16-32px)
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f2a4a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  // Le pinch-to-zoom natif faisait blanchir la page (WebKit) : on le coupe
  // franchement — Android suit `user-scalable`, iOS suit `touch-action`
  // (globals.css) et la garde `gesturestart` (NoPinchZoom). Le zoom d'une
  // fiche de séance passe par SessionSheet (plein écran défilable).
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body
        className={`${inter.variable} ${barlow.variable} ${manrope.variable} antialiased`}
      >
        <PwaRegister />
        <NoPinchZoom />
        {children}
      </body>
    </html>
  );
}
