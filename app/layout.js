import "./globals.css";
import { Hind_Siliguri } from "next/font/google";
import Shell from "@/components/Shell";
const bn = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-bn" });
export const dynamic = "force-dynamic";
export const metadata = { title: "Learn Economics", description: "A free, open platform for learning economics with subject-based classes, notes, and infographics." };
const THEME = `try{if(localStorage.getItem("theme")!=="light")document.documentElement.classList.add("dark")}catch(e){document.documentElement.classList.add("dark")}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body className={`${bn.variable} font-bn`}><Shell>{children}</Shell></body>
    </html>
  );
}
