import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter } from "next/font/google";
import Menu from "@/components/Menu";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Móvel CRM",
  description: "CRM para lojas de móveis convencionais e planejados",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} h-full antialiased`}>
      <body className="flex h-full">
        <Menu />
        <main className="flex min-w-0 flex-1 flex-col overflow-auto">
          <Suspense>{children}</Suspense>
        </main>
      </body>
    </html>
  );
}
