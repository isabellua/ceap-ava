import type { Metadata } from 'next';
import '@fontsource-variable/sora';
import './globals.css';

export const metadata: Metadata = {
  title: 'Portal do aluno CEAP',
  description: 'Notas, frequência, horário, mensalidades e solicitações do Centro de Ensino Superior do Amapá.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
