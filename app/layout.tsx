import type { Metadata } from "next";
import "@fontsource-variable/inter/index.css";
import "./style.css";
export const metadata: Metadata = {
  title: "Somewhere — Find where you belong.",
  description:
    "Explore every US county by housing, climate, transportation and more. See how places compare with your priorities.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
