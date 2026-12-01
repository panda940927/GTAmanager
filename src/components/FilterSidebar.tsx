import React, { useState } from 'react';
import { FileText, Move, RotateCcw, Star, Trash2, X } from 'lucide-react';
import { VehicleFilterState } from '../types/vehicle';

interface FilterSidebarProps {
  filters: VehicleFilterState;
  onChange: (next: VehicleFilterState) => void;
  onReset: () => void;
  garageCounts: Array<{ id?: string; name: string; count: number }>;
  manufacturerCounts: Array<{ name: string; count: number }>;
  activeFilterCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onReorderGarages: (orderedNames: string[]) => void;
  onDeleteGarage: (
    garageName: string,
    garageId: string | undefined,
    strategy: 'unassign' | 'deleteVehicles'
  ) => void;
  onReorderManufacturers: (orderedNames: string[]) => void;
  onDeleteManufacturer: (manufacturerName: string) => void;
}

export const FilterSidebar: React.FC<FilterSidebarProps> = ({
  filters,
  onChange,
  onReset,
  garageCounts,
  manufacturerCounts,
  activeFilterCount,
  mobileOpen,
  onCloseMobile,
  onReorderGarages,
  onDeleteGarage,
  onReorderManufacturers,
  onDeleteManufacturer,
}) => {
  const [draggingGarage, setDraggingGarage] = useState<string | null>(null);
  const [dragOverGarage, setDragOverGarage] = useState<string | null>(null);
  const [confirmDeleteGarage, setConfirmDeleteGarage] = useState<string | null>(null);

  const [draggingMfg, setDraggingMfg] = useState<string | null>(null);
  const [dragOverMfg, setDragOverMfg] = useState<string | null>(null);
  const [confirmDeleteMfg, setConfirmDeleteMfg] = useState<string | null>(null);

  const toggleGarage = (garage: string) => {
    const exists = filters.selectedGarages.includes(garage);
    const nextGarages = exists
      ? filters.selectedGarages.filter((g) => g !== garage)
      : [...filters.selectedGarages, garage];
    onChange({ ...filters, selectedGarages: nextGarages });
  };

  const toggleManufacturer = (manufacturer: string) => {
    const exists = filters.selectedManufacturers.includes(manufacturer);
    const nextManufacturers = exists
      ? filters.selectedManufacturers.filter((m) => m !== manufacturer)
      : [...filters.selectedManufacturers, manufacturer];
    onChange({ ...filters, selectedManufacturers: nextManufacturers });
  };

  const reorderArray = (list: string[], fromName: string, toName: string): string[] => {
    const fromIdx = list.indexOf(fromName);
    const toIdx = list.indexOf(toName);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return list;
    const next = [...list];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    return next;
  };

  const handleTouchMoveGarage = (e: React.TouchEvent) => {
    if (!draggingGarage) return;
    const touch = e.touches[0];
    if (!touch) return;
    const el = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('[data-garage-item]');
    const targetName = el?.getAttribute('data-garage-item');
    if (targetName && targetName !== dragOverGarage) {
      setDragOverGarage(targetName);
    }
  };

  const handleTouchEndGarage = () => {
    if (draggingGarage && dragOverGarage && draggingGarage !== dragOverGarage) {
      const names = garageCounts.map((g) => g.name);
      onReorderGarages(reorderArray(names, draggingGarage, dragOverGarage));
    }
    setDraggingGarage(null);
    setDragOverGarage(null);
  };

  const handleTouchMoveMfg = (e: React.TouchEvent) => {
    if (!draggingMfg) return;
    const touch = e.touches[0];
    if (!touch) return;
    const el = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('[data-mfg-item]');
    const targetName = el?.getAttribute('data-mfg-item');
    if (targetName && targetName !== dragOverMfg) {
      setDragOverMfg(targetName);
    }
  };

  const handleTouchEndMfg = () => {
    if (draggingMfg && dragOverMfg && draggingMfg !== dragOverMfg) {
      const names = manufacturerCounts.map((m) => m.name);
      onReorderManufacturers(reorderArray(names, draggingMfg, dragOverMfg));
    }
    setDraggingMfg(null);
    setDragOverMfg(null);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800/80">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-100 tracking-tight">篩選條件</h2>
          {activeFilterCount > 0 && (
            <span className="text-xs font-mono-nums text-amber-400">({activeFilterCount})</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-amber-400 transition-colors px-2 py-1 rounded hover:bg-slate-800/60 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              重設
            </button>
          )}
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800"
            aria-label="關閉篩選面板"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
        {/* 快速篩選 */}
        <section>
          <h3 className="text-xs font-medium text-slate-400 mb-2.5">快速篩選</h3>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => onChange({ ...filters, onlyFavorites: !filters.onlyFavorites })}
              className={`flex items-center justify-between px-2.5 py-2 rounded-md text-xs transition-colors border ${
                filters.onlyFavorites
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-medium'
                  : 'bg-[#12161F] border-slate-800/80 text-slate-300 hover:border-slate-700 hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2 whitespace-nowrap">
                <Star
                  className={`w-3.5 h-3.5 ${
                    filters.onlyFavorites ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                  }`}
                />
                僅顯示收藏車輛
              </span>
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...filters, onlyWithNotes: !filters.onlyWithNotes })}
              className={`flex items-center justify-between px-2.5 py-2 rounded-md text-xs transition-colors border ${
                filters.onlyWithNotes
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-medium'
                  : 'bg-[#12161F] border-slate-800/80 text-slate-300 hover:border-slate-700 hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2 whitespace-nowrap">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                僅顯示有備註車輛
              </span>
            </button>
          </div>
        </section>

        {/* 車庫位置篩選（支援十字標拖曳排序與刪除） */}
        <section className="pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-medium text-slate-400">停放車庫</h3>
            {filters.selectedGarages.length > 0 && (
              <button
                type="button"
                onClick={() => onChange({ ...filters, selectedGarages: [] })}
                className="text-xs text-slate-400 hover:text-amber-400"
              >
                清除 ({filters.selectedGarages.length})
              </button>
            )}
          </div>
          {garageCounts.length === 0 ? (
            <p className="text-xs text-slate-500">無車庫資料</p>
          ) : (
            <div className="space-y-1">
              {garageCounts.map((item) => {
                const active = filters.selectedGarages.includes(item.name);
                const isDragOver = dragOverGarage === item.name && draggingGarage !== item.name;
                const isConfirmingDelete = confirmDeleteGarage === item.name;

                return (
                  <div
                    key={item.name}
                    data-garage-item={item.name}
                    draggable
                    onDragStart={(e) => {
                      setDraggingGarage(item.name);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', item.name);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (draggingGarage && draggingGarage !== item.name) {
                        setDragOverGarage(item.name);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverGarage === item.name) setDragOverGarage(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggingGarage && draggingGarage !== item.name) {
                        const names = garageCounts.map((g) => g.name);
                        onReorderGarages(reorderArray(names, draggingGarage, item.name));
                      }
                      setDraggingGarage(null);
                      setDragOverGarage(null);
                    }}
                    onDragEnd={() => {
                      setDraggingGarage(null);
                      setDragOverGarage(null);
                    }}
                    className={`rounded-md transition-colors ${
                      isDragOver ? 'ring-1 ring-amber-400 bg-amber-500/10' : ''
                    } ${draggingGarage === item.name ? 'opacity-50' : ''}`}
                  >
                    <div
                      className={`group flex items-center gap-1 pr-1 rounded-md text-xs transition-colors ${
                        active
                          ? 'bg-amber-500/15 text-amber-300 font-medium'
                          : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-100'
                      }`}
                    >
                      <span
                        title="按住拖曳調整排序"
                        aria-label={`移動排序 ${item.name}`}
                        onTouchStart={() => setDraggingGarage(item.name)}
                        onTouchMove={handleTouchMoveGarage}
                        onTouchEnd={handleTouchEndGarage}
                        className="p-1.5 text-slate-600 group-hover:text-slate-400 cursor-grab active:cursor-grabbing touch-none shrink-0"
                      >
                        <Move className="w-3.5 h-3.5" />
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleGarage(item.name)}
                        className="flex-1 min-w-0 flex items-center justify-between py-1.5 text-left"
                      >
                        <span className="truncate">{item.name}</span>
                        <span className="font-mono-nums text-slate-500 ml-2 shrink-0">
                          {item.count}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteGarage(isConfirmingDelete ? null : item.name)
                        }
                        title={`刪除車庫「${item.name}」`}
                        aria-label={`刪除車庫 ${item.name}`}
                        className="p-1.5 text-slate-600 opacity-70 lg:opacity-0 group-hover:opacity-100 hover:text-rose-400 transition-opacity shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {isConfirmingDelete && (
                      <div className="mt-1 mb-1.5 mx-1 p-2 rounded bg-[#0B0E14] border border-rose-500/30 space-y-1.5">
                        <p className="text-[11px] text-rose-300 leading-snug">
                          {item.count > 0
                            ? `此車庫內有 ${item.count} 輛車，請選擇處理方式：`
                            : `確定刪除空車庫「${item.name}」？`}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.count > 0 ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteGarage(item.name, item.id, 'unassign');
                                  setConfirmDeleteGarage(null);
                                }}
                                className="px-2 py-1 text-[11px] rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                              >
                                車輛移至未分類
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteGarage(item.name, item.id, 'deleteVehicles');
                                  setConfirmDeleteGarage(null);
                                }}
                                className="px-2 py-1 text-[11px] rounded bg-rose-600 hover:bg-rose-500 text-white"
                              >
                                連同車輛刪除
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteGarage(item.name, item.id, 'unassign');
                                setConfirmDeleteGarage(null);
                              }}
                              className="px-2 py-1 text-[11px] rounded bg-rose-600 hover:bg-rose-500 text-white"
                            >
                              確認刪除
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGarage(null)}
                            className="px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200"
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 廠牌篩選（支援十字標拖曳排序與刪除） */}
        <section className="pt-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-medium text-slate-400">製造廠牌</h3>
            {filters.selectedManufacturers.length > 0 && (
              <button
                type="button"
                onClick={() => onChange({ ...filters, selectedManufacturers: [] })}
                className="text-xs text-slate-400 hover:text-amber-400"
              >
                清除 ({filters.selectedManufacturers.length})
              </button>
            )}
          </div>
          {manufacturerCounts.length === 0 ? (
            <p className="text-xs text-slate-500">無廠牌資料</p>
          ) : (
            <div className="space-y-1">
              {manufacturerCounts.map((item) => {
                const active = filters.selectedManufacturers.includes(item.name);
                const isDragOver = dragOverMfg === item.name && draggingMfg !== item.name;
                const isConfirmingDelete = confirmDeleteMfg === item.name;

                return (
                  <div
                    key={item.name}
                    data-mfg-item={item.name}
                    draggable
                    onDragStart={(e) => {
                      setDraggingMfg(item.name);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', item.name);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (draggingMfg && draggingMfg !== item.name) {
                        setDragOverMfg(item.name);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverMfg === item.name) setDragOverMfg(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggingMfg && draggingMfg !== item.name) {
                        const names = manufacturerCounts.map((m) => m.name);
                        onReorderManufacturers(reorderArray(names, draggingMfg, item.name));
                      }
                      setDraggingMfg(null);
                      setDragOverMfg(null);
                    }}
                    onDragEnd={() => {
                      setDraggingMfg(null);
                      setDragOverMfg(null);
                    }}
                    className={`rounded-md transition-colors ${
                      isDragOver ? 'ring-1 ring-amber-400 bg-amber-500/10' : ''
                    } ${draggingMfg === item.name ? 'opacity-50' : ''}`}
                  >
                    <div
                      className={`group flex items-center gap-1 pr-1 rounded-md text-xs transition-colors ${
                        active
                          ? 'bg-amber-500/15 text-amber-300 font-medium'
                          : 'text-slate-300 hover:bg-slate-800/60 hover:text-slate-100'
                      }`}
                    >
                      <span
                        title="按住拖曳調整排序"
                        aria-label={`移動排序 ${item.name}`}
                        onTouchStart={() => setDraggingMfg(item.name)}
                        onTouchMove={handleTouchMoveMfg}
                        onTouchEnd={handleTouchEndMfg}
                        className="p-1.5 text-slate-600 group-hover:text-slate-400 cursor-grab active:cursor-grabbing touch-none shrink-0"
                      >
                        <Move className="w-3.5 h-3.5" />
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleManufacturer(item.name)}
                        className="flex-1 min-w-0 flex items-center justify-between py-1.5 text-left"
                      >
                        <span className="truncate">{item.name}</span>
                        <span className="font-mono-nums text-slate-500 ml-2 shrink-0">
                          {item.count}
                        </span>
                      </button>

                      {item.name !== '未填寫廠牌' && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteMfg(isConfirmingDelete ? null : item.name)
                          }
                          title={`移除廠牌「${item.name}」`}
                          aria-label={`移除廠牌 ${item.name}`}
                          className="p-1.5 text-slate-600 opacity-70 lg:opacity-0 group-hover:opacity-100 hover:text-rose-400 transition-opacity shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {isConfirmingDelete && (
                      <div className="mt-1 mb-1.5 mx-1 p-2 rounded bg-[#0B0E14] border border-rose-500/30 space-y-1.5">
                        <p className="text-[11px] text-rose-300 leading-snug">
                          清除 {item.count} 輛車的「{item.name}」廠牌標記？
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteManufacturer(item.name);
                              setConfirmDeleteMfg(null);
                            }}
                            className="px-2 py-1 text-[11px] rounded bg-rose-600 hover:bg-rose-500 text-white"
                          >
                            確認清除
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMfg(null)}
                            className="px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200"
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[280px] shrink-0 border-r border-slate-800/80 bg-[#0E1219] h-[calc(100vh-61px)] sticky top-[61px]">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[300px] max-w-[86vw] h-full bg-[#0E1219] border-r border-slate-800 z-10">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
