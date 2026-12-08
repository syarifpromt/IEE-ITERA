import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import {
  ThemeInitScript,
  ThemeProvider,
} from "@/components/theme/ThemeProvider";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "IEE ITERA — Portal Akademik & E-Learning Teknik Industri ITERA",
    template: "%s | IEE ITERA",
  },
  description:
    "Industrial Engineering E-Learning — Institut Teknologi Sumatera. Portal informasi jadwal kuliah, berita acara prodi, dan evaluasi file tugas tervalidasi dosen.",
};

export const viewport: Viewport = {
  themeColor: "#0B5AA2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
    >
      <head>
        <ThemeInitScript />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-background text-on-surface font-body antialiased selection:bg-cerulean-tint selection:text-primary"
      >
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
