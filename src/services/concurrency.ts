// Hand a released slot directly to the oldest waiting request.
export function limitConcurrency(max: number) {
  let active = 0
  const queue: Array<() => void> = []
  return async function schedule<T>(work: () => Promise<T>): Promise<T> {
    if (active < max) active++
    else await new Promise<void>(resolve => queue.push(resolve))
    try {
      return await work()
    } finally {
      const next = queue.shift()
      if (next) next()
      else active--
    }
  }
}
