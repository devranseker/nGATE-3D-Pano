import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "nGATE 3D Pano | NETKON",
  description:
    "NETKON nGATE 3D: elektrik panosunu 3 boyutlu kur, kablola, enerji ver ve arıza bul. Tarayıcıda çalışan eğitim ve test simülatörü.",
  icons: {
    icon: "https://netkon.com.tr/images/16x16/17341621/image001-znfzL71PIkyutxsuzQARSg-y8AFG38XU0UuSgt-jgPUuA.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f151c",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <head>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700&family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@400;500;600&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
