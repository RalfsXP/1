import { onBeforeUnmount, onMounted, reactive, shallowRef } from 'vue'

/*
 * The goal and event forms live once, in AppShell; any view opens them from here.
 * `defaults` pre-fills a new goal ({ period, date }) or event ({ date }).
 */
export const editor = reactive({ kind: null, item: null, defaults: {} })

const open = (kind, item, defaults) => Object.assign(editor, { kind, item, defaults })

export const newGoal = (defaults) => open('goal', null, defaults)
export const editGoal = (occurrence) => open('goal', occurrence.goal, {})
export const newEvent = (defaults = {}) => open('event', null, defaults)
export const editEvent = (occurrence) => open('event', occurrence.event, {})
// The item stays until the next open, so the sheet doesn't change its title while it slides away.
export const closeEditor = () => (editor.kind = null)

/** What the + button adds on the page showing now: { goal?, event? } functions. One = it runs at once, two = a choice. */
export const addActions = shallowRef(null)

export function useAdd(actions) {
  onMounted(() => (addActions.value = actions))
  onBeforeUnmount(() => {
    if (addActions.value === actions) addActions.value = null
  })
}
