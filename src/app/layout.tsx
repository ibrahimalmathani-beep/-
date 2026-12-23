import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const gamila = localFont({
  src: [
    { path: "../../assets/fonts/GamilaArabic-Light.ttf", weight: "300" },
    { path: "../../assets/fonts/GamilaArabic-Regular.ttf", weight: "400" },
    { path: "../../assets/fonts/GamilaArabic-Medium.ttf", weight: "500" },
    { path: "../../assets/fonts/GamilaArabic-Bold.ttf", weight: "700" },
  ],
  variable: "--font-gamila",
  display: "swap",
});

const outfit = localFont({
  src: [
    { path: "../../assets/fonts/outfit/Outfit-Regular.ttf", weight: "400" },
    { path: "../../assets/fonts/outfit/Outfit-Medium.ttf", weight: "500" },
  ],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: "سحاب",
  description: "نظام مصنع سحاب لإدارة إنتاج الخياطين",
  icons: { icon: "/brand/sahab-symbol-small.svg", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#04061A" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" className={`${gamila.variable} ${outfit.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
