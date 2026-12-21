<script setup lang="ts">
import { ref, useId } from 'vue'
import ChevronIcon from './icons/ChevronIcon.vue'

const open = ref(false)
const contentId = useId()
</script>

<template>
  <div class="disclosure" :class="{ 'disclosure-open': open }">
    <button class="disclosure-trigger" type="button" :aria-expanded="open" :aria-controls="contentId" @click="open = !open">
      <slot name="trigger" :open="open" />
      <ChevronIcon :size="16" />
    </button>
    <Transition name="disclosure">
      <div v-show="open" :id="contentId" class="disclosure-panel" :inert="!open">
        <div class="disclosure-content"><slot /></div>
      </div>
    </Transition>
  </div>
</template>
