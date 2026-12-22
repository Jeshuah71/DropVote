import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'

// FLIP animation: when list items change position, slide them from where
// they were to where they are now. Children opt in with data-flip-key.
// Uses offsetTop so page scrolling never triggers spurious movement.

export function useFlip(container: RefObject<HTMLElement | null>, trigger: unknown) {
  const positions = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const list = container.current
    if (!list) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const next = new Map<string, number>()

    list.querySelectorAll<HTMLElement>('[data-flip-key]').forEach((node) => {
      const key = node.dataset.flipKey as string
      const top = node.offsetTop
      next.set(key, top)

      const previous = positions.current.get(key)
      if (previous === undefined || reduceMotion) return

      const delta = previous - top
      if (Math.abs(delta) < 1) return

      node.animate(
        [{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }],
        { duration: 460, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      )
    })

    positions.current = next
  }, [container, trigger])
}
