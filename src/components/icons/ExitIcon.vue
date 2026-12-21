<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 19 })
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M10 4H5v16h5M9 12h12m-5-5 5 5-5 5" />
  </svg>
</template>
