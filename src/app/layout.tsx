import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "MotionCut AI", description: "AI talking-head video editor" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
