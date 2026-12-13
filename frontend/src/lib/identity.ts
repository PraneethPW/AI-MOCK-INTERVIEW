import { createContext, useContext } from 'react'
import type { Identity } from './api'
export const IdentityContext = createContext<Identity | null>(null)
export const useIdentity = () => useContext(IdentityContext)!
