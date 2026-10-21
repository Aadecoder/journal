import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Keycap({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <kbd className={cn('keycap', className)}>{children}</kbd>
}
