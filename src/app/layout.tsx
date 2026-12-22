import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Oswald } from "next/font/google";
import Script from "next/script";
import { KeyboardDismissRepair } from "@/components/layout/keyboard-dismiss-repair";
import { Providers } from "@/components/providers";
import { env } from "@/lib/env";
import "./globals.css";

const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
  title: { default: "Razor Decor | Төмөр урлал", template: "%s | Razor Decor" },
  description: "Өөрсдийн үйлдвэрт хийсэн төмөр бүтээгдэхүүн: машины гоёл, гэр ахуй, гадна тохижилт, CNC зүсвэр.",
  openGraph: { siteName: "Razor Decor", locale: "mn_MN", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e0d" },
  ],
};

// Text fields match :focus-visible even on a tap, so CSS alone cannot tell a
// click from a Tab; globals.css hides the ring while data-focus is "pointer".
// `e.key` is missing on the keydown Chrome fires for autofill.
const FOCUS_METHOD_SCRIPT = `(function(){var d=document.documentElement;
d.dataset.focus='pointer';
addEventListener('pointerdown',function(){d.dataset.focus='pointer'},true);
addEventListener('keydown',function(e){var k=e.key;if(!k)return;if(k==='Tab'||k.indexOf('Arrow')===0||k==='Home'||k==='End'||k==='PageUp'||k==='PageDown'){d.dataset.focus='keyboard'}},true);})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="mn" className={`${plex.variable} ${oswald.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <Script id="focus-method" strategy="beforeInteractive">
          {FOCUS_METHOD_SCRIPT}
        </Script>
        <Providers>{children}</Providers>
        <KeyboardDismissRepair />
      </body>
    </html>
  );
}
