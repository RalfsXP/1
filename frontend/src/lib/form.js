import { ref } from 'vue'
import { t } from './i18n'

/**
 * What every create/edit form needs: saving state, the server's messages and a two-tap delete.
 * `submit(task)` runs the request and calls `onDone` when it worked.
 */
export function useSaveForm(onDone) {
  const saving = ref(false)
  const errors = ref([])
  const confirmingDelete = ref(false)

  function reset() {
    errors.value = []
    confirmingDelete.value = false
  }

  async function submit(task) {
    saving.value = true
    errors.value = []
    try {
      await task()
      onDone()
    } catch (e) {
      errors.value =
        e.response?.status === 422
          ? Object.values(e.response.data.errors ?? {}).map((list) => list[0])
          : [t('auth.errorGeneric')]
    } finally {
      saving.value = false
    }
  }

  function remove(task) {
    if (!confirmingDelete.value) confirmingDelete.value = true
    else return submit(task)
  }

  return { saving, errors, confirmingDelete, reset, submit, remove }
}
