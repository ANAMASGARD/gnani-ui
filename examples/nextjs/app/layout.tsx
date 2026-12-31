import "gnani-ui/styles.css";

export const metadata = { title: "Gnani UI · Next.js example" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui" }}>{children}</body>
    </html>
  );
}
