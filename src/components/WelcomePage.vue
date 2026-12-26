<script setup lang="ts">
import { FilePlus2, FolderOpen, FileText } from '@lucide/vue'
import logo from '../assets/brand.svg'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEditorStore } from '../stores/editor'
import { useToast } from '../composables/useToast'
import { documentName } from '../stores/documentWorkspace'

defineProps<{ isDragOver: boolean }>()
defineEmits<{ open: []; create: [] }>()

const store = useEditorStore()
const { error: showError, warning: showWarning } = useToast()
const { t } = useI18n()

const recentFiles = computed(() => store.recentFiles)

function isValidMarkdownPath(path: string): boolean {
  const lower = path.toLowerCase()
  return lower.endsWith('.md') || lower.endsWith('.markdown')
}

async function openFile(path: string) {
  if (!isValidMarkdownPath(path)) {
    showWarning(t('error.onlyMarkdown'))
    return
  }
  try {
    await store.loadFile(path)
  } catch (e) {
    showError(e instanceof Error ? e.message : String(e))
  }
}

async function openRecent(path: string) {
  await openFile(path)
}

</script>

<template>
  <main class="welcome" :class="{ dragging: isDragOver }">
    <section>
      <img :src="logo" alt="" width="88" height="88" />
      <h1>AI 文档快看</h1>
      <div class="actions">
        <button class="btn-swiss btn-primary" @click="$emit('create')">
          <FilePlus2 :size="18" />{{ $t('compose.create') }}
        </button>
        <button class="btn-swiss btn-secondary" @click="$emit('open')">
          <FolderOpen :size="18" />{{ $t('welcome.chooseFile') }}
        </button>
      </div>
      <p>{{ $t(isDragOver ? 'welcome.dragDropActive' : 'welcome.dragDrop') }}</p>
      <h2 v-if="recentFiles.length">{{ $t('welcome.recentFiles') }}</h2>
      <button v-for="path in recentFiles" :key="path" :title="path" class="recent" @click="openRecent(path)">
        <FileText :size="19" />
        <span>{{ documentName(path) }}<small>{{ path }}</small></span>
      </button>
    </section>
  </main>
</template>

<style scoped>
.welcome { flex: 1; overflow: auto; background: #f7f9fc; color: var(--ink); padding: 48px 24px; }
.welcome.dragging { outline: 3px dashed var(--indigo); outline-offset: -12px; background: #edf7ff; }
section { max-width: 560px; margin: 4vh auto 0; }
img { margin: auto; border-radius: 22%; box-shadow: 0 8px 18px #096dde20; }
h1 { font-size: 30px; font-weight: 750; margin: 18px 0 26px; text-align: center; }
.actions { display: flex; justify-content: center; gap: 14px; }
.actions button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding-inline: 22px; font-size: 15px; }
p { text-align: center; color: var(--muted); font-size: 13px; margin: 16px 0 42px; }
h2 { font-size: 14px; font-weight: 650; margin-bottom: 10px; }
.recent { display: flex; align-items: center; gap: 13px; width: 100%; border-top: 1px solid var(--line); padding: 12px 6px; text-align: left; cursor: pointer; }
.recent:hover { background: #edf4fc; }
.recent svg { color: var(--indigo); flex-shrink: 0; }
span, small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
span { font-size: 15px; font-weight: 600; }
small { font-weight: 400; color: var(--muted); font-size: 12px; }
</style>
