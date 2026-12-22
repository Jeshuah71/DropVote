import type { ReactNode } from 'react'

// Full-page message for closed events, unknown codes and load failures
export function StatusScreen({ title, children, actions, tone = 'quiet' }: {
  title: string
  children: ReactNode
  actions?: ReactNode
  tone?: 'quiet' | 'closed'
}) {
  return (
    <section className="container status-screen" aria-labelledby="status-title">
      <div className={`empty status-screen__card status-screen__card--${tone}`}>
        <div className="empty__visual" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
        <h1 id="status-title" className="status-screen__title">{title}</h1>
        <div className="empty__text">{children}</div>
        {actions && <div className="status-screen__actions">{actions}</div>}
      </div>
    </section>
  )
}
