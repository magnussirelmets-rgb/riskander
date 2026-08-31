import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RISKander — juhendatud lauamäng",
  description: "Kõik riskid ühest kohast.",
  icons: { icon: "/brand/riskander-mark.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="et">
      <body>{children}</body>
    </html>
  );
}
