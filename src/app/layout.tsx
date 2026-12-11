import type { Metadata } from "next";
import "./globals.css";
import Starfield from "@/components/Starfield";

export const metadata: Metadata = {
  title: "Moreigga Cave — Survey Operations",
  description:
    "AI-assisted survey opportunity, completion, and payout operations hub.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <meta name="theme-color" content="#04060b" />
      </head>
      <body>
        <div className="atmos" aria-hidden>
          <Starfield />
        </div>
        <div className="vignette" aria-hidden />
        {children}
      </body>
    </html>
  );
}
