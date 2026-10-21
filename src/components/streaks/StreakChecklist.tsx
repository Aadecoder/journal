import { Check } from 'lucide-react'
import type { StreakDefinition } from '@/types'
import { cn } from '@/lib/utils'

interface StreakChecklistProps {
  streaks: StreakDefinition[]
  completedIds: string[]
  disabled?: boolean
  className?: string
  onToggle: (definition: StreakDefinition, completed: boolean) => void
  onOpenToday?: () => void
}

export function StreakChecklist({
  streaks,
  completedIds,
  disabled = false,
  className,
  onToggle,
  onOpenToday,
}: StreakChecklistProps) {
  return (
    <section className={cn('bg-panel', className)}>
      <div className="flex h-8 items-center justify-between border-b border-line bg-raised px-2.5">
        <span className="text-[9px] uppercase tracking-[0.13em] text-muted">
          streak check-in
        </span>
        <span className="text-[8px] text-dim">
          {completedIds.length}/{streaks.length}
        </span>
      </div>
      <div className="py-1">
        {streaks.length === 0 ? (
          <p className="px-3 py-4 text-center text-[9px] leading-4 text-dim">
            no custom streaks yet.
            <br />
            define one in the streaks view.
          </p>
        ) : (
          streaks.map((streak) => {
            const checked = completedIds.includes(streak.id)
            return (
              <button
                key={streak.id}
                type="button"
                disabled={disabled}
                onClick={() => onToggle(streak, !checked)}
                className={cn(
                  'flex w-full items-center gap-2 px-2.5 py-1 text-left text-[10px] transition-colors',
                  disabled
                    ? 'cursor-default text-dim'
                    : 'text-muted hover:bg-raised/60 hover:text-fg',
                )}
                title={
                  disabled
                    ? "Open today's daily note to check in"
                    : `${checked ? 'Uncheck' : 'Check'} ${streak.name}`
                }
              >
                <span
                  className={cn(
                    'flex h-3.5 w-3.5 shrink-0 items-center justify-center border',
                    checked
                      ? streak.color === 'red'
                        ? 'border-red bg-red text-canvas'
                        : 'border-blue bg-blue text-canvas'
                      : 'border-line-strong bg-canvas',
                  )}
                >
                  {checked ? <Check size={9} strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 flex-1 truncate">{streak.name}</span>
                <span
                  className={cn(
                    'h-1 w-2.5 shrink-0',
                    streak.color === 'red' ? 'bg-red/70' : 'bg-blue/70',
                    !checked && 'opacity-30',
                  )}
                />
              </button>
            )
          })
        )}
      </div>
      {disabled && streaks.length > 0 ? (
        <div className="border-t border-line px-2.5 py-1.5 text-[8px] leading-4 text-dim">
          open today&apos;s daily note to check in.
          {onOpenToday ? (
            <button
              type="button"
              onClick={onOpenToday}
              className="ml-1 text-blue underline underline-offset-2"
            >
              open today
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
