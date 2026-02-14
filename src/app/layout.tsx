import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "LangGraph Multi-Agent Prototype",
  description: "Supervisor Pattern with Policy and Account specialists",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "ui-sans-serif, system-ui", padding: 24 }}>{children}</body>
    </html>
  );
}
