import "./globals.css";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

const instrument = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata = {
  title: {
    default: "BOLOS — AI Hinglish Voice-to-Action Brain Dump",
    template: "%s · BOLOS",
  },
  description:
    "Speak or type messy Hinglish thoughts. BOLOS turns voice notes into tasks, money ledgers and clean notes — built for Indian users.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${bricolage.variable} ${instrument.variable}`}>
      <body className="min-h-screen bg-mint text-slate-600 antialiased flex flex-col relative overflow-x-hidden">
        {/* soft emerald ambient wash on the light canvas */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-40 left-[8%] h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl" />
          <div className="absolute bottom-[-20%] right-[4%] h-[28rem] w-[28rem] rounded-full bg-emerald-600/10 blur-3xl" />
        </div>
        <Navbar />
        <main className="flex-1 w-full">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
