import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { APP_NAME } from "@/lib/config";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-source-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${APP_NAME} | Free Research Paper Formatter & Style Auditor`,
  description:
    "Format unformatted APA, MLA, IEEE, Chicago, Harvard, or Vancouver manuscripts in 60 seconds. Free, no paywall, and your drafts stay private.",
};

// Runs before paint to prevent light/dark flash on load
const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('paperpill_theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (t === 'dark' || (!t && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} ${sourceSerif.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[#f5f5f3] font-sans text-slate-900 antialiased selection:bg-[#bac8b1]/50 selection:text-[#1b2319] dark:bg-[#111610] dark:text-slate-100 dark:selection:bg-[#7b9669]/35 dark:selection:text-slate-100">
        {children}
      </body>
    </html>
  );
}
