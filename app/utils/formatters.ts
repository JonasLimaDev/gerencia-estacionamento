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

export const TIPO_VEICULO_LABELS: Record<string, string> = {
  '0': 'Automóvel',
  '1': 'Moto',
  '2': 'Automóvel',
}

export const TIPO_VEICULO_OPTIONS = [
  { label: 'Automóvel', value: 2 },
  { label: 'Moto', value: 1 },
]

// Opções em string para SaveOcorrenciaSchema (ajuste `value` se a API esperar outro texto/código)
export const OCORRENCIA_TIPO_VEICULO_OPTIONS = [
  { label: 'Automóvel', value: 'Automóvel' },
  { label: 'Moto', value: 'Moto' },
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

export function isVehicleCategoryName(nome?: string | null): boolean {
  if (!nome) return false
  const normalized = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
  return normalized.includes('veicul')
}

export function isOccurrenceVehicleRegistered(
  veiculo?: { proprietario_registrado?: number | null } | null,
): boolean {
  return (
    typeof veiculo?.proprietario_registrado === 'number'
    && veiculo.proprietario_registrado > 0
  )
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

export function formatDateTimeBR(isoDateTime?: string | null): string {
  if (!isoDateTime) return ''
  const parsed = new Date(isoDateTime)
  if (Number.isNaN(parsed.getTime())) return isoDateTime
  return parsed.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export function extractFileName(filePath?: string | null): string {
  if (!filePath) return 'Arquivo'
  const clean = filePath.split('?')[0] || filePath
  const lastSegment = clean.split('/').filter(Boolean).pop() || clean
  try {
    return decodeURIComponent(lastSegment)
  } catch {
    return lastSegment
  }
}

export function resolveMediaUrl(path?: string | null, baseUrl?: string): string {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  if (!baseUrl) return path
  const cleanBase = baseUrl.replace(/\/+$/, '')
  const cleanPath = path.replace(/^\/+/, '')
  return `${cleanBase}/${cleanPath}`
}

export function isImageAttachment(path?: string | null): boolean {
  if (!path) return false
  const clean = path.split('?')[0] || path
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(clean)
}