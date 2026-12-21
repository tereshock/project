<script setup lang="ts">
defineProps<{ id: string; message?: string }>()
</script>

<template>
  <small v-if="message" :id="id" class="form-error" role="alert">{{ message }}</small>
</template>
