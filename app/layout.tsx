import { Providers } from './providers'
import './globals.css'

export const metadata = {
  title: 'Lesson Structuring Board',
  description: 'Transform messy lesson notes into structured lesson plans',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}