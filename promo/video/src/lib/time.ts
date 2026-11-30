import { createContext, useContext } from 'react'
import { useTime } from './anim'

/** Start time (s) of the enclosing Sequence, so children can work in absolute video time. */
export const TimeBase = createContext(0)

export function useAbsTime(): number {
  return useContext(TimeBase) + useTime()
}
