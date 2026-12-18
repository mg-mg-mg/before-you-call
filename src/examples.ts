import { routes } from './airports'
import type { Facts } from './eligibility'

export type Case = Facts & { route: string, date: string }

export const blank: Case = {
  ...routes[0], date: '[flight date]', inScope: true, noticeDays: 'unknown',
  replacement: 'unknown', accepted: 'unknown', arrival: 'unknown', reason: 'unknown',
}

export const examples: Case[] = [
  { ...blank, date: '12 Dec 2026', noticeDays: 3, replacement: 'none', accepted: false, reason: 'none' },
  { ...blank, ...routes[0], date: '12 Dec 2026', noticeDays: 1, replacement: 'none', accepted: false, reason: 'weather' },
  { ...blank, ...routes[0], date: '18 Oct 2026', noticeDays: 15, replacement: 'none', accepted: false, reason: 'technical' },
]
