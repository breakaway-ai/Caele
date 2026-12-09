import type { Metadata, Viewport } from "next";
import { Geist, Instrument_Serif } from "next/font/google";
import { cn } from "cn";
import { appUrl } from "@/lib/env";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const display = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-display" });

const themeScript = `try{var t=localStorage.getItem("caele-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#007247" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1918" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: "Cáele — Pon tu parte, cobra la tuya",
  description: "Parte la cuenta con tus amigos y cobra con CoDi, directo a tu banco. Sin comisiones y sin una wallet.",
  applicationName: "Cáele",
  openGraph: {
    title: "Cáele — Pon tu parte, cobra la tuya",
    description: "Parte la cuenta con tus amigos y cobra con CoDi, directo a tu banco.",
    locale: "es_MX",
    type: "website",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Cáele: una palma abierta recibe una moneda con la c, y el lema Pon tu parte, cobra la tuya.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Cáele — Pon tu parte, cobra la tuya",
    description: "Parte la cuenta con tus amigos y cobra con CoDi, directo a tu banco.",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={cn(sans.variable, display.variable, "font-sans")} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip-link" href="#contenido">
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  );
}
