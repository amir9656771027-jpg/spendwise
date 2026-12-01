
import type { Metadata } from "next";
import LiquidMarbleBackground from "@/components/LiquidMarbleBackground";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpendWise — Your Money Journal",
  description: "A mindful money journal inspired by the Kakeibo method.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <LiquidMarbleBackground />
        {children}
      </body>
    </html>
  );
}

