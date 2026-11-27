export type Role = "admin" | "auditor" | "technician";

export interface User {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
  is_active: boolean;
  loaded_at: string;
  loaded_by: string | null;
  unloaded_at: string | null;
  unloaded_by: string | null;
}

export type CellStatus = "free" | "occupied" | "transfer";

export interface Cell {
  code: string;
  column: string;
  row: number;
  is_transfer_point: boolean;
  status: CellStatus;
  pallet: Pallet | null;
}

export interface Summary {
  occupied: number;
  free: number;
  capacity: number;
}

export interface MapResponse {
  locations: Cell[];
  summary: Summary;
  server_time: string;
}

export interface Shuttle {
  identifier: string;
  status: "idle" | "moving" | "charging" | "fault";
  battery_percent: number;
  updated_at: string;
}

export interface HistoryPoint {
  date: string;
  occupied: number | null;
  free: number | null;
  source: "snapshot" | "live" | "missing";
}

export interface ActivityEvent {
  type: "load" | "unload";
  at: string;
  by: string | null;
  pallet: Pallet;
}

export interface Dashboard {
  summary: Summary & {
    occupancy_percent: number;
    total_units: number;
    loaded_today: number;
    unloaded_today: number;
  };
  history: HistoryPoint[];
  pallets: Pallet[];
  recent_activity: ActivityEvent[];
  shuttle: Shuttle | null;
  server_time: string;
}

export interface LoadInput {
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  destination: string;
}
