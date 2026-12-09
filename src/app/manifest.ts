import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cáele",
    short_name: "Cáele",
    description: "Parte la cuenta con tus amigos y salda con CoDi, directo a tu banco.",
    start_url: "/",
    display: "standalone",
    background_color: "#fbfaf4",
    theme_color: "#007247",
    lang: "es-MX",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
