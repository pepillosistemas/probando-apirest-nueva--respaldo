import './globals.css';
import MainLayout from '../components/MainLayout';

export const metadata = {
  title: 'Suite Logística 360',
  description: 'Sistema Logístico TCP'
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        <MainLayout>
          {children}
        </MainLayout>
      </body>
    </html>
  );
}