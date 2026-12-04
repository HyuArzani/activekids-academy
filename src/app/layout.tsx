import { connection } from "next/server";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ActiveKids Academy",
  description: "Sistem manajemen akademi futsal — pendaftaran siswa, kehadiran, pembayaran, dan jadwal latihan.",
  authors: [{ name: "ActiveKids Academy" }],
  openGraph: {
    title: "ActiveKids Academy",
    description: "Sistem manajemen akademi futsal",
    siteName: "ActiveKids Academy",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "ActiveKids Academy",
    description: "Sistem manajemen akademi futsal",
  },
};

// The CSP in src/proxy.ts uses a per-request nonce. Next.js can only attach
// that nonce to its scripts when the page is rendered per request, so every
// route opts out of static prerendering here. Without this, production pages
// are built without a nonce and the browser blocks their scripts.
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await connection();
  return (
    <html lang="id" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
