import { ref } from 'vue'
import type { ToastMessageOptions } from 'primevue/toast'

export const notifications = ref<(ToastMessageOptions & { key: number })[]>([])
let sequence = 0
export function notify(detail: string, severity: 'success' | 'error' = 'error') {
  notifications.value = [...notifications.value, { key: ++sequence, severity, summary: severity === 'error' ? 'Ошибка' : 'Готово', detail, life: 4500 }]
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Произошла ошибка. Попробуйте снова.'
}
