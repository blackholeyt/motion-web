export const supersetOptions = (t: (text: string, values?: (string | number)[]) => string) => [
  { value: '' as const, label: t('None') },
  ...(['A', 'B', 'C', 'D'] as const).map((group) => ({ value: group, label: t('Group {0}', [group]) })),
]
