import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'WPBakery Cleaner',
  description: 'Limpia shortcodes de contenido WordPress / WPBakery',
};

const RootLayout = ({ children }: { children: React.ReactNode }) => (
  <html lang="es">
    <body>{children}</body>
  </html>
);

export default RootLayout;
