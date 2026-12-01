export interface Vehicle {
  id: string;
  garage: string;
  manufacturer: string;
  name: string;
  notes: string;
  isFavorite: boolean;
  updatedAt: string;
}

export interface GarageItem {
  id: string;
  name: string;
  order: number;
  capacity?: number | null;
  notes?: string;
  updatedAt: string;
}

export type SortField = 'garage' | 'manufacturer' | 'name' | 'notes';

export type SortDirection = 'asc' | 'desc';

export interface SortConfig {
  field: SortField;
  direction: SortDirection;
}

export interface VehicleFilterState {
  search: string;
  selectedGarages: string[];
  selectedManufacturers: string[];
  onlyFavorites: boolean;
  onlyWithNotes: boolean;
}

export type CsvTargetField =
  | 'ignore'
  | 'garage'
  | 'manufacturer'
  | 'name'
  | 'notes'
  | 'appendToNotes';

export const DEFAULT_FILTER_STATE: VehicleFilterState = {
  search: '',
  selectedGarages: [],
  selectedManufacturers: [],
  onlyFavorites: false,
  onlyWithNotes: false,
};

export const COMMON_GARAGES = [
  '事務所車庫 B1',
  '事務所車庫 B2',
  '夜總會 B2',
  '日蝕大廈頂樓',
  '改裝鋪車庫',
  '好麥塢俱樂部車庫',
  '地下設施',
  '機庫',
  '摩托幫會所',
  '賭場空中別墅',
];

export const COMMON_MANUFACTURERS = [
  'Albany',
  'Annis',
  'Benefactor',
  'Bravado',
  'Coil',
  'Declasse',
  'Dewbauchee',
  'Dinka',
  'Enus',
  'Gallivanter',
  'Grotti',
  'HVY',
  'Imponte',
  'Invetero',
  'Karin',
  'Lampadati',
  'Maibatsu',
  'Obey',
  'Ocelot',
  'Overflod',
  'Pegassi',
  'Pfister',
  'Progen',
  'Shitzu',
  'Truffade',
  'Ubermacht',
  'Vapid',
  'Vulcar',
  'Weeny',
];
