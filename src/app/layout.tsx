import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Cricket Watch Party — Stream Matches Together with Friends",
  description:
    "Watch live cricket matches with your friends in private rooms with peer-to-peer voice, optional camera, and real-time chat.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col cricket-gradient antialiased selection:bg-emerald-500 selection:text-black">
        <Navbar />
        <main className="flex-1 flex flex-col">{children}</main>
      </body>
    </html>
  );
}

