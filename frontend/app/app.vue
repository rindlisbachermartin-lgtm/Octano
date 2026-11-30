<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <Transition name="toast">
    <div v-if="toast" class="toast-message" :class="{ 'public-toast': isPublicVehiclePage }" role="status">
      <span><Check :size="17" /></span>{{ toast }}
      <button aria-label="Cerrar aviso" @click="dismissToast">
        <X :size="15" />
      </button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { Check, X } from '@lucide/vue'

const { toast, dismissToast } = useWorkshopToast()
const route = useRoute()
const isPublicVehiclePage = computed(() => route.path.startsWith('/qr/') || route.path.startsWith('/ficha/'))

// Keyboard vs pointer detection for animation preferences
const onKeydown = () => document.documentElement.setAttribute('data-keyboard', '')
const onPointerdown = () => document.documentElement.removeAttribute('data-keyboard')

onMounted(() => {
  // Despierta el backend al abrir la app sin bloquear la pantalla de ingreso.
  // Los errores de las operaciones se muestran en sus formularios habituales.
  void $fetch('/api/health', { retry: 0, timeout: 120_000 }).catch(() => {})
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('pointerdown', onPointerdown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('pointerdown', onPointerdown)
})
</script>
