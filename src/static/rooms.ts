import type { Room } from '@/types'

export const rooms: Room[] = [
  { id: 'atlas', name: 'Атлас', capacity: 8, floor: 2, equipment: ['Экран', 'Видеосвязь'] },
  { id: 'orbit', name: 'Орбита', capacity: 6, floor: 3, equipment: ['Экран', 'Доска'] },
  { id: 'vector', name: 'Вектор', capacity: 12, floor: 2, equipment: ['Проектор', 'Видеосвязь'] },
  { id: 'point', name: 'Точка', capacity: 4, floor: 1, equipment: ['Экран', 'Доска'] },
  { id: 'north', name: 'Север', capacity: 10, floor: 4, equipment: ['Экран', 'Видеосвязь'] },
  { id: 'light', name: 'Луч', capacity: 5, floor: 3, equipment: ['Экран', 'Доска'] },
]
