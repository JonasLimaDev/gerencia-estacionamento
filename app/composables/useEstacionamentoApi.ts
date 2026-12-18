// gerencia-estacionamento/app/composables/useEstacionamentoApi.ts
import type {
  AnexoOcorrencia,
  Ocorrencia,
  OcorrenciaPayload,
  Proprietario,
  ProprietarioPayload,
  Veiculo,
  VeiculoComProprietario,
  VeiculoPayload,
} from '../../shared/types/estacionamento'
import { normalizePlate } from '../utils/formatters'

export interface CategoriaOcorrenciaItem {
  id?: number | string
  nome?: string
  name?: string
  label?: string
}

export function useEstacionamentoApi() {
  const config = useRuntimeConfig()
  const authStore = useCoreAuthStore()
  const toast = useToast()

  const apiFetch = $fetch.create({
    baseURL: config.public.estacionamentoApiBase as string,
    onRequest({ options }) {
      if (authStore.token) {
        const headers = new Headers(options.headers)
        headers.set('Authorization', `Bearer ${authStore.token}`)
        options.headers = headers
      }
    },
    async onResponseError({ response }) {
      if (response.status === 401 && import.meta.client) {
        // Confirma no SSO se a sessão realmente expirou antes de redirecionar
        await authStore.fetchUser()
        if (!authStore.isAuthenticated) {
          authStore.clearSession()
          await navigateTo(config.public.loginPath)
        } else {
          toast.alert(
            'Acesso não autorizado (401)',
            'Sua sessão SSO está ativa, mas a API do Estacionamento recusou a requisição.',
          )
        }
      }
    },
  })

  // --- Responsáveis (Proprietários) ---
  async function listOwners(): Promise<Proprietario[]> {
    return await apiFetch<Proprietario[]>('/api/estacionamento/responsaveis')
  }

  async function getOwnerByEmail(email: string): Promise<Proprietario> {
    return await apiFetch<Proprietario>(
      `/api/estacionamento/responsaveis/${encodeURIComponent(email.trim())}`,
    )
  }

  async function createOwner(payload: ProprietarioPayload): Promise<Proprietario> {
    return await apiFetch<Proprietario>('/api/estacionamento/responsaveis', {
      method: 'POST',
      body: payload,
    })
  }

  async function updateOwner(responsavelId: number, payload: ProprietarioPayload): Promise<Proprietario> {
    return await apiFetch<Proprietario>(`/api/estacionamento/responsaveis/${responsavelId}/`, {
      method: 'PUT',
      body: payload,
    })
  }

  async function deleteOwner(responsavelId: number): Promise<void> {
    await apiFetch(`/api/estacionamento/responsaveis/${responsavelId}`, {
      method: 'DELETE',
    })
  }

  // --- Veículos ---
  async function getVehicleByPlate(placa: string): Promise<VeiculoComProprietario> {
    const normalized = normalizePlate(placa)
    return await apiFetch<VeiculoComProprietario>(
      `/api/estacionamento/veiculos/${encodeURIComponent(normalized)}`,
    )
  }

  async function createVehicle(payload: VeiculoPayload): Promise<Veiculo> {
    return await apiFetch<Veiculo>('/api/estacionamento/veiculos', {
      method: 'POST',
      body: {
        ...payload,
        placa: normalizePlate(payload.placa),
      },
    })
  }

  async function updateVehicle(veiculoId: number, payload: VeiculoPayload): Promise<Veiculo> {
    return await apiFetch<Veiculo>(`/api/estacionamento/veiculos/${veiculoId}/`, {
      method: 'PUT',
      body: {
        ...payload,
        placa: normalizePlate(payload.placa),
      },
    })
  }

  async function deleteVehicle(veiculoId: number): Promise<void> {
    await apiFetch(`/api/estacionamento/veiculos/${veiculoId}/`, {
      method: 'DELETE',
    })
  }

  async function createOwnerWithVehicle(payload: {
    responsavel: ProprietarioPayload
    veiculo: Omit<VeiculoPayload, 'proprietario_id'>
  }) {
    return await apiFetch('/api/estacionamento/salvarconjunto', {
      method: 'POST',
      body: {
        ...payload,
        veiculo: {
          ...payload.veiculo,
          placa: normalizePlate(payload.veiculo.placa),
        },
      },
    })
  }

  // --- Ocorrências ---
  async function listOccurrenceCategories(): Promise<Array<string | CategoriaOcorrenciaItem>> {
    return await apiFetch<Array<string | CategoriaOcorrenciaItem>>('/api/ocorrencias/categorias/')
  }

  async function listAllOccurrences(): Promise<Ocorrencia[]> {
    return await apiFetch<Ocorrencia[]>('/api/ocorrencias/')
  }

  async function listOccurrencesByDate(dataOcorrencia: string): Promise<Ocorrencia[]> {
    return await apiFetch<Ocorrencia[]>(
      `/api/ocorrencias/${encodeURIComponent(dataOcorrencia)}`,
    )
  }

  async function createOccurrence(payload: OcorrenciaPayload): Promise<Ocorrencia> {
    return await apiFetch<Ocorrencia>('/api/ocorrencias/', {
      method: 'POST',
      body: payload,
    })
  }

  async function updateOccurrence(idOcorrencia: number, payload: OcorrenciaPayload): Promise<Ocorrencia> {
    return await apiFetch<Ocorrencia>(`/api/ocorrencias/${idOcorrencia}/`, {
      method: 'PUT',
      body: payload,
    })
  }

  async function uploadAttachment(occurrenceId: number, file: File): Promise<AnexoOcorrencia> {
    const formData = new FormData()
    formData.append('ocorrencia_id', String(occurrenceId))
    formData.append('arquivo', file)
    return await apiFetch<AnexoOcorrencia>('/api/ocorrencias/anexo/upload/', {
      method: 'POST',
      body: formData,
    })
  }

  return {
    listOwners,
    getOwnerByEmail,
    createOwner,
    updateOwner,
    deleteOwner,
    getVehicleByPlate,
    createVehicle,
    updateVehicle,
    deleteVehicle,
    createOwnerWithVehicle,
    listOccurrenceCategories,
    listAllOccurrences,
    listOccurrencesByDate,
    createOccurrence,
    updateOccurrence,
    uploadAttachment,
  }
}