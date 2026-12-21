<script setup lang="ts">
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import Select from 'primevue/select'
import MultiSelect from 'primevue/multiselect'
import Button from 'primevue/button'
import type { RoomFilters } from '@/composables/roomFilters'
import type { FilterErrors } from '@/composables/roomFilters'
import FieldError from './FieldError.vue'
import Disclosure from './Disclosure.vue'

const filters = defineModel<RoomFilters>({ required: true })
defineProps<{ floors: { label: string; value: number }[]; equipment: string[]; active: boolean; errors: FilterErrors }>()
defineEmits<{ reset: [] }>()
</script>

<template>
  <Disclosure class="filter-disclosure">
    <template #trigger>Фильтры переговорных <span v-if="active" class="filter-active">Активны</span></template>
    <section class="room-filters" aria-label="Фильтры переговорных">
    <div class="filter-field">
      <label for="room-search">Название</label>
      <InputText id="room-search" v-model="filters.search" placeholder="Поиск комнаты" maxlength="80" />
      <FieldError id="search-error" :message="errors.search" />
    </div>
    <div class="filter-field">
      <label for="min-capacity">Мест от</label>
      <InputNumber input-id="min-capacity" v-model="filters.minCapacity" :min="1" :max="1000" :use-grouping="false" placeholder="Любое" />
      <FieldError id="capacity-error" :message="errors.minCapacity" />
    </div>
    <div class="filter-field">
      <label for="min-hours">Свободных часов от</label>
      <InputNumber input-id="min-hours" v-model="filters.minHours" :min="0" :max="9" :step="0.5" :max-fraction-digits="2" :use-grouping="false" placeholder="Любое" />
      <FieldError id="hours-error" :message="errors.minHours" />
    </div>
    <div class="filter-field">
      <label for="room-equipment">Оснащение</label>
      <MultiSelect input-id="room-equipment" v-model="filters.equipment" :options="equipment"
        placeholder="Любое" :max-selected-labels="2" selected-items-label="Выбрано: {0}" />
      <FieldError id="equipment-error" :message="errors.equipment" />
    </div>
    <div class="filter-field">
      <label for="room-floor">Этаж</label>
      <Select input-id="room-floor" v-model="filters.floor" :options="floors" option-label="label" option-value="value"
        placeholder="Все этажи" show-clear />
      <FieldError id="floor-error" :message="errors.floor" />
    </div>
    <Button class="filter-reset" label="Сбросить" severity="secondary" text :disabled="!active" @click="$emit('reset')" />
    <small class="filter-note">Часы считаются суммарно до конца рабочего дня. Комната должна иметь всё выбранное оснащение.</small>
    </section>
  </Disclosure>
</template>
