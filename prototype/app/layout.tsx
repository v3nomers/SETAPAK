import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "SETAPAK — Belajar Bertahap, Tumbuh Hebat",
  description:
    "Pendamping belajar bertahap untuk anak dan orang tua.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
