import type { Metadata } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";

const editorial = Cormorant_Garamond({ subsets: ["latin"], variable: "--font-editorial", weight: ["400", "500"], style: ["normal", "italic"], display: "swap" });
const utility = Manrope({ subsets: ["latin"], variable: "--font-utility", display: "swap" });

export const metadata: Metadata = {
  title: "FORMA Studio | Interior & Spatial Design",
  description: "Thoughtful residential and commercial interior concepts, shaped around the way you live and work.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={`${editorial.variable} ${utility.variable}`}><body>{children}</body></html>;
}

