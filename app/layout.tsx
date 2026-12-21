import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Interview Crew: a mock coding interview run by three AI agents",
  description: "An interviewer, a code runner and a grader work as a crew. Code runs against hidden tests in a sandbox, and the grader scores you from the record.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
