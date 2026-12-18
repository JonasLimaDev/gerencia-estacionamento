// app/utils/formatters.ts
export type VinculoBadgeVariant = 'confirm' | 'warning' | 'neutral'

export const VINCULO_LABELS: Record<string, string> = {
  '1': 'Servidor',
  '2': 'Aluno',
  '3': 'Externo',
}

export const VINCULO_OPTIONS = [
  { label: 'Servidor', value: 1 },
  { label: 'Aluno', value: 2 },
  { label: 'Externo', value: 3 },
]

// 1 = Moto confirmado; 0 e 2 mapeados para Automóvel até confirmar o valor exato na API
export const TIPO_VEICULO_LABELS: Record<string, string> = {
  '0': 'Automóvel',
  '1': 'Moto',
  '2': 'Automóvel',
}

export const TIPO_VEICULO_OPTIONS = [
  { label: 'Automóvel', value: 2 }, // troque para 0 se o enum da API usar 0 para Automóvel
  { label: 'Moto', value: 1 },
]

export function getVinculoLabel(vinculo?: string | number | null): string {
  if (vinculo === null || vinculo === undefined || vinculo === '') return 'Externo'
  const key = String(vinculo).trim()
  return VINCULO_LABELS[key] ?? key
}

export function getVinculoVariant(vinculo?: string | number | null): VinculoBadgeVariant {
  const label = getVinculoLabel(vinculo).toLowerCase()
  if (label === 'servidor') return 'neutral'
  if (label === 'aluno') return 'confirm'
  return 'warning'
}

export function getTipoVeiculoLabel(tipo?: string | number | null): string {
  if (tipo === null || tipo === undefined || tipo === '') return ''
  const key = String(tipo).trim()
  return TIPO_VEICULO_LABELS[key] ?? key
}

export function isMotoType(tipo?: string | number | null): boolean {
  return getTipoVeiculoLabel(tipo).toLowerCase() === 'moto'
}

export function formatPlate(plate?: string | null): string {
  if (!plate) return ''
  const clean = plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  if (clean.length === 7) {
    return `${clean.slice(0, 3)}-${clean.slice(3)}`
  }
  return clean
}

export function normalizePlate(plate: string): string {
  return plate.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
}

export function formatDateBR(isoDate?: string | null): string {
  if (!isoDate) return ''
  const [year, month, day] = isoDate.split('-')
  if (!year || !month || !day) return isoDate
  return `${day}/${month}/${year}`
}