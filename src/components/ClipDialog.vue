<script setup lang="ts">
import { ref } from 'vue'
import { ClipboardPlus } from '@lucide/vue'
import { formatClip, styles, type ClipStyle } from '../utils/compose'

const props = defineProps<{ append: (text: string) => boolean; disabled?: boolean }>()
const modal = ref<HTMLDialogElement>()
const text = ref('')
const style = ref<ClipStyle>('paragraph')
const failed = ref(false)

function submit() {
  if (!text.value.trim() || props.disabled) return
  try {
    if (props.append(formatClip(text.value, style.value))) {
      modal.value?.close()
      text.value = ''
      style.value = 'paragraph'
      return
    }
  } catch { /* Keep the draft available to copy or retry. */ }
  failed.value = true
}
</script>

<template>
  <button class="clip-trigger" :disabled="disabled" :title="$t('compose.append')" @click="failed = false; modal?.showModal()">
    <ClipboardPlus :size="17" />{{ $t('compose.append') }}
  </button>
  <dialog ref="modal" class="clip-modal" :aria-label="$t('compose.append')">
    <form @submit.prevent="submit">
      <header>
        <strong>{{ $t('compose.append') }}</strong>
        <select v-model="style" :aria-label="$t('compose.style')">
          <option v-for="name in styles" :key="name" :value="name">{{ $t('editor.' + name) }}</option>
        </select>
      </header>
      <textarea autofocus v-model="text" :aria-label="$t('compose.paste')" :placeholder="$t('compose.paste')" />
      <p v-if="failed" role="alert">{{ $t('compose.failed') }}</p>
      <footer>
        <button type="button" @click="modal?.close()">{{ $t('compose.cancel') }}</button>
        <button type="submit" :disabled="disabled || !text.trim()">{{ $t('compose.insert') }}</button>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.clip-trigger, .clip-modal button, .clip-modal select {
  color: #154370; background: white; border: 1px solid #cad7e2; border-radius: 6px; cursor: pointer; padding: 6px 10px;
}
.clip-trigger { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; font-size: 14px; white-space: nowrap; }
.clip-trigger:hover { background: #e8f5ff; }
.clip-modal { width: min(480px, calc(100% - 28px)); max-height: calc(var(--mobile-viewport-height, 100dvh) - 24px); margin: auto;
  overflow: auto; border: none; border-radius: 8px; padding: 18px; color: #162638; background: white; font-size: 16px; }
.clip-modal::backdrop { background: #10213f55; }
header, footer { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
footer { justify-content: flex-end; }
textarea { display: block; width: 100%; height: clamp(70px, 30dvh, 220px); margin: 16px 0; border: 1px solid #cad7e2;
  border-radius: 6px; padding: 12px; font-size: 16px; line-height: 1.6; resize: vertical; outline-color: #1565c0; }
.clip-modal button[type=submit] { border-color: #0865cd; color: white; background: #0865cd; }
button:disabled { opacity: .5; cursor: default; }
p { color: #a82134; }
</style>
