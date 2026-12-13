export const dynamic = "force-dynamic";
import "@fontsource-variable/archivo/standard.css";
import "@fontsource-variable/schibsted-grotesk";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import "./dashboard.css";
import "./polish.css";
export const metadata = {
  title: "Saarthi · Bengaluru",
  icons: { icon: "/icon.svg" },
  robots: { index: false },
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
