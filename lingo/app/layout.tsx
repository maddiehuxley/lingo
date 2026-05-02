import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lingo — Image Text Translator",
  description: "Extract and translate text from images. Free, browser-based, no signup.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
