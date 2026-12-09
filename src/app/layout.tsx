import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Lost & Found Detective | Autonomous Multi-Agent Campus Recovery",
  description:
    "Multimodal AI Lost & Found platform powered by VisionAgent, MatcherAgent, VerifierAgent, and CoordinatorAgent.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
        {children}
      </body>
    </html>
  );
}
