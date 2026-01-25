import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Interview Filter",
  description: "AI Interview Platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        {/* FONDO ANIMADO */}
        <div className="bg-video-wrapper">
          <video
            autoPlay
            loop
            muted
            playsInline
            className="bg-video"
          >
            <source src="/backgrounds/gotas.mp4" type="video/mp4" />
          </video>
        </div>

        {/* CONTENIDO */}
        <div className="app-content">
          {children}
        </div>
      </body>
    </html>
  );
}