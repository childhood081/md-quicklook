<script setup lang="ts">
import ClipDialog from './ClipDialog.vue'
import { clipSuffix } from '../utils/compose'
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { EditorView, keymap, placeholder } from '@codemirror/view'
import { Compartment, EditorState } from '@codemirror/state'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { defaultKeymap, history, historyKeymap, redo, selectAll, undo } from '@codemirror/commands'
import { openSearchPanel, search, searchKeymap } from '@codemirror/search'
import { oneDark } from '@codemirror/theme-one-dark'
import { useEditorStore } from '../stores/editor'
import { i18n } from '../i18n'
import { registerEditorCommandHandler, type EditorCommand } from '../utils/editorCommands'

const store = useEditorStore()
const documentId = store.activeDocumentId
const boundDocument = store.documents.find((doc) => doc.id === documentId)
const containerRef = ref<HTMLDivElement>()
let view: EditorView | null = null
let syncFromStore = false
let unregisterCommandHandler: (() => void) | null = null
const placeholderCompartment = new Compartment()

function execBrowserEditCommand(command: 'cut' | 'copy' | 'paste'): boolean {
  view?.focus()
  try {
    return document.execCommand(command)
  } catch {
    return false
  }
}

function handleEditorCommand(command: EditorCommand): boolean {
  if (!view) return false

  switch (command) {
    case 'undo':
      return undo(view)
    case 'redo':
      return redo(view)
    case 'selectAll':
      return selectAll(view)
    case 'find':
      view.focus()
      return openSearchPanel(view)
    case 'cut':
    case 'copy':
    case 'paste':
      return execBrowserEditCommand(command)
  }
}

function createEditor() {
  if (!containerRef.value) return

  const extensions = [
    markdown({ base: markdownLanguage }),
    oneDark,
    history(),
    search(),
    placeholderCompartment.of(placeholder(i18n.global.t('source.placeholder'))),
    keymap.of([...historyKeymap, ...searchKeymap, ...defaultKeymap]),
    EditorView.updateListener.of((update) => {
      if (update.docChanged && !syncFromStore) {
        store.setContent(update.state.doc.toString(), documentId)
      }
    }),
    EditorView.theme({
      '&': { height: '100%' },
      '.cm-scroller': { overflow: 'auto', fontFamily: '"SF Mono", Menlo, Consolas, monospace' },
    }),
  ]

  const state = EditorState.create({
    doc: boundDocument?.currentContent ?? '',
    extensions,
  })

  view = new EditorView({
    state,
    parent: containerRef.value,
  })

  unregisterCommandHandler = registerEditorCommandHandler(handleEditorCommand)
}

// Watch for external content changes (e.g. when file is loaded)
watch(() => boundDocument?.currentContent ?? '', (newContent) => {
  if (view && newContent !== view.state.doc.toString()) {
    syncFromStore = true
    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: newContent,
      },
    })
    syncFromStore = false
  }
})

watch(() => i18n.global.locale.value, () => {
  view?.dispatch({
    effects: placeholderCompartment.reconfigure(
      placeholder(i18n.global.t('source.placeholder')),
    ),
  })
})

onMounted(createEditor)

onUnmounted(() => {
  unregisterCommandHandler?.()
  view?.destroy()
})
function appendClip(text: string) {
  if (!view) return false
  const from = view.state.doc.length
  const insert = clipSuffix(view.state.doc.toString(), text)
  view.dispatch({ changes: { from, insert }, selection: { anchor: from + insert.length }, scrollIntoView: true })
  requestAnimationFrame(() => view?.focus())
  return true
}
</script>

<template>
  <div class="flex flex-col flex-1 overflow-hidden">
    <div class="px-5 py-2 border-b border-[var(--line)]"><ClipDialog :append="appendClip" /></div>
    <div ref="containerRef" class="flex-1 overflow-hidden bg-[var(--charcoal)]"></div>
  </div>
</template>
