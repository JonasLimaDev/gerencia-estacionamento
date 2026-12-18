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

// CategoriaModelSchema
export interface CategoriaOcorrencia {
  id: number | null
  nome: string
  ativa: boolean
}

// ModelAnexosSchema
export interface AnexoOcorrencia {
  id: number | null
  ocorrencia: number
  arquivo: string
  legenda?: string | null
  enviado_em: string
}

// ModelVeiculoSchema (retornado em ocorrências)
export interface OcorrenciaVeiculo {
  id?: number | null
  tipo: string
  placa: string
  cor?: string | null
  nome_proprietario?: string | null
  proprietario_registrado?: number | null
}

// ModelOcorrenciaSchema
export interface Ocorrencia {
  id?: number | null
  autor_sso_id?: number
  autor_nome?: string | null
  autor_email?: string | null
  categoria: string
  veiculo: OcorrenciaVeiculo | null
  anexos: AnexoOcorrencia[] | null
  descricao: string
  local: string
  data: string
  hora?: string | null
  created_at: string
  updated_at: string
}

// SaveOcorrenciaSchema
export interface OcorrenciaPayload {
  categoria_id: number
  descricao: string
  local: string
  data: string
  hora: string
  placa: string | null
  cor: string | null
  tipo: string | null
  nome_proprietario: string | null
}