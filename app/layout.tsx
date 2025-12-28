import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import Providers from './providers';

const inter = Inter({ subsets: ['latin'] });

export function generateMetadata(): Metadata {
  return {
    title: 'KeyVault - Secure Credential Management with FHE',
    description: 'Securely store and manage your credentials with Fully Homomorphic Encryption (FHE). Your passwords are encrypted and stored on-chain using Zama FHE technology.',
    metadataBase: new URL('https://key-vault.netlify.app'),
    openGraph: {
      title: 'KeyVault - Secure Credential Management with FHE',
      description: 'Securely store and manage your credentials with Fully Homomorphic Encryption (FHE).',
      url: 'https://key-vault.netlify.app',
      siteName: 'KeyVault',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: 'KeyVault - Secure Credential Management with FHE',
      description: 'Securely store and manage your credentials with Fully Homomorphic Encryption (FHE).',
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="apple-touch-icon" href="/icon.svg" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className={inter.className}>
        <Script
          src="https://cdn.zama.org/relayer-sdk-js/0.3.0-8/relayer-sdk-js.umd.cjs"
          strategy="beforeInteractive"
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

