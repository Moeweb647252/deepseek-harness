/** Locale namespace of this package's dictionaries. */
export const NS = 'subagentCatalogCuration'

/** English row control and failure notice copy. */
export const en = {
  'remove.action': 'Remove from list',
  'remove.pending': 'Removing',
  'remove.running': 'A running subagent cannot be removed',
  'remove.aria': 'Remove {label} from the list',
  'remove.running.aria': 'Cannot remove {label} while it is running',
  'remove.error': 'Unable to remove the subagent. Try again.',
}

/** Keys shared by every dictionary. */
export type CurationKey = keyof typeof en

/** Chinese row control and failure notice copy. */
export const zh: Record<CurationKey, string> = {
  'remove.action': '从列表中移除',
  'remove.pending': '正在移除',
  'remove.running': '运行中的子智能体无法移除',
  'remove.aria': '从列表中移除 {label}',
  'remove.running.aria': '{label} 正在运行，无法移除',
  'remove.error': '无法移除该子智能体，请重试',
}

/** Japanese row control and failure notice copy. */
export const ja: Record<CurationKey, string> = {
  'remove.action': '一覧から削除',
  'remove.pending': '削除中',
  'remove.running': '実行中のサブエージェントは削除できません',
  'remove.aria': '{label} を一覧から削除',
  'remove.running.aria': '{label} は実行中のため削除できません',
  'remove.error': 'サブエージェントを削除できませんでした。もう一度お試しください。',
}

/** Spanish row control and failure notice copy. */
export const es: Record<CurationKey, string> = {
  'remove.action': 'Quitar de la lista',
  'remove.pending': 'Quitando',
  'remove.running': 'No se puede quitar un subagente en ejecución',
  'remove.aria': 'Quitar {label} de la lista',
  'remove.running.aria': 'No se puede quitar {label} mientras se ejecuta',
  'remove.error': 'No se pudo quitar el subagente. Inténtalo de nuevo.',
}

/** French row control and failure notice copy. */
export const fr: Record<CurationKey, string> = {
  'remove.action': 'Retirer de la liste',
  'remove.pending': 'Retrait',
  'remove.running': "Un sous-agent en cours d'exécution ne peut pas être retiré",
  'remove.aria': 'Retirer {label} de la liste',
  'remove.running.aria': 'Impossible de retirer {label} pendant son exécution',
  'remove.error': 'Impossible de retirer le sous-agent. Réessayez.',
}

/** German row control and failure notice copy. */
export const de: Record<CurationKey, string> = {
  'remove.action': 'Aus der Liste entfernen',
  'remove.pending': 'Wird entfernt',
  'remove.running': 'Ein laufender Subagent kann nicht entfernt werden',
  'remove.aria': '{label} aus der Liste entfernen',
  'remove.running.aria': '{label} kann während der Ausführung nicht entfernt werden',
  'remove.error': 'Der Subagent konnte nicht entfernt werden. Erneut versuchen.',
}

/** Russian row control and failure notice copy. */
export const ru: Record<CurationKey, string> = {
  'remove.action': 'Убрать из списка',
  'remove.pending': 'Удаление',
  'remove.running': 'Работающего субагента нельзя убрать',
  'remove.aria': 'Убрать {label} из списка',
  'remove.running.aria': 'Нельзя убрать {label}, пока он работает',
  'remove.error': 'Не удалось убрать субагента. Повторите попытку.',
}

/** Portuguese row control and failure notice copy. */
export const pt: Record<CurationKey, string> = {
  'remove.action': 'Remover da lista',
  'remove.pending': 'Removendo',
  'remove.running': 'Um subagente em execução não pode ser removido',
  'remove.aria': 'Remover {label} da lista',
  'remove.running.aria': 'Não é possível remover {label} enquanto ele está em execução',
  'remove.error': 'Não foi possível remover o subagente. Tente novamente.',
}
