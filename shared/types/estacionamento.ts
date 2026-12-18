// shared/types/estacionamento.ts
export type VinculoTipo = 1 | 2 | 3 | '1' | '2' | '3' | 'Servidor' | 'Aluno' | 'Externo' | string | number
export type VeiculoTipo = 0 | 1 | 2 | '0' | '1' | '2' | 'Automóvel' | 'Moto' | string | number

export interface Veiculo {
  id: number
  placa: string
  cor: string
  tipo?: VeiculoTipo | null
  proprietario_id?: number
}

export interface Proprietario {
  id: number
  nome: string
  email: string
  telefone: string
  matricula?: string | null
  vinculo?: VinculoTipo | null
  veiculos: Veiculo[]
}

export interface VeiculoComProprietario extends Veiculo {
  proprietario: Omit<Proprietario, 'veiculos'>
}

export interface ProprietarioPayload {
  nome: string
  email: string
  telefone: string
  matricula?: string | null
  vinculo: VinculoTipo
}

export interface VeiculoPayload {
  placa: string
  cor: string
  tipo: VeiculoTipo
  proprietario_id: number
}

export interface AnexoOcorrencia {
  id: number
  arquivo: string
  nome?: string
  criado_em?: string
}

export interface Ocorrencia {
  id: number
  categoria: string
  local: string
  data: string
  hora: string
  descricao: string
  placa?: string | null
  anexos?: AnexoOcorrencia[]
}

export interface OcorrenciaPayload {
  categoria: string
  local: string
  data: string
  hora: string
  descricao: string
  placa?: string | null
}