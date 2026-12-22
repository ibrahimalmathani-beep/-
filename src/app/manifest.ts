import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "سحاب — مصنع خياطة",
    short_name: "سحاب",
    description: "تسجيل إنتاج الخياطين ومتابعة الأرصدة",
    start_url: "/home",
    display: "standalone",
    dir: "rtl",
    lang: "ar",
    background_color: "#F2F4FA",
    theme_color: "#1C2366",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
