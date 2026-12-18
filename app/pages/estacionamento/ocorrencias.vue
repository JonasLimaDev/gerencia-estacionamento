<!-- app/pages/estacionamento/ocorrencias.vue -->
<script setup lang="ts">
import type {
  AnexoOcorrencia,
  Ocorrencia,
  OcorrenciaPayload,
} from '../../../shared/types/estacionamento'
import { useEstacionamentoApi } from '../../composables/useEstacionamentoApi'
import { formatDateBR, formatPlate } from '../../utils/formatters'

definePageMeta({
  layout: 'default',
  middleware: ['core-auth'],
})

const api = useEstacionamentoApi()
const toast = useToast()

const categoriaOptions = ref<Array<{ label: string; value: string }>>([])

async function loadCategories() {
  try {
    const data = await api.listOccurrenceCategories()
    categoriaOptions.value = data.map((item) => {
      if (typeof item === 'string') {
        return { label: item, value: item }
      }
      const text = item.nome || item.label || item.name || String(item.id ?? '')
      return { label: text, value: text }
    })
  } catch {
    // fallback silencioso caso a API de categorias falhe no carregamento inicial
  }
}

onMounted(async () => {
  await Promise.all([loadOccurrences(), loadCategories()])
})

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
const occurrenceForm = reactive<OcorrenciaPayload>({
  categoria: '',
  local: '',
  data: today,
  hora: '',
  descricao: '',
  placa: '',
})

// Modal Anexos
const isAttachmentsModalOpen = ref(false)
const occurrenceForAttachments = ref<Ocorrencia | null>(null)
const attachments = ref<AnexoOcorrencia[]>([])
const isLoadingAttachments = ref(false)
const isUploadingAttachment = ref(false)
const attachmentsError = ref('')

async function loadOccurrences(date = selectedDate.value) {
  if (!date) return
  isLoading.value = true
  try {
    occurrences.value = await api.listOccurrencesByDate(date)
  } catch (err) {
    toast.alert('Erro ao carregar', extractApiError(err, 'Falha ao buscar ocorrências.'))
  } finally {
    isLoading.value = false
  }
}

onMounted(() => loadOccurrences())

watch(selectedDate, (newDate) => {
  loadOccurrences(newDate)
})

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

// Ações Modal Ocorrência
function resetOccurrenceForm() {
  occurrenceError.value = ''
  if (occurrenceToEdit.value) {
    occurrenceForm.categoria = occurrenceToEdit.value.categoria || ''
    occurrenceForm.local = occurrenceToEdit.value.local || ''
    occurrenceForm.data = occurrenceToEdit.value.data || ''
    occurrenceForm.hora = occurrenceToEdit.value.hora || ''
    occurrenceForm.descricao = occurrenceToEdit.value.descricao || ''
    occurrenceForm.placa = occurrenceToEdit.value.placa || ''
  } else {
    const now = new Date()
    occurrenceForm.categoria = ''
    occurrenceForm.local = ''
    occurrenceForm.data = selectedDate.value || now.toISOString().split('T')[0] || ''
    occurrenceForm.hora = now.toTimeString().slice(0, 5)
    occurrenceForm.descricao = ''
    occurrenceForm.placa = ''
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
  isSavingOccurrence.value = true

  const payload: OcorrenciaPayload = {
    categoria: occurrenceForm.categoria,
    local: occurrenceForm.local.trim(),
    data: occurrenceForm.data,
    hora: occurrenceForm.hora,
    descricao: occurrenceForm.descricao.trim(),
    placa: occurrenceForm.placa?.trim() || null,
  }

  try {
    if (occurrenceToEdit.value) {
      await api.updateOccurrence(occurrenceToEdit.value.id, payload)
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
  attachments.value = occurrence.anexos ?? []
  isAttachmentsModalOpen.value = true
}

async function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || !occurrenceForAttachments.value) return

  attachmentsError.value = ''
  isUploadingAttachment.value = true

  try {
    const uploaded = await api.uploadAttachment(occurrenceForAttachments.value.id, file)
    attachments.value = [...attachments.value, uploaded]
    toast.confirm('Anexo enviado', 'Arquivo vinculado à ocorrência.')
    await loadOccurrences()
  } catch (err) {
    attachmentsError.value = extractApiError(err, 'Não foi possível enviar o anexo.')
  } finally {
    isUploadingAttachment.value = false
    input.value = ''
  }
}

// async function handleDeleteAttachment(attachmentId: number) {
//   if (!occurrenceForAttachments.value) return
//   try {
//     await api.deleteAttachment(occurrenceForAttachments.value.id, attachmentId)
//     attachments.value = attachments.value.filter(item => item.id !== attachmentId)
//     toast.neutral('Anexo removido')
//     await loadOccurrences()
//   } catch (err) {
//     attachmentsError.value = extractApiError(err, 'Não foi possível remover o anexo.')
//   }
// }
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
        v-for="occurrence in occurrences"
        :key="occurrence.id"
        padding="md"
        hoverable
        class="flex h-full flex-col justify-between"
      >
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-2">
            <CoreBadge variant="warning" size="sm" appearance="soft">
              {{ occurrence.categoria }}
            </CoreBadge>
            <span class="typo-caption font-mono">
              {{ formatDateBR(occurrence.data) }} • {{ occurrence.hora }}
            </span>
          </div>

          <div class="space-y-1">
            <p class="typo-label">{{ occurrence.local }}</p>
            <p v-if="occurrence.placa" class="typo-caption font-mono">
              Placa: {{ formatPlate(occurrence.placa) }}
            </p>
          </div>

          <p class="typo-body text-content-muted">
            {{ occurrence.descricao }}
          </p>
        </div>

        <div class="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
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
      <div class="py-10 text-center space-y-2">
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
          v-model="occurrenceForm.categoria"
          label="Categoria"
          placeholder="Selecione uma categoria..."
          :options="categoriaOptions"
          required
          :disabled="isSavingOccurrence"
        />

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CoreInput
            v-model="occurrenceForm.local"
            label="Local da Ocorrência"
            placeholder="Ex: Portaria 1, Bloco B"
            required
            :disabled="isSavingOccurrence"
          />

          <CoreInput
            v-model="occurrenceForm.placa"
            label="Placa do Veículo (opcional)"
            placeholder="Ex: ABC-1234"
            :disabled="isSavingOccurrence"
          />
        </div>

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
      </form>

      <template #footer>
        <CoreButton variant="neutral" :disabled="isSavingOccurrence" @click="resetOccurrenceForm">
          Limpar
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

        <div>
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
         <div class="flex items-center justify-between gap-3">
           <a
             :href="item.arquivo"
             target="_blank"
             rel="noopener noreferrer"
             class="typo-link truncate"
           >
             {{ item.nome || item.arquivo }}
           </a>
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