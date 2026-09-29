import type { Metadata } from "next";
import "./globals.css";
import "./redesign.css";
import "./accounts.css";
import "./catalogue.css";
import "./shopper.css";

export const metadata: Metadata = {
  title: "SmartKart | Better Shopping",
  description: "Plan your shop, find every aisle, and manage trolley operations. SmartKart's interactive Indian hypermarket demo.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
