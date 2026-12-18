<!-- app/pages/estacionamento/ocorrencias.vue -->
<script setup lang="ts">
import type {
  AnexoOcorrencia,
  CategoriaOcorrencia,
  Ocorrencia,
  OcorrenciaPayload,
} from '../../../shared/types/estacionamento'
import { useEstacionamentoApi } from '../../composables/useEstacionamentoApi'
import {
  OCORRENCIA_TIPO_VEICULO_OPTIONS,
  extractFileName,
  formatDateBR,
  formatDateTimeBR,
  formatPlate,
  getTipoVeiculoLabel,
  isImageAttachment,
  isMotoType,
  isOccurrenceVehicleRegistered,
  isVehicleCategoryName,
  normalizePlate,
  resolveMediaUrl,
} from '../../utils/formatters'

const config = useRuntimeConfig()
const apiBase = computed(() => String(config.public.estacionamentoApiBase || ''))

definePageMeta({
  layout: 'default',
  middleware: ['core-auth'],
})

type VehicleLookupStatus = 'idle' | 'loading' | 'found' | 'not_found' | 'error'

const api = useEstacionamentoApi()
const toast = useToast()

// Categorias carregadas da API (CategoriaModelSchema)
const categories = ref<CategoriaOcorrencia[]>([])

const categoriaOptions = computed(() =>
  categories.value
    .filter((cat): cat is CategoriaOcorrencia & { id: number } => cat.ativa !== false && cat.id !== null)
    .map(cat => ({ label: cat.nome, value: cat.id })),
)

// Listagem por data
const today = new Date().toISOString().split('T')[0] || ''
const selectedDate = ref(today)
const occurrences = ref<Ocorrencia[]>([])
const isLoading = ref(true)

// Modal Ocorrência (Adicionar / Editar)
const isOccurrenceModalOpen = ref(false)
const occurrenceToEdit = ref<Ocorrencia | null>(null)
const isSavingOccurrence = ref(false)
const occurrenceError = ref('')

const occurrenceForm = reactive<{
  categoria_id: number | string | null
  local: string
  data: string
  hora: string
  descricao: string
  placa: string
  cor: string
  tipo: string | number | null
  nome_proprietario: string
}>({
  categoria_id: null,
  local: '',
  data: today,
  hora: '',
  descricao: '',
  placa: '',
  cor: '',
  tipo: '',
  nome_proprietario: '',
})

// Estado da busca automática de veículo por placa
const vehicleLookupStatus = ref<VehicleLookupStatus>('idle')
const vehicleLookupError = ref('')
const lastSearchedPlate = ref('')
const filledByLookup = ref(false)

const selectedCategory = computed(() => {
  if (occurrenceForm.categoria_id === null || occurrenceForm.categoria_id === '') return null
  return categories.value.find(cat => String(cat.id) === String(occurrenceForm.categoria_id)) ?? null
})

const isVehicleCategory = computed(() => isVehicleCategoryName(selectedCategory.value?.nome))

const vehicleTypeOptions = computed(() => {
  const base = [...OCORRENCIA_TIPO_VEICULO_OPTIONS]
  const current = occurrenceForm.tipo === null || occurrenceForm.tipo === undefined
    ? ''
    : String(occurrenceForm.tipo).trim()
  if (current && !base.some(opt => opt.value.toLowerCase() === current.toLowerCase())) {
    base.push({ label: current, value: current })
  }
  return base
})

// Modal Anexos
const isAttachmentsModalOpen = ref(false)
const occurrenceForAttachments = ref<Ocorrencia | null>(null)
const attachments = ref<AnexoOcorrencia[]>([])
const attachmentLegend = ref('')
const isUploadingAttachment = ref(false)
const attachmentsError = ref('')

async function loadCategories() {
  try {
    const data = await api.listOccurrenceCategories()
    categories.value = Array.isArray(data) ? data : []
  } catch (err) {
    toast.alert('Erro ao carregar categorias', extractApiError(err, 'Falha ao buscar categorias.'))
  }
}

function getAutorLabel(occurrence: Ocorrencia): string {
  const nome = occurrence.autor_nome?.trim()
  if (nome) return nome
  const email = occurrence.autor_email?.trim()
  if (email) return email
  if (occurrence.autor_sso_id) return `Usuário #${occurrence.autor_sso_id}`
  return 'Não informado'
}

async function loadOccurrences(date = selectedDate.value) {
  if (!date) return
  isLoading.value = true
  try {
    const data = await api.listOccurrencesByDate(date)
    occurrences.value = Array.isArray(data) ? data : []
  } catch (err) {
    toast.alert('Erro ao carregar', extractApiError(err, 'Falha ao buscar ocorrências.'))
  } finally {
    isLoading.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadOccurrences(), loadCategories()])
})

watch(selectedDate, (newDate) => {
  loadOccurrences(newDate)
})

// Reinicia o status de busca apenas quando o usuário altera a placa manualmente
watch(
  () => occurrenceForm.placa,
  (newPlate) => {
    const normalized = normalizePlate(newPlate)
    if (normalized === lastSearchedPlate.value) return
    vehicleLookupStatus.value = 'idle'
    vehicleLookupError.value = ''
    if (!normalized) {
      lastSearchedPlate.value = ''
      if (filledByLookup.value) {
        clearVehicleDetails()
      }
    }
  },
)

function changeDate(days: number) {
  const parts = selectedDate.value.split('-').map(Number)
  if (parts.length !== 3) return
  const [year, month, day] = parts as [number, number, number]
  const current = new Date(year, month - 1, day)
  current.setDate(current.getDate() + days)

  const yyyy = current.getFullYear()
  const mm = String(current.getMonth() + 1).padStart(2, '0')
  const dd = String(current.getDate()).padStart(2, '0')
  selectedDate.value = `${yyyy}-${mm}-${dd}`
}

function clearVehicleDetails() {
  occurrenceForm.tipo = ''
  occurrenceForm.cor = ''
  occurrenceForm.nome_proprietario = ''
  filledByLookup.value = false
}

function findCategoryIdByName(name?: string | null): number | null {
  if (!name) return null
  const normalized = name.trim().toLowerCase()
  const matched = categories.value.find(cat => cat.nome.trim().toLowerCase() === normalized)
  return matched?.id ?? null
}

function resolveOccurrenceVehicleType(raw?: string | number | null): string {
  if (raw === null || raw === undefined || raw === '') return ''
  const label = getTipoVeiculoLabel(raw)
  const matched = OCORRENCIA_TIPO_VEICULO_OPTIONS.find(
    opt => opt.value.toLowerCase() === label.toLowerCase() || opt.label.toLowerCase() === label.toLowerCase(),
  )
  return matched ? matched.value : label
}

async function handlePlateBlur() {
  if (!isVehicleCategory.value) return
  const normalized = normalizePlate(occurrenceForm.placa)
  if (!normalized || normalized.length < 7) return
  if (normalized === lastSearchedPlate.value && vehicleLookupStatus.value !== 'idle') return

  vehicleLookupStatus.value = 'loading'
  vehicleLookupError.value = ''
  lastSearchedPlate.value = normalized

  try {
    const found = await api.getVehicleByPlate(normalized)
    occurrenceForm.placa = formatPlate(found.placa || normalized)
    occurrenceForm.tipo = resolveOccurrenceVehicleType(found.tipo)
    occurrenceForm.cor = (found.cor || '').toUpperCase()
    occurrenceForm.nome_proprietario = found.proprietario?.nome || ''
    filledByLookup.value = true
    vehicleLookupStatus.value = 'found'
  } catch (err: any) {
    const status = err?.status ?? err?.response?.status
    if (status === 404) {
      if (filledByLookup.value) {
        clearVehicleDetails()
      }
      occurrenceForm.placa = formatPlate(normalized)
      vehicleLookupStatus.value = 'not_found'
    } else {
      vehicleLookupStatus.value = 'error'
      vehicleLookupError.value = extractApiError(err, 'Erro ao consultar placa na API.')
    }
  }
}

function resetOccurrenceForm() {
  occurrenceError.value = ''
  vehicleLookupError.value = ''
  filledByLookup.value = false

  if (occurrenceToEdit.value) {
    const occ = occurrenceToEdit.value
    occurrenceForm.categoria_id = findCategoryIdByName(occ.categoria)
    occurrenceForm.local = occ.local || ''
    occurrenceForm.data = occ.data || ''
    occurrenceForm.hora = occ.hora ? occ.hora.slice(0, 5) : ''
    occurrenceForm.descricao = occ.descricao || ''

    if (occ.veiculo) {
      const normalized = normalizePlate(occ.veiculo.placa)
      lastSearchedPlate.value = normalized
      occurrenceForm.placa = formatPlate(occ.veiculo.placa)
      occurrenceForm.cor = (occ.veiculo.cor || '').toUpperCase()
      occurrenceForm.tipo = resolveOccurrenceVehicleType(occ.veiculo.tipo)
      occurrenceForm.nome_proprietario = occ.veiculo.nome_proprietario || ''
      vehicleLookupStatus.value = isOccurrenceVehicleRegistered(occ.veiculo) ? 'found' : 'not_found'
    } else {
      lastSearchedPlate.value = ''
      occurrenceForm.placa = ''
      clearVehicleDetails()
      vehicleLookupStatus.value = 'idle'
    }
  } else {
    const now = new Date()
    occurrenceForm.categoria_id = null
    occurrenceForm.local = ''
    occurrenceForm.data = selectedDate.value || now.toISOString().split('T')[0] || ''
    occurrenceForm.hora = now.toTimeString().slice(0, 5)
    occurrenceForm.descricao = ''
    lastSearchedPlate.value = ''
    occurrenceForm.placa = ''
    clearVehicleDetails()
    vehicleLookupStatus.value = 'idle'
  }
}

function openNewOccurrence() {
  occurrenceToEdit.value = null
  resetOccurrenceForm()
  isOccurrenceModalOpen.value = true
}

function openEditOccurrence(occurrence: Ocorrencia) {
  occurrenceToEdit.value = occurrence
  resetOccurrenceForm()
  isOccurrenceModalOpen.value = true
}

async function handleSaveOccurrence() {
  occurrenceError.value = ''

  const categoriaId = Number(occurrenceForm.categoria_id)
  if (!categoriaId || Number.isNaN(categoriaId)) {
    occurrenceError.value = 'Selecione uma categoria válida.'
    return
  }

  const normalizedPlate = normalizePlate(occurrenceForm.placa)
  const tipoStr = occurrenceForm.tipo === null || occurrenceForm.tipo === undefined || occurrenceForm.tipo === ''
    ? ''
    : String(occurrenceForm.tipo).trim()

  if (isVehicleCategory.value) {
    if (!normalizedPlate) {
      occurrenceError.value = 'Informe a placa do veículo envolvido.'
      return
    }
    if (!tipoStr) {
      occurrenceError.value = 'Selecione o tipo do veículo envolvido.'
      return
    }
  }

  const editingOccurrence = occurrenceToEdit.value
  const editingId = editingOccurrence?.id

  if (editingOccurrence && (typeof editingId !== 'number' || editingId <= 0)) {
    occurrenceError.value =
      'Não foi possível identificar o ID da ocorrência para edição. Verifique se a API está retornando o campo "id" na listagem.'
    return
  }

  isSavingOccurrence.value = true

  const payload: OcorrenciaPayload = {
    categoria_id: categoriaId,
    descricao: occurrenceForm.descricao.trim(),
    local: occurrenceForm.local.trim(),
    data: occurrenceForm.data,
    hora: occurrenceForm.hora,
    placa: isVehicleCategory.value ? normalizedPlate : null,
    cor: isVehicleCategory.value ? (occurrenceForm.cor.trim().toUpperCase() || null) : null,
    tipo: isVehicleCategory.value ? tipoStr : null,
    nome_proprietario: isVehicleCategory.value
      ? (occurrenceForm.nome_proprietario.trim() || null)
      : null,
  }

  try {
    if (typeof editingId === 'number' && editingId > 0) {
      await api.updateOccurrence(editingId, payload)
      toast.confirm('Ocorrência atualizada', 'Registro atualizado com sucesso.')
    } else {
      await api.createOccurrence(payload)
      toast.confirm('Ocorrência registrada', 'Nova ocorrência adicionada.')
    }
    isOccurrenceModalOpen.value = false
    await loadOccurrences()
  } catch (err) {
    occurrenceError.value = extractApiError(err, 'Não foi possível salvar a ocorrência.')
  } finally {
    isSavingOccurrence.value = false
  }
}

// Ações Modal Anexos
function openAttachments(occurrence: Ocorrencia) {
  occurrenceForAttachments.value = occurrence
  attachmentsError.value = ''
  attachmentLegend.value = ''
  attachments.value = occurrence.anexos ?? []
  isAttachmentsModalOpen.value = true
}

async function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const occId = occurrenceForAttachments.value?.id
  if (typeof occId !== 'number' || occId <= 0) {
    attachmentsError.value =
      'Não foi possível identificar o ID da ocorrência para enviar o anexo. Verifique se a API está retornando o campo "id".'
    input.value = ''
    return
  }

  attachmentsError.value = ''
  isUploadingAttachment.value = true

  try {
    const uploaded = await api.uploadAttachment(occId, file, attachmentLegend.value)
    if (uploaded && uploaded.arquivo) {
      attachments.value = [...attachments.value, uploaded]
    }
    attachmentLegend.value = ''
    toast.confirm('Anexo enviado', 'Arquivo vinculado à ocorrência.')
    await loadOccurrences()

    const refreshed = occurrences.value.find(item => item.id === occId)
    if (refreshed) {
      occurrenceForAttachments.value = refreshed
      if (Array.isArray(refreshed.anexos) && refreshed.anexos.length > 0) {
        attachments.value = refreshed.anexos
      }
    }
  } catch (err) {
    attachmentsError.value = extractApiError(err, 'Não foi possível enviar o anexo.')
  } finally {
    isUploadingAttachment.value = false
    input.value = ''
  }
}
</script>

<template>
  <div class="w-full space-y-5">
    <!-- Navegação do módulo -->
    <nav aria-label="Navegação do Estacionamento" class="flex gap-2 overflow-x-auto pb-1">
      <NuxtLink to="/estacionamento" class="btn btn-sm btn-neutral">
        Consulta de Veículos
      </NuxtLink>
      <NuxtLink to="/estacionamento/proprietarios" class="btn btn-sm btn-neutral">
        Proprietários & Veículos
      </NuxtLink>
      <NuxtLink to="/estacionamento/ocorrencias" class="btn btn-sm btn-confirm">
        Ocorrências
      </NuxtLink>
    </nav>

    <!-- Barra de filtro por data e criação -->
    <CoreCard padding="sm">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 class="typo-section-title">Filtrar por Data</h1>

        <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div class="flex items-center gap-1.5">
            <CoreButton
              variant="neutral"
              size="md"
              aria-label="Dia anterior"
              @click="changeDate(-1)"
            >
              ‹
            </CoreButton>

            <div class="flex-1 sm:w-44">
              <CoreInput v-model="selectedDate" type="date" />
            </div>

            <CoreButton
              variant="neutral"
              size="md"
              aria-label="Próximo dia"
              @click="changeDate(1)"
            >
              ›
            </CoreButton>
          </div>

          <CoreButton variant="confirm" mobile-block @click="openNewOccurrence">
            + Nova Ocorrência
          </CoreButton>
        </div>
      </div>
    </CoreCard>

    <!-- Carregando -->
    <div v-if="isLoading" class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      <CoreCard v-for="n in 3" :key="n" padding="md">
        <div class="space-y-3 animate-pulse">
          <div class="h-4 w-1/3 rounded bg-line" />
          <div class="h-4 w-2/3 rounded bg-surface-muted" />
          <div class="h-14 w-full rounded bg-surface-muted" />
        </div>
      </CoreCard>
    </div>

    <!-- Lista de Ocorrências -->
    <div
      v-else-if="occurrences.length > 0"
      class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
    >
      <CoreCard
        v-for="(occurrence, idx) in occurrences"
        :key="occurrence.id ?? idx"
        padding="md"
        hoverable
        class="h-full"
      >
        <div class="space-y-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <CoreBadge variant="warning" size="sm" appearance="soft">
              {{ occurrence.categoria }}
            </CoreBadge>
            <span class="typo-caption font-mono">
              {{ formatDateBR(occurrence.data) }}<template v-if="occurrence.hora"> • {{ occurrence.hora.slice(0, 5) }}</template>
            </span>
          </div>

          <div class="space-y-0.5">
            <p class="typo-label">{{ occurrence.local }}</p>
            <p class="typo-caption" :title="occurrence.autor_email || undefined">
              Registrado por: {{ getAutorLabel(occurrence) }}
            </p>
          </div>

          <p class="typo-body text-content-muted">
            {{ occurrence.descricao }}
          </p>

          <!-- Veículo envolvido e status no cadastro -->
          <div
            v-if="occurrence.veiculo"
            class="space-y-2 rounded-lg border border-line bg-surface-muted/70 p-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 text-xs font-semibold text-content">
                <svg
                  v-if="isMotoType(occurrence.veiculo.tipo)"
                  class="h-4 w-4 shrink-0 text-content-muted"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="5.5" cy="17.5" r="3.5" />
                  <circle cx="18.5" cy="17.5" r="3.5" />
                  <path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm-3 11.5V14l-3-3 4-3 2 3h2" />
                </svg>
                <svg
                  v-else
                  class="h-4 w-4 shrink-0 text-content-muted"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                  <circle cx="7" cy="17" r="2" />
                  <path d="M9 17h6" />
                  <circle cx="17" cy="17" r="2" />
                </svg>
                <span class="font-mono font-bold">{{ formatPlate(occurrence.veiculo.placa) }}</span>
              </div>

              <CoreBadge
                :variant="isOccurrenceVehicleRegistered(occurrence.veiculo) ? 'confirm' : 'warning'"
                size="sm"
                appearance="soft"
                dot
              >
                {{ isOccurrenceVehicleRegistered(occurrence.veiculo) ? 'Cadastrado' : 'Não cadastrado' }}
              </CoreBadge>
            </div>

            <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-content-muted">
              <span>{{ getTipoVeiculoLabel(occurrence.veiculo.tipo) }}</span>
              <template v-if="occurrence.veiculo.cor">
                <span class="h-3 w-px bg-line" aria-hidden="true" />
                <span class="uppercase">{{ occurrence.veiculo.cor }}</span>
              </template>
              <template v-if="occurrence.veiculo.nome_proprietario">
                <span class="h-3 w-px bg-line" aria-hidden="true" />
                <span class="truncate text-content">{{ occurrence.veiculo.nome_proprietario }}</span>
              </template>
            </div>
          </div>
        </div>

        <div class="mt-auto flex flex-wrap gap-2 border-t border-line pt-4">
          <CoreButton
            variant="warning"
            size="sm"
            class="flex-1"
            @click="openEditOccurrence(occurrence)"
          >
            Editar
          </CoreButton>

          <CoreButton
            variant="neutral"
            size="sm"
            class="flex-1"
            @click="openAttachments(occurrence)"
          >
            Anexos ({{ occurrence.anexos?.length ?? 0 }})
          </CoreButton>
        </div>
      </CoreCard>
    </div>

    <!-- Estado vazio -->
    <CoreCard v-else padding="lg">
      <div class="space-y-2 py-10 text-center">
        <p class="typo-section-title text-content-muted">
          Nenhuma ocorrência registrada nesta data.
        </p>
        <p class="typo-caption">
          Selecione outra data ou registre uma nova ocorrência.
        </p>
      </div>
    </CoreCard>

    <!-- Modal: Registrar / Editar Ocorrência -->
    <CoreModal
      v-model="isOccurrenceModalOpen"
      :title="occurrenceToEdit ? 'Editar Ocorrência' : 'Registrar Nova Ocorrência'"
      subtitle="Detalhes Gerais"
      size="lg"
    >
      <form id="form-occurrence" class="space-y-4" @submit.prevent="handleSaveOccurrence">
        <CoreAlert
          v-if="occurrenceError"
          variant="alert"
          :message="occurrenceError"
          dismissible
          @dismiss="occurrenceError = ''"
        />

        <CoreSelect
          v-model="occurrenceForm.categoria_id"
          label="Categoria"
          placeholder="Selecione uma categoria..."
          :options="categoriaOptions"
          required
          :disabled="isSavingOccurrence"
        />

        <CoreInput
          v-model="occurrenceForm.local"
          label="Local da Ocorrência"
          placeholder="Ex: Portaria 1, Bloco B"
          maxlength="100"
          required
          :disabled="isSavingOccurrence"
        />

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CoreInput
            v-model="occurrenceForm.data"
            label="Data da Ocorrência"
            type="date"
            required
            :disabled="isSavingOccurrence"
          />

          <CoreInput
            v-model="occurrenceForm.hora"
            label="Hora da Ocorrência"
            type="time"
            required
            :disabled="isSavingOccurrence"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="occ-descricao" class="typo-label">
            Descrição Detalhada <span class="text-alert">*</span>
          </label>
          <textarea
            id="occ-descricao"
            v-model="occurrenceForm.descricao"
            rows="4"
            required
            :disabled="isSavingOccurrence"
            placeholder="Descreva o que aconteceu..."
            class="w-full rounded-lg border border-line bg-surface p-3 text-base text-content placeholder:text-content-muted/70 transition-colors focus:border-neutral focus:outline-none focus:ring-2 focus:ring-neutral/20 disabled:opacity-75 sm:rounded-md sm:text-sm"
          />
        </div>

        <!-- Bloco exibido apenas quando a categoria é relacionada a veículos -->
        <div
          v-if="isVehicleCategory"
          class="space-y-4 rounded-xl border border-line bg-surface-muted/40 p-4"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="flex items-center gap-2 text-sm font-semibold text-neutral-border dark:text-content">
              <svg
                class="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                <circle cx="7" cy="17" r="2" />
                <path d="M9 17h6" />
                <circle cx="17" cy="17" r="2" />
              </svg>
              <span>Dados do Veículo Envolvido</span>
            </h4>

            <CoreBadge
              v-if="vehicleLookupStatus === 'loading'"
              variant="neutral"
              size="sm"
              appearance="soft"
            >
              Buscando placa...
            </CoreBadge>
            <CoreBadge
              v-else-if="vehicleLookupStatus === 'found'"
              variant="confirm"
              size="sm"
              appearance="soft"
              dot
            >
              No cadastro de veículos
            </CoreBadge>
            <CoreBadge
              v-else-if="vehicleLookupStatus === 'not_found'"
              variant="warning"
              size="sm"
              appearance="soft"
              dot
            >
              Fora do cadastro (novo registro)
            </CoreBadge>
          </div>

          <CoreInput
            v-model="occurrenceForm.placa"
            label="Placa do Veículo"
            placeholder="ABC-1234"
            maxlength="10"
            required
            :error="vehicleLookupStatus === 'error' ? vehicleLookupError : undefined"
            hint="Digite e saia do campo para buscar."
            :disabled="isSavingOccurrence"
            @blur="handlePlateBlur"
          />

          <CoreAlert
            v-if="vehicleLookupStatus === 'found'"
            variant="confirm"
            message="Veículo encontrado no cadastro. As informações foram preenchidas automaticamente."
          />
          <CoreAlert
            v-else-if="vehicleLookupStatus === 'not_found'"
            variant="warning"
            message="Placa não encontrada no cadastro de veículos. Preencha os dados manualmente para registrar na ocorrência."
          />

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CoreSelect
              v-model="occurrenceForm.tipo"
              label="Tipo"
              placeholder="Selecione..."
              :options="vehicleTypeOptions"
              required
              :disabled="isSavingOccurrence"
            />

            <CoreInput
              v-model="occurrenceForm.cor"
              label="Cor"
              placeholder="Ex: PRATA"
              :disabled="isSavingOccurrence"
            />
          </div>

          <CoreInput
            v-model="occurrenceForm.nome_proprietario"
            label="Proprietário"
            placeholder="Nome do proprietário (Preenchimento automático se encontrado)"
            :disabled="isSavingOccurrence"
          >
            <template #prefix>
              <svg
                class="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </template>
          </CoreInput>
        </div>
      </form>

      <template #footer>
        <CoreButton variant="neutral" :disabled="isSavingOccurrence" @click="resetOccurrenceForm">
          {{ occurrenceToEdit ? 'Restaurar' : 'Limpar' }}
        </CoreButton>
        <CoreButton
          type="submit"
          form="form-occurrence"
          variant="confirm"
          :loading="isSavingOccurrence"
        >
          Salvar
        </CoreButton>
      </template>
    </CoreModal>

    <!-- Modal: Anexos da Ocorrência -->
    <CoreModal
      v-model="isAttachmentsModalOpen"
      title="Anexos da Ocorrência"
      :subtitle="occurrenceForAttachments ? `${occurrenceForAttachments.categoria} • ${occurrenceForAttachments.local}` : undefined"
      size="md"
    >
      <div class="space-y-4">
        <CoreAlert
          v-if="attachmentsError"
          variant="alert"
          :message="attachmentsError"
          dismissible
          @dismiss="attachmentsError = ''"
        />

        <div class="space-y-3">
          <CoreInput
            v-model="attachmentLegend"
            label="Legenda (opcional)"
            placeholder="Descrição curta do arquivo..."
            :disabled="isUploadingAttachment"
          />

          <label class="btn btn-sm btn-confirm cursor-pointer">
            <span>{{ isUploadingAttachment ? 'Enviando...' : '+ Adicionar Arquivo' }}</span>
            <input
              type="file"
              class="hidden"
              :disabled="isUploadingAttachment"
              @change="handleFileSelect"
            >
          </label>
        </div>

       <CoreList
          :items="attachments"
          empty-text="Nenhum anexo vinculado a esta ocorrência."
        >
          <template #item="{ item }">
            <div class="flex items-center gap-3">
              <a
                v-if="isImageAttachment(item.arquivo)"
                :href="resolveMediaUrl(item.arquivo, apiBase)"
                target="_blank"
                rel="noopener noreferrer"
                class="shrink-0 overflow-hidden rounded-md border border-line bg-surface-muted"
              >
                <img
                  :src="resolveMediaUrl(item.arquivo, apiBase)"
                  :alt="item.legenda || extractFileName(item.arquivo)"
                  class="h-12 w-12 object-cover"
                >
              </a>

              <div class="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <a
                  :href="resolveMediaUrl(item.arquivo, apiBase)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="typo-link truncate"
                >
                  {{ item.legenda || extractFileName(item.arquivo) }}
                </a>
                <span v-if="item.enviado_em" class="typo-caption shrink-0 font-mono">
                  {{ formatDateTimeBR(item.enviado_em) }}
                </span>
              </div>
            </div>
          </template>
        </CoreList>
      </div>

      <template #footer>
        <CoreButton variant="neutral" @click="isAttachmentsModalOpen = false">
          Fechar
        </CoreButton>
      </template>
    </CoreModal>
  </div>
</template>