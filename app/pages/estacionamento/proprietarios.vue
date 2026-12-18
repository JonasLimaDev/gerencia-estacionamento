<!-- app/pages/estacionamento/proprietarios.vue -->
<script setup lang="ts">
import type {
  Proprietario,
  ProprietarioPayload,
  Veiculo,
  VeiculoPayload,
} from '../../../shared/types/estacionamento'
import { useEstacionamentoApi } from '../../composables/useEstacionamentoApi'
import {
  TIPO_VEICULO_OPTIONS,
  VINCULO_OPTIONS,
  formatPlate,
  getTipoVeiculoLabel,
  getVinculoLabel,
  getVinculoVariant,
  isMotoType,
} from '../../utils/formatters'

definePageMeta({
  layout: 'default',
  middleware: ['core-auth'],
})

const api = useEstacionamentoApi()
const toast = useToast()

// Listagem e filtro
const owners = ref<Proprietario[]>([])
const isLoading = ref(true)
const search = ref('')
const deletingVehicleId = ref<number | null>(null)

// Modal Proprietário (Adicionar / Editar)
const isOwnerModalOpen = ref(false)
const ownerToEdit = ref<Proprietario | null>(null)
const isSavingOwner = ref(false)
const ownerError = ref('')
const ownerForm = reactive<ProprietarioPayload>({
  nome: '',
  email: '',
  telefone: '',
  matricula: '',
  vinculo: 2,
})

// Modal Veículo (Adicionar / Editar)
const isVehicleModalOpen = ref(false)
const selectedOwner = ref<Proprietario | null>(null)
const vehicleToEdit = ref<Veiculo | null>(null)
const isSavingVehicle = ref(false)
const vehicleError = ref('')
const vehicleForm = reactive<{
  placa: string
  cor: string
  tipo: string | number
}>({
  placa: '',
  cor: '',
  tipo: '',
})

async function loadOwners() {
  isLoading.value = true
  try {
    owners.value = await api.listOwners()
  } catch (err) {
    toast.alert('Erro ao carregar', extractApiError(err, 'Falha ao buscar proprietários.'))
  } finally {
    isLoading.value = false
  }
}

onMounted(loadOwners)

const filteredOwners = computed(() => {
  const termo = search.value.toLowerCase().trim()
  let result = owners.value

  if (termo) {
    result = owners.value.filter((owner) => {
      const matchNome = (owner.nome || '').toLowerCase().includes(termo)
      const matchEmail = (owner.email || '').toLowerCase().includes(termo)
      const matchMatricula = (owner.matricula || '').toLowerCase().includes(termo)
      const matchVinculo = getVinculoLabel(owner.vinculo).toLowerCase().includes(termo)
      const matchPlaca = owner.veiculos?.some(v =>
        formatPlate(v.placa).toLowerCase().includes(termo),
      )
      return matchNome || matchEmail || matchMatricula || matchVinculo || matchPlaca
    })
  }

  return [...result].sort((a, b) =>
    (a.nome || '').localeCompare(b.nome || '', 'pt-BR'),
  )
})

function getAvatarBgClass(vinculo?: string | number | null) {
  const variant = getVinculoVariant(vinculo)
  if (variant === 'neutral') return 'bg-neutral text-neutral-fg'
  if (variant === 'confirm') return 'bg-confirm text-confirm-fg'
  return 'bg-warning text-warning-fg'
}

function isHighlightedPlate(placa: string) {
  const term = search.value.trim().toLowerCase()
  if (!term) return false
  return formatPlate(placa).toLowerCase().includes(term)
}

function resolveOptionValue<T extends { value: string | number }>(
  options: T[],
  raw: string | number | null | undefined,
  fallback: string | number,
): string | number {
  if (raw === null || raw === undefined || raw === '') return fallback
  const found = options.find(opt => String(opt.value) === String(raw))
  return found ? found.value : raw
}

// Ações Modal Proprietário
function openAddOwner() {
  ownerToEdit.value = null
  ownerError.value = ''
  ownerForm.nome = ''
  ownerForm.email = ''
  ownerForm.telefone = ''
  ownerForm.matricula = ''
  ownerForm.vinculo = 2
  isOwnerModalOpen.value = true
}

function openEditOwner(owner: Proprietario) {
  ownerToEdit.value = owner
  ownerError.value = ''
  ownerForm.nome = owner.nome || ''
  ownerForm.email = owner.email || ''
  ownerForm.telefone = owner.telefone || ''
  ownerForm.matricula = owner.matricula || ''
  ownerForm.vinculo = resolveOptionValue(VINCULO_OPTIONS, owner.vinculo, 3)
  isOwnerModalOpen.value = true
}

async function handleSaveOwner() {
  ownerError.value = ''
  isSavingOwner.value = true

  const payload: ProprietarioPayload = {
    nome: ownerForm.nome.trim(),
    email: ownerForm.email.trim(),
    telefone: ownerForm.telefone.trim(),
    matricula: ownerForm.matricula?.trim() || null,
    vinculo: ownerForm.vinculo,
  }

  try {
    if (ownerToEdit.value) {
      await api.updateOwner(ownerToEdit.value.id, payload)
      toast.confirm('Proprietário atualizado', `${payload.nome} foi atualizado com sucesso.`)
    } else {
      await api.createOwner(payload)
      toast.confirm('Proprietário cadastrado', `${payload.nome} foi adicionado.`)
    }
    isOwnerModalOpen.value = false
    await loadOwners()
  } catch (err) {
    ownerError.value = extractApiError(err, 'Não foi possível salvar os dados do proprietário.')
  } finally {
    isSavingOwner.value = false
  }
}

// Ações Modal Veículo
function openAddVehicle(owner: Proprietario) {
  selectedOwner.value = owner
  vehicleToEdit.value = null
  vehicleError.value = ''
  vehicleForm.placa = ''
  vehicleForm.cor = ''
  vehicleForm.tipo = ''
  isVehicleModalOpen.value = true
}

function openEditVehicle(owner: Proprietario, vehicle: Veiculo) {
  selectedOwner.value = owner
  vehicleToEdit.value = vehicle
  vehicleError.value = ''
  vehicleForm.placa = formatPlate(vehicle.placa)
  vehicleForm.cor = vehicle.cor || ''
  vehicleForm.tipo = resolveOptionValue(TIPO_VEICULO_OPTIONS, vehicle.tipo, '')
  isVehicleModalOpen.value = true
}

async function handleSaveVehicle() {
  if (!selectedOwner.value) return
  vehicleError.value = ''
  isSavingVehicle.value = true

  const payload: VeiculoPayload = {
    placa: vehicleForm.placa.trim(),
    cor: vehicleForm.cor.trim().toUpperCase(),
    tipo: vehicleForm.tipo,
    proprietario_id: selectedOwner.value.id,
  }

  try {
    if (vehicleToEdit.value) {
      await api.updateVehicle(vehicleToEdit.value.id, payload)
      toast.confirm('Veículo atualizado', `Placa ${formatPlate(payload.placa)} atualizada.`)
    } else {
      await api.createVehicle(payload)
      toast.confirm('Veículo cadastrado', `Placa ${formatPlate(payload.placa)} vinculada.`)
    }
    isVehicleModalOpen.value = false
    await loadOwners()
  } catch (err) {
    vehicleError.value = extractApiError(err, 'Não foi possível salvar o veículo.')
  } finally {
    isSavingVehicle.value = false
  }
}

async function handleDeleteVehicle(owner: Proprietario, vehicle: Veiculo) {
  deletingVehicleId.value = vehicle.id
  try {
    await api.deleteVehicle(vehicle.id)
    toast.neutral('Veículo removido', `Placa ${formatPlate(vehicle.placa)} removida de ${owner.nome}.`)
    await loadOwners()
  } catch (err) {
    toast.alert('Erro ao remover', extractApiError(err, 'Não foi possível excluir o veículo.'))
  } finally {
    deletingVehicleId.value = null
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
      <NuxtLink to="/estacionamento/proprietarios" class="btn btn-sm btn-confirm">
        Proprietários & Veículos
      </NuxtLink>
      <NuxtLink to="/estacionamento/ocorrencias" class="btn btn-sm btn-neutral">
        Ocorrências
      </NuxtLink>
    </nav>

    <!-- Barra superior: título, botão adicionar e busca -->
    <CoreCard padding="sm">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h1 class="typo-section-title">Responsáveis Cadastrados</h1>

          <CoreButton variant="confirm" size="sm" @click="openAddOwner">
            + Adicionar Proprietário
          </CoreButton>
        </div>

        <div class="w-full lg:max-w-sm">
          <CoreInput
            v-model="search"
            placeholder="Buscar por nome, matrícula ou placa..."
            size="md"
          />
        </div>
      </div>
    </CoreCard>

    <!-- Carregando -->
    <div v-if="isLoading" class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      <CoreCard v-for="n in 6" :key="n" padding="md">
        <div class="space-y-3 animate-pulse">
          <div class="h-5 w-2/3 rounded bg-line" />
          <div class="h-4 w-1/2 rounded bg-surface-muted" />
          <div class="h-16 w-full rounded bg-surface-muted" />
        </div>
      </CoreCard>
    </div>

    <!-- Grid de Proprietários -->
    <div
      v-else-if="filteredOwners.length > 0"
      class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
    >
      <CoreCard
        v-for="owner in filteredOwners"
        :key="owner.id"
        padding="md"
        hoverable
        class="h-full"
      >
        <div class="space-y-4">
          <!-- Cabeçalho com inicial, nome, vínculo e matrícula -->
          <div class="flex items-start gap-3">
            <div
              :class="[
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold',
                getAvatarBgClass(owner.vinculo),
              ]"
              aria-hidden="true"
            >
              {{ (owner.nome?.trim().charAt(0) || '?').toUpperCase() }}
            </div>

            <div class="min-w-0 flex-1">
              <h2 class="typo-card-title truncate" :title="owner.nome">
                {{ owner.nome }}
              </h2>
              <div class="mt-1 flex flex-wrap items-center gap-2">
                <CoreBadge
                  :variant="getVinculoVariant(owner.vinculo)"
                  size="sm"
                  appearance="solid"
                >
                  {{ getVinculoLabel(owner.vinculo) }}
                </CoreBadge>
                <span class="typo-caption">
                  Matrícula: {{ owner.matricula || 'N/A' }}
                </span>
              </div>
            </div>
          </div>

          <!-- Contato -->
          <div class="space-y-1.5 border-t border-line pt-3">
            <p class="typo-body-sm flex items-center gap-2 truncate text-content-muted">
              <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              <span class="truncate">{{ owner.email || 'Sem e-mail' }}</span>
            </p>
            <p class="typo-body-sm flex items-center gap-2 text-content-muted">
              <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              <span>{{ owner.telefone || 'Sem telefone' }}</span>
            </p>
          </div>

          <!-- Veículos Cadastrados -->
          <div class="space-y-2 border-t border-line pt-3">
            <p class="typo-overline">Veículos cadastrados</p>

            <p v-if="!owner.veiculos?.length" class="typo-caption italic">
              Nenhum veículo registrado.
            </p>

            <div v-else class="flex flex-col items-start gap-2">
              <div
                v-for="veiculo in owner.veiculos"
                :key="veiculo.id"
                :class="[
                  'inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border px-2.5 py-1.5 text-xs transition-colors',
                  isHighlightedPlate(veiculo.placa)
                    ? 'border-confirm bg-confirm/10'
                    : 'border-line bg-surface-muted/70',
                ]"
              >
                <!-- Ícone do tipo de veículo (moto ou carro) -->
                <svg
                  v-if="isMotoType(veiculo.tipo)"
                  class="h-3.5 w-3.5 shrink-0 text-content-muted"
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
                  class="h-3.5 w-3.5 shrink-0 text-content-muted"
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

                <span class="font-mono font-bold tracking-tight whitespace-nowrap text-content">
                  {{ formatPlate(veiculo.placa) }}
                </span>

                <span class="h-3.5 w-px shrink-0 bg-line" aria-hidden="true" />

                <span class="font-medium uppercase text-content-muted">
                  {{ veiculo.cor || 'N/A' }}
                </span>

                <template v-if="getTipoVeiculoLabel(veiculo.tipo)">
                  <span class="h-3.5 w-px shrink-0 bg-line" aria-hidden="true" />
                  <span class="font-medium text-content">
                    {{ getTipoVeiculoLabel(veiculo.tipo) }}
                  </span>
                </template>

                <span class="h-3.5 w-px shrink-0 bg-line" aria-hidden="true" />

                <!-- Ações compactas (excluir e editar, como no original) -->
                <div class="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    title="Remover veículo"
                    aria-label="Remover veículo"
                    :disabled="deletingVehicleId === veiculo.id"
                    class="inline-flex h-6 w-6 items-center justify-center rounded text-alert transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-alert disabled:opacity-50"
                    @click="handleDeleteVehicle(owner, veiculo)"
                  >
                    <svg
                      v-if="deletingVehicleId === veiculo.id"
                      class="h-3.5 w-3.5 animate-spin"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      aria-hidden="true"
                    >
                      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                    </svg>
                    <svg
                      v-else
                      class="h-3.5 w-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    </svg>
                  </button>

                  <span class="h-3.5 w-px shrink-0 bg-line" aria-hidden="true" />

                  <button
                    type="button"
                    title="Editar veículo"
                    aria-label="Editar veículo"
                    class="inline-flex h-6 w-6 items-center justify-center rounded text-warning-hover transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warning"
                    @click="openEditVehicle(owner, veiculo)"
                  >
                    <svg
                      class="h-3.5 w-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Ações do card alinhadas na base -->
        <div class="mt-auto flex flex-col gap-2 border-t border-line pt-4">
          <CoreButton variant="confirm" size="sm" block @click="openAddVehicle(owner)">
            + Adicionar Veículo
          </CoreButton>

          <CoreButton variant="warning" size="sm" block @click="openEditOwner(owner)">
            Editar Proprietário
          </CoreButton>
        </div>
      </CoreCard>
    </div>

    <!-- Estado vazio -->
    <CoreCard v-else padding="lg">
      <div class="space-y-2 py-8 text-center">
        <p class="typo-section-title text-content-muted">Nenhum proprietário encontrado.</p>
        <p class="typo-caption">Ajuste o filtro de busca ou cadastre um novo responsável.</p>
      </div>
    </CoreCard>

    <!-- Modal: Adicionar / Editar Proprietário -->
    <CoreModal
      v-model="isOwnerModalOpen"
      :title="ownerToEdit ? 'Editar Proprietário' : 'Adicionar Proprietário'"
      subtitle="Preencha os dados de identificação e vínculo institucional."
      size="lg"
    >
      <form id="form-owner" class="space-y-4" @submit.prevent="handleSaveOwner">
        <CoreAlert
          v-if="ownerError"
          variant="alert"
          :message="ownerError"
          dismissible
          @dismiss="ownerError = ''"
        />

        <CoreInput
          v-model="ownerForm.nome"
          label="Nome completo"
          placeholder="Ex: Adalto Luiz Souza"
          required
          :disabled="isSavingOwner"
        />

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CoreInput
            v-model="ownerForm.email"
            label="E-mail"
            type="email"
            placeholder="email@exemplo.com"
            required
            :disabled="isSavingOwner"
          />

          <CoreInput
            v-model="ownerForm.telefone"
            label="Telefone"
            type="tel"
            placeholder="(93) 99999-9999"
            required
            :disabled="isSavingOwner"
          />
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CoreSelect
            v-model="ownerForm.vinculo"
            label="Vínculo"
            :options="VINCULO_OPTIONS"
            required
            :disabled="isSavingOwner"
          />

          <CoreInput
            v-model="ownerForm.matricula"
            label="Matrícula"
            placeholder="Opcional para externos"
            :disabled="isSavingOwner"
          />
        </div>
      </form>

      <template #footer>
        <CoreButton variant="neutral" :disabled="isSavingOwner" @click="isOwnerModalOpen = false">
          Cancelar
        </CoreButton>
        <CoreButton
          type="submit"
          form="form-owner"
          variant="confirm"
          :loading="isSavingOwner"
        >
          {{ ownerToEdit ? 'Salvar Alterações' : 'Salvar Proprietário' }}
        </CoreButton>
      </template>
    </CoreModal>

    <!-- Modal: Adicionar / Editar Veículo -->
    <CoreModal
      v-model="isVehicleModalOpen"
      :title="vehicleToEdit ? 'Editar Veículo' : 'Adicionar Veículo'"
      size="md"
    >
      <div class="space-y-4">
        <div
          v-if="selectedOwner"
          class="space-y-1 rounded-xl border border-line bg-surface-muted/70 p-3.5 text-sm"
        >
          <p class="typo-body">
            <span class="font-semibold">Proprietário:</span> {{ selectedOwner.nome }}
          </p>
          <p class="typo-body-sm text-content-muted">
            <span class="font-semibold text-content">E-mail:</span> {{ selectedOwner.email }}
          </p>
        </div>

        <p class="typo-overline">Dados do Veículo</p>

        <CoreAlert
          v-if="vehicleError"
          variant="alert"
          :message="vehicleError"
          dismissible
          @dismiss="vehicleError = ''"
        />

        <form id="form-vehicle" class="space-y-4" @submit.prevent="handleSaveVehicle">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CoreInput
              v-model="vehicleForm.placa"
              label="Placa"
              placeholder="Ex: ABC-1234 ou TVV-9H29"
              required
              :disabled="isSavingVehicle"
            />

            <CoreInput
              v-model="vehicleForm.cor"
              label="Cor"
              placeholder="Ex: PRATA"
              required
              :disabled="isSavingVehicle"
            />
          </div>

          <CoreSelect
            v-model="vehicleForm.tipo"
            label="Tipo de Veículo"
            placeholder="Selecione..."
            :options="TIPO_VEICULO_OPTIONS"
            required
            :disabled="isSavingVehicle"
          />
        </form>
      </div>

      <template #footer>
        <CoreButton variant="neutral" :disabled="isSavingVehicle" @click="isVehicleModalOpen = false">
          Fechar
        </CoreButton>
        <CoreButton
          type="submit"
          form="form-vehicle"
          variant="confirm"
          :loading="isSavingVehicle"
        >
          {{ vehicleToEdit ? 'Salvar Alterações' : 'Salvar Veículo' }}
        </CoreButton>
      </template>
    </CoreModal>
  </div>
</template>