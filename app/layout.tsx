import type { Metadata } from "next";
import { Poppins, Work_Sans } from "next/font/google";
import "./globals.css";
import { CoreAuthProvider } from "@/context/core-auth";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "700", "900"],
  variable: "--font-poppins",
});

const workSans = Work_Sans({
  subsets: ["latin"],
  variable: "--font-work-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://novesix.com"),
  title: "Novesix — Digital Services Agency",
  description: "Novesix connects top freelancers with clients worldwide. Fast, flexible, coordinated by our team.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning={true}>
      <body 
        className={`${poppins.variable} ${workSans.variable} antialiased`}
        suppressHydrationWarning={true}
      >
        <CoreAuthProvider loginPath="/auth/signin">{children}</CoreAuthProvider>
      </body>
    </html>
  );
}
