import { apiClient } from "@eops/api-client";
import type {
  CancelContingencyCallInput,
  CloseContingencyCallInput,
  ContingencyCallDetail,
  ContingencyCallQuery,
  ContingencyDashboard,
  ContingencyReferences,
  CreateContingencyCallInput,
  CreateCriticalSupplyInput,
  CriticalSupplyMovementRecord,
  CriticalSupplyRecord,
  CriticalSupplyStockRecord,
  DispatchContingencyCallInput,
  PagedContingencyCalls,
  RecordCriticalSupplyMovementInput,
  ReserveQuery,
  ReserveUrnaRecord,
  RestoreContingencyCallInput,
  SwapUrnaInput,
  TriageContingencyCallInput,
  UpdateContingencyCallInput,
  UpdateCriticalSupplyInput,
  UpsertCriticalSupplyStockInput,
} from "../../types";

export const contingencySuppliesService = {
  dashboard: (query: Record<string, unknown> = {}) =>
    apiClient.get<ContingencyDashboard>("/contingency-supplies/dashboard", {
      query,
    }),
  references: (query: Record<string, unknown> = {}) =>
    apiClient.get<ContingencyReferences>("/contingency-supplies/references", {
      query,
    }),
  reserves: (query: ReserveQuery = {}) =>
    apiClient.get<ReserveUrnaRecord[]>("/contingency-supplies/reserves", {
      query,
    }),
  listCalls: (query: ContingencyCallQuery = {}) =>
    apiClient.get<PagedContingencyCalls>("/contingency-supplies/calls", {
      query,
    }),
  detail: (id: string) =>
    apiClient.get<ContingencyCallDetail>(`/contingency-supplies/calls/${id}`),
  createCall: (input: CreateContingencyCallInput) =>
    apiClient.post<ContingencyCallDetail>("/contingency-supplies/calls", input),
  updateCall: (id: string, input: UpdateContingencyCallInput) =>
    apiClient.patch<ContingencyCallDetail>(
      `/contingency-supplies/calls/${id}`,
      input,
    ),
  triage: (id: string, input: TriageContingencyCallInput) =>
    apiClient.post<ContingencyCallDetail>(
      `/contingency-supplies/calls/${id}/triage`,
      input,
    ),
  dispatch: (id: string, input: DispatchContingencyCallInput) =>
    apiClient.post<ContingencyCallDetail>(
      `/contingency-supplies/calls/${id}/dispatch`,
      input,
    ),
  swap: (id: string, input: SwapUrnaInput) =>
    apiClient.post<ContingencyCallDetail>(
      `/contingency-supplies/calls/${id}/swap`,
      input,
    ),
  restore: (id: string, input: RestoreContingencyCallInput) =>
    apiClient.post<ContingencyCallDetail>(
      `/contingency-supplies/calls/${id}/restore`,
      input,
    ),
  close: (id: string, input: CloseContingencyCallInput) =>
    apiClient.post<ContingencyCallDetail>(
      `/contingency-supplies/calls/${id}/close`,
      input,
    ),
  cancel: (id: string, input: CancelContingencyCallInput) =>
    apiClient.post<ContingencyCallDetail>(
      `/contingency-supplies/calls/${id}/cancel`,
      input,
    ),
  supplies: (query: Record<string, unknown> = {}) =>
    apiClient.get<CriticalSupplyRecord[]>("/contingency-supplies/supplies", {
      query,
    }),
  createSupply: (input: CreateCriticalSupplyInput) =>
    apiClient.post<CriticalSupplyRecord>(
      "/contingency-supplies/supplies",
      input,
    ),
  updateSupply: (id: string, input: UpdateCriticalSupplyInput) =>
    apiClient.patch<CriticalSupplyRecord>(
      `/contingency-supplies/supplies/${id}`,
      input,
    ),
  upsertStock: (id: string, input: UpsertCriticalSupplyStockInput) =>
    apiClient.post<CriticalSupplyStockRecord>(
      `/contingency-supplies/supplies/${id}/stock`,
      input,
    ),
  recordMovement: (id: string, input: RecordCriticalSupplyMovementInput) =>
    apiClient.post<CriticalSupplyMovementRecord>(
      `/contingency-supplies/supplies/${id}/movements`,
      input,
    ),
};
