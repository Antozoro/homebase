import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "./globals.css";
import { NoZoom } from "@/components/NoZoom";

export const metadata: Metadata = {
  title: "Homebase",
  description: "L'app di casa di Antonio e Gilda: cibo, pulizie, bollette e tutto il resto.",
  appleWebApp: { capable: true, title: "Homebase", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#cfe4ec",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="it">
      <body className="antialiased">
        <NoZoom />
        {children}
      </body>
    </html>
  );
}
