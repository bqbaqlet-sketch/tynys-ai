import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tynys AI · Қызылорданың цифрлық егізі",
  description: "Аралдың тартылуы мен Қызылордадағы шаңның таралуын зерттеп, қала аулаларын жасыл белдеумен қорғаңыз.",
};
export const viewport: Viewport = { themeColor: "#0a131e" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="kk"><body>{children}</body></html>;
}
