import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Confidential Rummy — FHE card game on Sepolia",
  description: "2-player Rummy with FHE-encrypted hands on Zama FHEVM. Zama Developer Program Season 5.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
