import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FolderInput,
  LayoutGrid,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table as TableIcon,
  Trash2,
  Upload,
  Warehouse,
  X,
} from 'lucide-react';
import { DEFAULT_VEHICLES } from './data/defaultVehicles';
import {
  COMMON_GARAGES,
  DEFAULT_FILTER_STATE,
  GarageItem,
  SortConfig,
  SortField,
  Vehicle,
  VehicleFilterState,
} from './types/vehicle';
import { downloadCsvFile, exportVehiclesToCsv } from './utils/csv';
import {
  batchDeleteVehicles,
  batchMoveVehiclesGarage,
  clearManufacturerFromVehicles,
  createGarageDoc,
  deleteGarageAndHandleVehicles,
  deleteVehicleDoc,
  ensureInitialFirestoreSeed,
  importVehiclesToFirestore,
  restoreVehiclesSnapshot,
  saveGaragesOrder,
  saveManufacturerOrder,
  saveVehicleDoc,
  subscribeGarages,
  subscribePreferences,
  subscribeVehicles,
  toggleVehicleFavoriteDoc,
  updateGarageAndVehicles,
} from './services/garageFirestore';
import { FilterSidebar } from './components/FilterSidebar';
import { VehicleTable } from './components/VehicleTable';
import { VehicleGrid } from './components/VehicleGrid';
import { VehicleFormModal } from './components/VehicleFormModal';
import { VehicleDetailDrawer } from './components/VehicleDetailDrawer';
import { CsvImportModal } from './components/CsvImportModal';
import { GarageDistributionView } from './components/GarageDistributionView';
import { GarageManagerModal, MergedGarageRow } from './components/GarageManagerModal';
import { VehicleStatsView } from './components/VehicleStatsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [garageDocs, setGarageDocs] = useState<GarageItem[]>([]);
  const [manufacturerOrder, setManufacturerOrder] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [filters, setFilters] = useState<VehicleFilterState>(DEFAULT_FILTER_STATE);
  const [sort, setSort] = useState<SortConfig>({ field: 'garage', direction: 'asc' });
  const [activeTab, setActiveTab] = useState<'vehicles' | 'garages' | 'stats'>('vehicles');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Selection & Modals
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailVehicleId, setDetailVehicleId] = useState<string | null>(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [garageManagerOpen, setGarageManagerOpen] = useState(false);

  // Topbar CSV grouped dropdown
  const [csvMenuOpen, setCsvMenuOpen] = useState(false);
  const csvMenuRef = useRef<HTMLDivElement>(null);

  // Batch Move / Delete Confirmation & Undo Toast
  const [batchMoveGarage, setBatchMoveGarage] = useState('');
  const [showBatchMove, setShowBatchMove] = useState(false);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    vehicles: Vehicle[];
    message: string;
  } | null>(null);

  // Connect to Firebase Firestore immediately on open (zero login gate)
  useEffect(() => {
    let unsubVehicles: (() => void) | undefined;
    let unsubGarages: (() => void) | undefined;
    let unsubPrefs: (() => void) | undefined;
    let mounted = true;

    async function init() {
      try {
        await ensureInitialFirestoreSeed();
      } catch (err) {
        if (mounted) {
          setSyncError(err instanceof Error ? err.message : 'Firebase 連線初始化失敗');
          setLoading(false);
        }
        return;
      }

      if (!mounted) return;

      unsubVehicles = subscribeVehicles(
        (list) => {
          setVehicles(list);
          setLoading(false);
          setSyncError(null);
        },
        (err) => {
          setSyncError(err instanceof Error ? err.message : '讀取車輛資料失敗');
          setLoading(false);
        }
      );

      unsubGarages = subscribeGarages(
        (list) => {
          setGarageDocs(list);
        },
        () => {
          // Handled by structured Firestore error logger
        }
      );

      unsubPrefs = subscribePreferences(
        (prefs) => {
          setManufacturerOrder(prefs.manufacturerOrder);
        },
        () => {
          // Handled by structured Firestore error logger
        }
      );
    }

    init();

    return () => {
      mounted = false;
      if (unsubVehicles) unsubVehicles();
      if (unsubGarages) unsubGarages();
      if (unsubPrefs) unsubPrefs();
    };
  }, []);

  // Close CSV dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (csvMenuRef.current && !csvMenuRef.current.contains(e.target as Node)) {
        setCsvMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!undoSnapshot) return;
    const timer = window.setTimeout(() => {
      setUndoSnapshot(null);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [undoSnapshot]);

  // Merge garageDocs (with custom sort order & capacity) + any garages found on vehicles
  const mergedGarages: MergedGarageRow[] = useMemo(() => {
    const countsByName = new Map<string, number>();
    vehicles.forEach((v) => {
      const key = v.garage || '未分類車庫';
      countsByName.set(key, (countsByName.get(key) ?? 0) + 1);
    });

    const result: MergedGarageRow[] = [];
    const seen = new Set<string>();

    garageDocs.forEach((docItem) => {
      seen.add(docItem.name);
      result.push({
        id: docItem.id,
        name: docItem.name,
        order: docItem.order,
        capacity: docItem.capacity ?? null,
        notes: docItem.notes ?? '',
        vehicleCount: countsByName.get(docItem.name) ?? 0,
      });
    });

    let extraOrder = result.length;
    countsByName.forEach((count, name) => {
      if (!seen.has(name)) {
        result.push({
          name,
          order: extraOrder++,
          capacity: null,
          notes: '',
          vehicleCount: count,
        });
      }
    });

    return result.sort((a, b) => a.order - b.order);
  }, [vehicles, garageDocs]);

  const garageCounts = useMemo(
    () =>
      mergedGarages.map((g) => ({
        id: g.id,
        name: g.name,
        count: g.vehicleCount,
      })),
    [mergedGarages]
  );

  // Derived manufacturer counts respecting custom sort order
  const manufacturerCounts = useMemo(() => {
    const counts = new Map<string, number>();
    vehicles.forEach((v) => {
      const key = v.manufacturer || '未填寫廠牌';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });

    const entries = Array.from(counts.entries()).map(([name, count]) => ({ name, count }));

    return entries.sort((a, b) => {
      const idxA = manufacturerOrder.indexOf(a.name);
      const idxB = manufacturerOrder.indexOf(b.name);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return b.count - a.count;
    });
  }, [vehicles, manufacturerOrder]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.search.trim()) count++;
    count += filters.selectedGarages.length;
    count += filters.selectedManufacturers.length;
    if (filters.onlyFavorites) count++;
    if (filters.onlyWithNotes) count++;
    return count;
  }, [filters]);

  // Filtering & Sorting pipeline
  const filteredVehicles = useMemo(() => {
    const query = filters.search.trim().toLowerCase();

    const matched = vehicles.filter((v) => {
      if (query) {
        const haystack = [v.garage, v.manufacturer, v.name, v.notes].join(' ').toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      if (
        filters.selectedGarages.length > 0 &&
        !filters.selectedGarages.includes(v.garage || '未分類車庫')
      ) {
        return false;
      }

      if (
        filters.selectedManufacturers.length > 0 &&
        !filters.selectedManufacturers.includes(v.manufacturer || '未填寫廠牌')
      ) {
        return false;
      }

      if (filters.onlyFavorites && !v.isFavorite) return false;
      if (filters.onlyWithNotes && !v.notes.trim()) return false;

      return true;
    });

    const garageOrderMap = new Map(mergedGarages.map((g, idx) => [g.name, idx]));

    const sorted = [...matched].sort((a, b) => {
      const dir = sort.direction === 'asc' ? 1 : -1;
      switch (sort.field) {
        case 'garage': {
          const orderA = garageOrderMap.get(a.garage || '未分類車庫') ?? 9999;
          const orderB = garageOrderMap.get(b.garage || '未分類車庫') ?? 9999;
          if (orderA !== orderB) return (orderA - orderB) * dir;
          return (a.garage || '').localeCompare(b.garage || '', 'zh-Hant') * dir;
        }
        case 'manufacturer':
          return (a.manufacturer || '').localeCompare(b.manufacturer || '', 'zh-Hant') * dir;
        case 'notes':
          return (a.notes || '').localeCompare(b.notes || '', 'zh-Hant') * dir;
        case 'name':
        default:
          return a.name.localeCompare(b.name, 'zh-Hant') * dir;
      }
    });

    return sorted;
  }, [vehicles, filters, sort, mergedGarages]);

  // KPI Metrics
  const kpiStats = useMemo(() => {
    const totalCount = vehicles.length;
    const matchedCount = filteredVehicles.length;
    const favoriteCount = filteredVehicles.filter((v) => v.isFavorite).length;
    const uniqueManufacturers = new Set(
      vehicles.map((v) => v.manufacturer).filter((m) => m.trim() !== '')
    ).size;
    return {
      totalCount,
      matchedCount,
      garageCount: mergedGarages.length,
      manufacturerCount: uniqueManufacturers,
      favoriteCount,
    };
  }, [vehicles, filteredVehicles, mergedGarages.length]);

  const detailVehicle = useMemo(
    () => vehicles.find((v) => v.id === detailVehicleId) ?? null,
    [vehicles, detailVehicleId]
  );

  // Handlers
  const handleSort = (field: SortField) => {
    setSort((prev) => ({
      field,
      direction: prev.field === field && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    const visibleIds = filteredVehicles.map((v) => v.id);
    const allVisibleSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleToggleFavorite = async (id: string) => {
    const target = vehicles.find((v) => v.id === id);
    if (!target) return;
    await toggleVehicleFavoriteDoc(id, !target.isFavorite);
  };

  const handleSaveVehicle = async (
    data: Omit<Vehicle, 'id' | 'updatedAt'>,
    existingId?: string
  ) => {
    await saveVehicleDoc(data, existingId, garageDocs);
  };

  const handleDuplicateVehicle = async (vehicle: Vehicle) => {
    const newId = await saveVehicleDoc(
      {
        garage: vehicle.garage,
        manufacturer: vehicle.manufacturer,
        name: `${vehicle.name} (副本)`,
        notes: vehicle.notes,
        isFavorite: vehicle.isFavorite,
      },
      undefined,
      garageDocs
    );
    setDetailVehicleId(newId);
  };

  const handleDeleteSingle = async (id: string) => {
    const target = vehicles.find((v) => v.id === id);
    if (!target) return;
    setUndoSnapshot({
      vehicles,
      message: `已刪除「${target.name}」`,
    });
    setSelectedIds((prev) => prev.filter((sid) => sid !== id));
    if (detailVehicleId === id) setDetailVehicleId(null);
    await deleteVehicleDoc(id);
  };

  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    setUndoSnapshot({
      vehicles,
      message: `已刪除選取的 ${count} 輛載具`,
    });
    const idsToDelete = [...selectedIds];
    setSelectedIds([]);
    setConfirmBatchDelete(false);
    await batchDeleteVehicles(idsToDelete);
  };

  const handleBatchMoveGarage = async () => {
    const targetGarage = batchMoveGarage.trim();
    if (!targetGarage || selectedIds.length === 0) return;
    const idsToMove = [...selectedIds];
    setShowBatchMove(false);
    setBatchMoveGarage('');
    setSelectedIds([]);
    await batchMoveVehiclesGarage(idsToMove, targetGarage, garageDocs);
  };

  const handleCsvImport = async (imported: Vehicle[], mode: 'append' | 'replace') => {
    if (mode === 'replace') {
      setUndoSnapshot({
        vehicles,
        message: `已匯入 ${imported.length} 輛載具並取代原有車庫`,
      });
      setSelectedIds([]);
      setFilters(DEFAULT_FILTER_STATE);
    }
    await importVehiclesToFirestore(
      imported,
      mode,
      vehicles.map((v) => v.id),
      garageDocs
    );
    setActiveTab('vehicles');
  };

  const handleExportCsv = (scope: 'filtered' | 'all') => {
    const target = scope === 'filtered' ? filteredVehicles : vehicles;
    const csv = exportVehiclesToCsv(target);
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadCsvFile(`los_santos_garage_${dateTag}.csv`, csv);
    setCsvMenuOpen(false);
  };

  const handleDownloadSampleCsv = () => {
    const csv = exportVehiclesToCsv(DEFAULT_VEHICLES.slice(0, 5));
    downloadCsvFile('gta_garage_sample.csv', csv);
    setCsvMenuOpen(false);
  };

  const handleRestoreDefaults = async () => {
    setUndoSnapshot({
      vehicles,
      message: '已還原預設 GTA 示範車庫清單',
    });
    await importVehiclesToFirestore(
      DEFAULT_VEHICLES,
      'replace',
      vehicles.map((v) => v.id),
      garageDocs
    );
    setFilters(DEFAULT_FILTER_STATE);
    setSelectedIds([]);
  };

  // Garage reorder / create / update / delete handlers
  const handleReorderGaragesByNames = async (orderedNames: string[]) => {
    const mapByName = new Map(mergedGarages.map((g) => [g.name, g]));
    const orderedPayload = orderedNames
      .map((name) => mapByName.get(name))
      .filter((g): g is MergedGarageRow => Boolean(g));
    await saveGaragesOrder(orderedPayload);
  };

  const handleReorderGaragesRows = async (orderedRows: MergedGarageRow[]) => {
    await saveGaragesOrder(orderedRows);
  };

  const handleDeleteGarage = async (
    garageName: string,
    garageId: string | undefined,
    strategy: 'unassign' | 'deleteVehicles'
  ) => {
    const affectedIds = vehicles
      .filter((v) => (v.garage || '未分類車庫') === garageName)
      .map((v) => v.id);

    if (strategy === 'deleteVehicles' && affectedIds.length > 0) {
      setUndoSnapshot({
        vehicles,
        message: `已刪除車庫「${garageName}」及其內 ${affectedIds.length} 輛載具`,
      });
    }

    setFilters((prev) => ({
      ...prev,
      selectedGarages: prev.selectedGarages.filter((g) => g !== garageName),
    }));

    await deleteGarageAndHandleVehicles(garageId, strategy, affectedIds);
  };

  const handleCreateGarage = async (
    name: string,
    capacity: number | null,
    notes: string
  ) => {
    const nextOrder =
      mergedGarages.length > 0 ? Math.max(...mergedGarages.map((g) => g.order)) + 1 : 0;
    await createGarageDoc(name, nextOrder, capacity, notes);
  };

  const handleUpdateGarage = async (
    garage: MergedGarageRow,
    newName: string,
    newCapacity: number | null,
    newNotes: string
  ) => {
    const affectedIds = vehicles
      .filter((v) => (v.garage || '未分類車庫') === garage.name)
      .map((v) => v.id);
    const idToUse =
      garage.id ??
      (await createGarageDoc(newName, garage.order, newCapacity, newNotes));

    if (garage.id) {
      await updateGarageAndVehicles(
        idToUse,
        garage.name,
        newName,
        garage.order,
        newCapacity,
        newNotes,
        affectedIds
      );
    }

    if (garage.name !== newName) {
      setFilters((prev) => ({
        ...prev,
        selectedGarages: prev.selectedGarages.map((g) => (g === garage.name ? newName : g)),
      }));
    }
  };

  const handleReorderManufacturers = async (orderedNames: string[]) => {
    setManufacturerOrder(orderedNames);
    await saveManufacturerOrder(orderedNames);
  };

  const handleDeleteManufacturer = async (manufacturerName: string) => {
    const affectedIds = vehicles
      .filter((v) => v.manufacturer === manufacturerName)
      .map((v) => v.id);
    setFilters((prev) => ({
      ...prev,
      selectedManufacturers: prev.selectedManufacturers.filter((m) => m !== manufacturerName),
    }));
    await clearManufacturerFromVehicles(affectedIds);
  };

  const mergedGaragesForBatch = useMemo(
    () => Array.from(new Set([...mergedGarages.map((g) => g.name), ...COMMON_GARAGES])),
    [mergedGarages]
  );

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col pb-[env(safe-area-inset-bottom)]">
      {/* Top Bar: Brand — Nav Links (with grouped CSV menu) — Right Actions (PWA + Edit Garages + Add Vehicle) */}
      <header className="sticky top-0 z-30 bg-[#0E1219]/95 backdrop-blur-sm border-b border-slate-800/80 px-3 sm:px-6 pt-[env(safe-area-inset-top)] min-h-[61px] flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('vehicles');
          }}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 font-display"
        >
          Los Santos Garage
        </a>

        {/* Zone 2: Clean single-line nav links + grouped CSV Import/Export dropdown */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('vehicles')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
              activeTab === 'vehicles'
                ? 'text-amber-400 border-amber-400'
                : 'text-slate-400 border-transparent hover:text-slate-100'
            }`}
          >
            車輛清單
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('garages')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
              activeTab === 'garages'
                ? 'text-amber-400 border-amber-400'
                : 'text-slate-400 border-transparent hover:text-slate-100'
            }`}
          >
            車庫分佈
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
              activeTab === 'stats'
                ? 'text-amber-400 border-amber-400'
                : 'text-slate-400 border-transparent hover:text-slate-100'
            }`}
          >
            車輛統計
          </button>

          {/* Grouped CSV Import/Export Menu */}
          <div className="relative" ref={csvMenuRef}>
            <button
              type="button"
              onClick={() => setCsvMenuOpen((prev) => !prev)}
              aria-expanded={csvMenuOpen}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                csvMenuOpen
                  ? 'text-amber-400 border-amber-400'
                  : 'text-slate-300 border-transparent hover:text-slate-100'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>匯入 / 匯出 CSV</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${csvMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {csvMenuOpen && (
              <div className="absolute left-0 top-full mt-2 w-52 rounded-lg border border-slate-800 bg-[#11151E] shadow-2xl py-1.5 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setCsvMenuOpen(false);
                    setCsvModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-slate-800/80 hover:text-amber-300 flex items-center gap-2.5"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  匯入 CSV 檔案
                </button>
                <div className="my-1 border-t border-slate-800/80" />
                <button
                  type="button"
                  onClick={() => handleExportCsv('filtered')}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-slate-800/80 flex items-center gap-2.5"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  匯出目前篩選清單
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCsv('all')}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-slate-800/80 flex items-center gap-2.5"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  匯出全部車庫資料
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSampleCsv}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 flex items-center gap-2.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                  下載 CSV 標準範本
                </button>
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Right Actions — PWA Install + Garage Editor + Add Vehicle */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => setGarageManagerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Warehouse className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">編輯車庫</span>
            <span className="sm:hidden">車庫</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingVehicle(null);
              setFormModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">新增車輛</span>
            <span className="sm:hidden">新增</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex">
        <FilterSidebar
          filters={filters}
          onChange={setFilters}
          onReset={() => setFilters(DEFAULT_FILTER_STATE)}
          garageCounts={garageCounts}
          manufacturerCounts={manufacturerCounts}
          activeFilterCount={activeFilterCount}
          mobileOpen={mobileFilterOpen}
          onCloseMobile={() => setMobileFilterOpen(false)}
          onReorderGarages={handleReorderGaragesByNames}
          onDeleteGarage={handleDeleteGarage}
          onReorderManufacturers={handleReorderManufacturers}
          onDeleteManufacturer={handleDeleteManufacturer}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-6 space-y-5">
          {/* Mobile secondary nav strip (static, touch-friendly >=40px targets) */}
          <div className="flex md:hidden items-center justify-between gap-2 pb-3 border-b border-slate-800/80 overflow-x-auto">
            <div className="flex items-center gap-1.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveTab('vehicles')}
                className={`whitespace-nowrap px-3 py-2 rounded-md ${
                  activeTab === 'vehicles' ? 'text-amber-400 bg-amber-500/15' : 'text-slate-400'
                }`}
              >
                車輛清單
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('garages')}
                className={`whitespace-nowrap px-3 py-2 rounded-md ${
                  activeTab === 'garages' ? 'text-amber-400 bg-amber-500/15' : 'text-slate-400'
                }`}
              >
                車庫分佈
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('stats')}
                className={`whitespace-nowrap px-3 py-2 rounded-md ${
                  activeTab === 'stats' ? 'text-amber-400 bg-amber-500/15' : 'text-slate-400'
                }`}
              >
                車輛統計
              </button>
              <div className="inline-flex items-center rounded-md border border-slate-800 bg-[#11151E] overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(true)}
                  className="whitespace-nowrap px-2.5 py-2 text-slate-300 hover:text-amber-300"
                >
                  匯入 CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCsv('all')}
                  className="whitespace-nowrap px-2.5 py-2 border-l border-slate-800 text-slate-300 hover:text-amber-300"
                >
                  匯出 CSV
                </button>
              </div>
            </div>
          </div>

          {syncError && (
            <div className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              資料庫連線異常：{syncError}
            </div>
          )}

          {/* 4-Column KPI Summary Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 rounded-lg border border-slate-800/80 bg-[#11151E]">
              <div className="text-xs text-slate-400">符合條件車輛</div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono-nums">
                <span className="text-2xl font-semibold text-slate-100">
                  {loading ? '—' : kpiStats.matchedCount}
                </span>
                <span className="text-xs text-slate-500">/ 共 {kpiStats.totalCount} 輛</span>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-slate-800/80 bg-[#11151E]">
              <div className="text-xs text-slate-400">車庫據點數量</div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono-nums">
                <span className="text-2xl font-semibold text-slate-100">
                  {loading ? '—' : kpiStats.garageCount}
                </span>
                <span className="text-xs text-slate-500">個車庫</span>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-slate-800/80 bg-[#11151E]">
              <div className="text-xs text-slate-400">涵蓋廠牌數</div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono-nums">
                <span className="text-2xl font-semibold text-slate-100">
                  {loading ? '—' : kpiStats.manufacturerCount}
                </span>
                <span className="text-xs text-slate-500">個廠牌</span>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-slate-800/80 bg-[#11151E]">
              <div className="text-xs text-slate-400">收藏車輛數</div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono-nums">
                <span className="text-2xl font-semibold text-amber-400">
                  {loading ? '—' : kpiStats.favoriteCount}
                </span>
                <span className="text-xs text-slate-500">輛已收藏</span>
              </div>
            </div>
          </section>

          {/* Search & Workspace Toolbar */}
          {activeTab !== 'stats' && (
            <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 max-w-xl">
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#11151E] border border-slate-800 rounded-md hover:border-slate-700 shrink-0 min-h-[40px]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  篩選
                  {activeFilterCount > 0 && (
                    <span className="font-mono-nums text-amber-400">({activeFilterCount})</span>
                  )}
                </button>

                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={filters.search}
                    onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                    placeholder="搜尋車庫、廠牌、車輛名稱或備註..."
                    className="w-full pl-9 pr-8 py-2 text-sm bg-[#11151E] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500 min-h-[40px]"
                  />
                  {filters.search && (
                    <button
                      type="button"
                      onClick={() => setFilters({ ...filters, search: '' })}
                      aria-label="清除搜尋文字"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {activeTab === 'vehicles' && (
                <div className="flex items-center justify-between sm:justify-end gap-2.5 flex-wrap">
                  {/* Sort selector */}
                  <div className="inline-flex items-center rounded-md border border-slate-800 bg-[#11151E]">
                    <select
                      value={sort.field}
                      onChange={(e) => setSort({ ...sort, field: e.target.value as SortField })}
                      aria-label="排序依據"
                      className="px-2.5 py-2 text-xs bg-transparent text-slate-300 focus:outline-none cursor-pointer"
                    >
                      <option value="garage" className="bg-[#11151E]">排序：車庫</option>
                      <option value="manufacturer" className="bg-[#11151E]">排序：廠牌</option>
                      <option value="name" className="bg-[#11151E]">排序：車輛</option>
                      <option value="notes" className="bg-[#11151E]">排序：備註</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setSort((prev) => ({
                          ...prev,
                          direction: prev.direction === 'asc' ? 'desc' : 'asc',
                        }))
                      }
                      title={sort.direction === 'asc' ? '目前為升冪' : '目前為降冪'}
                      aria-label="切換升降冪排序"
                      className="px-2.5 py-2 border-l border-slate-800 text-slate-400 hover:text-amber-400 transition-colors"
                    >
                      {sort.direction === 'asc' ? (
                        <ArrowUp className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {/* View mode toggle */}
                  <div className="inline-flex items-center p-0.5 rounded-md border border-slate-800 bg-[#11151E]">
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded transition-colors whitespace-nowrap ${
                        viewMode === 'table'
                          ? 'bg-slate-800 text-amber-300 font-medium'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <TableIcon className="w-3.5 h-3.5" />
                      表格
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded transition-colors whitespace-nowrap ${
                        viewMode === 'grid'
                          ? 'bg-slate-800 text-amber-300 font-medium'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      卡片
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Batch Action Bar */}
          {selectedIds.length > 0 && activeTab === 'vehicles' && (
            <section className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
              <div className="flex items-center gap-3 text-xs">
                <span className="font-medium text-amber-300 font-mono-nums">
                  已選取 {selectedIds.length} 輛載具
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds([]);
                    setConfirmBatchDelete(false);
                    setShowBatchMove(false);
                  }}
                  className="text-slate-400 hover:text-slate-100 underline underline-offset-2"
                >
                  取消選取
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {showBatchMove ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      list="batch-garage-options"
                      value={batchMoveGarage}
                      onChange={(e) => setBatchMoveGarage(e.target.value)}
                      placeholder="輸入或選擇目標車庫"
                      className="px-2.5 py-1 text-xs bg-[#0B0E14] border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                    <datalist id="batch-garage-options">
                      {mergedGaragesForBatch.map((g) => (
                        <option key={g} value={g} />
                      ))}
                    </datalist>
                    <button
                      type="button"
                      onClick={handleBatchMoveGarage}
                      className="px-2.5 py-1 text-xs font-medium bg-amber-400 text-slate-950 rounded hover:bg-amber-300"
                    >
                      移動
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBatchMove(false)}
                      className="px-2 py-1 text-xs text-slate-400 hover:text-slate-200"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBatchMove(true);
                      setConfirmBatchDelete(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#11151E] border border-slate-700 hover:border-slate-500 rounded-md transition-colors whitespace-nowrap"
                  >
                    <FolderInput className="w-3.5 h-3.5" />
                    批次移至車庫
                  </button>
                )}

                {confirmBatchDelete ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-rose-300">確定刪除？</span>
                    <button
                      type="button"
                      onClick={handleBatchDelete}
                      className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded"
                    >
                      確認刪除
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBatchDelete(false)}
                      className="px-2 py-1 text-xs text-slate-400 hover:text-slate-200"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmBatchDelete(true);
                      setShowBatchMove(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    批次刪除
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Main Data Content */}
          {loading ? (
            <div className="border border-slate-800/80 rounded-lg bg-[#11151E] overflow-hidden">
              <div className="divide-y divide-slate-800/60">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="px-4 py-3.5 flex items-center gap-4 animate-pulse">
                    <div className="w-4 h-4 rounded bg-slate-800" />
                    <div className="w-28 h-3.5 rounded bg-slate-800" />
                    <div className="w-24 h-3.5 rounded bg-slate-800" />
                    <div className="w-44 h-4 rounded bg-slate-800" />
                    <div className="flex-1 h-3.5 rounded bg-slate-800/70" />
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === 'stats' ? (
            <VehicleStatsView
              vehicles={vehicles}
              garages={mergedGarages}
              onFilterByGarage={(garageName) => {
                setFilters({ ...DEFAULT_FILTER_STATE, selectedGarages: [garageName] });
                setActiveTab('vehicles');
              }}
              onFilterByManufacturer={(manufacturerName) => {
                setFilters({
                  ...DEFAULT_FILTER_STATE,
                  selectedManufacturers: [manufacturerName],
                });
                setActiveTab('vehicles');
              }}
              onFilterByKeyword={(keyword) => {
                setFilters({ ...DEFAULT_FILTER_STATE, search: keyword });
                setActiveTab('vehicles');
              }}
            />
          ) : activeTab === 'garages' ? (
            <GarageDistributionView
              vehicles={filteredVehicles}
              garages={mergedGarages}
              onSelectGarageFilter={(garageName) => {
                setFilters({ ...filters, selectedGarages: [garageName] });
                setActiveTab('vehicles');
              }}
              onSelectVehicle={(v) => setDetailVehicleId(v.id)}
            />
          ) : filteredVehicles.length === 0 ? (
            <div className="border border-slate-800/80 rounded-lg bg-[#11151E] py-16 px-6 text-center">
              <p className="text-base font-medium text-slate-200">
                {vehicles.length === 0 ? '您的車庫目前沒有任何車輛' : '找不到符合篩選條件的車輛'}
              </p>
              <p className="text-xs text-slate-400 mt-1.5 max-w-md mx-auto">
                {vehicles.length === 0
                  ? '您可以立即匯入現有的 CSV 檔案、手動新增車輛，或載入系統內建的示範車庫清單。'
                  : '請嘗試清除搜尋關鍵字，或重設左側篩選條件。'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {vehicles.length === 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setCsvModalOpen(true)}
                      className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors"
                    >
                      匯入 CSV 檔案
                    </button>
                    <button
                      type="button"
                      onClick={handleRestoreDefaults}
                      className="px-4 py-2 text-xs font-medium text-slate-300 border border-slate-700 hover:bg-slate-800 rounded-md transition-colors"
                    >
                      載入示範車庫
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFilters(DEFAULT_FILTER_STATE)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    清除所有篩選條件
                  </button>
                )}
              </div>
            </div>
          ) : viewMode === 'table' ? (
            <VehicleTable
              vehicles={filteredVehicles}
              selectedIds={selectedIds}
              sort={sort}
              onSort={handleSort}
              onToggleSelect={handleToggleSelect}
              onToggleSelectAll={handleToggleSelectAll}
              onToggleFavorite={handleToggleFavorite}
              onSelectVehicle={(v) => setDetailVehicleId(v.id)}
              onEditVehicle={(v) => {
                setEditingVehicle(v);
                setFormModalOpen(true);
              }}
              onDeleteVehicle={handleDeleteSingle}
            />
          ) : (
            <VehicleGrid
              vehicles={filteredVehicles}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onToggleFavorite={handleToggleFavorite}
              onSelectVehicle={(v) => setDetailVehicleId(v.id)}
              onEditVehicle={(v) => {
                setEditingVehicle(v);
                setFormModalOpen(true);
              }}
              onDeleteVehicle={handleDeleteSingle}
            />
          )}

          {/* Subtle footer actions */}
          <footer className="pt-4 pb-6 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span>Los Santos Garage · 個人雲端車庫管理</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleRestoreDefaults}
                className="hover:text-slate-300 transition-colors"
              >
                重置為示範清單
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (vehicles.length === 0) return;
                  setUndoSnapshot({
                    vehicles,
                    message: `已清空全部 ${vehicles.length} 輛載具資料`,
                  });
                  const allIds = vehicles.map((v) => v.id);
                  setSelectedIds([]);
                  await batchDeleteVehicles(allIds);
                }}
                className="hover:text-rose-400 transition-colors"
              >
                清空車庫資料
              </button>
            </div>
          </footer>
        </main>
      </div>

      {/* Offline Banner */}
      <OfflineIndicator />

      {/* Undo Toast */}
      {undoSnapshot && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-lg bg-[#161B26] border border-slate-700 shadow-xl text-xs">
          <span className="text-slate-200">{undoSnapshot.message}</span>
          <button
            type="button"
            onClick={async () => {
              const snap = undoSnapshot.vehicles;
              setUndoSnapshot(null);
              await restoreVehiclesSnapshot(
                snap,
                vehicles.map((v) => v.id)
              );
            }}
            className="font-semibold text-amber-400 hover:text-amber-300 whitespace-nowrap"
          >
            復原
          </button>
          <button
            type="button"
            onClick={() => setUndoSnapshot(null)}
            aria-label="關閉提示"
            className="text-slate-500 hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Modals & Drawers */}
      <VehicleFormModal
        open={formModalOpen}
        initialVehicle={editingVehicle}
        existingGarages={mergedGarages.map((g) => g.name)}
        existingManufacturers={manufacturerCounts
          .map((m) => m.name)
          .filter((m) => m !== '未填寫廠牌')}
        onClose={() => {
          setFormModalOpen(false);
          setEditingVehicle(null);
        }}
        onSave={handleSaveVehicle}
      />

      <VehicleDetailDrawer
        vehicle={detailVehicle}
        onClose={() => setDetailVehicleId(null)}
        onEdit={(v) => {
          setEditingVehicle(v);
          setFormModalOpen(true);
        }}
        onDuplicate={handleDuplicateVehicle}
        onDelete={handleDeleteSingle}
        onToggleFavorite={handleToggleFavorite}
      />

      <CsvImportModal
        open={csvModalOpen}
        existingCount={vehicles.length}
        onClose={() => setCsvModalOpen(false)}
        onImport={handleCsvImport}
      />

      <GarageManagerModal
        open={garageManagerOpen}
        garages={mergedGarages}
        onClose={() => setGarageManagerOpen(false)}
        onCreateGarage={handleCreateGarage}
        onUpdateGarage={handleUpdateGarage}
        onReorderGarages={handleReorderGaragesRows}
        onDeleteGarage={(garage, strategy) =>
          handleDeleteGarage(garage.name, garage.id, strategy)
        }
      />
    </div>
  );
}
