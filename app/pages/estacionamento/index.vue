<!-- app/pages/estacionamento/index.vue -->
<script setup lang="ts">
import type { VeiculoComProprietario } from '../../../shared/types/estacionamento'
import { useEstacionamentoApi } from '../../composables/useEstacionamentoApi'
// import { formatPlate } from '../../utils/formatters'
import {
  formatPlate,
  getTipoVeiculoLabel,
  getVinculoLabel,
  getVinculoVariant,
} from '../../utils/formatters'
definePageMeta({
  layout: 'default',
  middleware: ['core-auth'],
})

const api = useEstacionamentoApi()

const searchPlate = ref('')
const vehicleData = ref<VeiculoComProprietario | null>(null)
const errorMessage = ref('')
const isLoading = ref(false)

async function searchVehicle() {
  if (!searchPlate.value.trim()) return

  vehicleData.value = null
  errorMessage.value = ''
  isLoading.value = true

  try {
    vehicleData.value = await api.getVehicleByPlate(searchPlate.value)
  } catch (err) {
    errorMessage.value = extractApiError(err, 'Veículo não encontrado para a placa informada.')
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <div class="w-full space-y-5">
    <!-- Navegação do módulo -->
    <nav aria-label="Navegação do Estacionamento" class="flex gap-2 overflow-x-auto pb-1">
      <NuxtLink to="/estacionamento" class="btn btn-sm btn-confirm">
        Consulta de Veículos
      </NuxtLink>
      <NuxtLink to="/estacionamento/proprietarios" class="btn btn-sm btn-neutral">
        Proprietários & Veículos
      </NuxtLink>
      <NuxtLink to="/estacionamento/ocorrencias" class="btn btn-sm btn-neutral">
        Ocorrências
      </NuxtLink>
    </nav>

    <CoreCard
      size="lg"
      centered
      title="Consulta de Veículos"
      subtitle="Insira a placa para buscar informações do veículo e do proprietário."
    >
      <form class="flex flex-col gap-3 sm:flex-row" @submit.prevent="searchVehicle">
        <div class="flex-1">
          <CoreInput
            v-model="searchPlate"
            placeholder="Ex: ABC-1234 ou TVV-9H29"
            size="lg"
            required
            :disabled="isLoading"
          />
        </div>

        <CoreButton
          type="submit"
          variant="confirm"
          size="lg"
          mobile-block
          :loading="isLoading"
        >
          {{ isLoading ? 'Buscando...' : 'Consultar' }}
        </CoreButton>
      </form>

      <div v-if="errorMessage" class="mt-5">
        <CoreAlert
          variant="alert"
          title="Falha na Busca"
          :message="errorMessage"
          dismissible
          @dismiss="errorMessage = ''"
        />
      </div>

      <!-- Resultado -->
       
      <div v-if="vehicleData" class="mt-6 space-y-6">
        <div class="rounded-xl border border-line bg-surface-muted/60 p-4 sm:p-5">
          <h3 class="typo-section-title mb-3 text-center">Detalhes do Veículo</h3>
          <dl class="divide-y divide-line">
            <div class="flex items-center justify-between py-2.5">
              <dt class="typo-label">Placa</dt>
              <dd>
                <CoreBadge variant="neutral" appearance="solid">
                  {{ formatPlate(vehicleData.placa) }}
                </CoreBadge>
              </dd>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <dt class="typo-label">Cor</dt>
              <dd class="typo-body uppercase">{{ vehicleData.cor }}</dd>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <dt class="typo-label">Tipo</dt>
              <dd>
                <CoreBadge variant="confirm" appearance="soft">
                  {{ getTipoVeiculoLabel(vehicleData.tipo) || 'Não informado' }}
                </CoreBadge>
              </dd>
            </div>
          </dl>
        </div>

        <div class="rounded-xl border border-line bg-surface-muted/60 p-4 sm:p-5">
          <h3 class="typo-section-title mb-3 text-center">Detalhes do Proprietário</h3>
          <dl class="divide-y divide-line">
            <div class="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <dt class="typo-label">Nome</dt>
              <dd class="typo-body font-medium">{{ vehicleData.proprietario.nome }}</dd>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <dt class="typo-label">Telefone</dt>
              <dd class="typo-body">{{ vehicleData.proprietario.telefone || 'N/A' }}</dd>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <dt class="typo-label">Matrícula</dt>
              <dd class="typo-body">{{ vehicleData.proprietario.matricula || 'N/A' }}</dd>
            </div>
          <div class="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <dt class="typo-label">Vínculo</dt>
              <dd>
                <CoreBadge :variant="getVinculoVariant(vehicleData.proprietario.vinculo)" size="sm" appearance="solid">
                  {{ getVinculoLabel(vehicleData.proprietario.vinculo) }}
                </CoreBadge>
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <!-- Estado inicial -->
      <div
        v-else-if="!isLoading && !errorMessage"
        class="mt-6 rounded-xl border border-dashed border-line py-10 text-center"
      >
        <p class="typo-muted">Aguardando a placa para iniciar a consulta...</p>
      </div>
    </CoreCard>
  </div>
</template>