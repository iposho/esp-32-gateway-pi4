import { notFound } from 'next/navigation'
import { RequestResetForm } from './form'

export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' as const }

export default async function ResetRequestPage({
  params,
}: {
  params: Promise<{ secret: string }>
}) {
  const { secret } = await params
  const expected = process.env.RESET_PATH_SECRET
  if (!expected || secret !== expected) notFound()
  return <RequestResetForm secret={secret} />
}
