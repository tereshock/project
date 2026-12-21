<script setup lang="ts">
import { watch } from 'vue'
import Toast from 'primevue/toast'
import { useToast } from 'primevue/usetoast'
import { notifications } from '@/composables/notifications'

const toast = useToast()
watch(notifications, messages => {
  if (!messages.length) return
  notifications.value = []
  messages.forEach(({ key: _key, ...message }) => toast.add(message))
}, { immediate: true })
</script>

<template><Toast position="top-right" /></template>
