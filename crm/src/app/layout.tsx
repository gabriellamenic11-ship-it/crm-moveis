import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Lumi CRM",
  description: "CRM para lojas de móveis convencionais e planejados",
};

// Aplica o tema escolhido (claro/escuro) antes de desenhar a página, para não piscar branco.
// A tela de impressão do orçamento fica sempre clara.
const SCRIPT_TEMA = `try{if(localStorage.getItem("tema")==="escuro"&&!location.pathname.startsWith("/imprimir"))document.documentElement.dataset.tema="escuro"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="flex h-full flex-col md:flex-row">{children}</body>
    </html>
  );
}
