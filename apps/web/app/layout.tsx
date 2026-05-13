import type { Metadata } from "next";
import "./globals.css";
import { GlobalNav } from "../components/global-nav";

export const metadata: Metadata = {
  title: "Video-to-Script Workbench",
  description: "AI workbench for turning video into timecoded scripts and story bibles."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="h-screen overflow-hidden bg-paper text-ink">
        <div className="flex h-full">
          <GlobalNav />
          <main className="min-h-0 flex-1 overflow-auto">{children}</main>
        </div>
      </body>
    </html>
  );
}
