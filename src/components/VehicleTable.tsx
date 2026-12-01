import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Star, Trash2 } from 'lucide-react';
import { SortConfig, SortField, Vehicle } from '../types/vehicle';

interface VehicleTableProps {
  vehicles: Vehicle[];
  selectedIds: string[];
  sort: SortConfig;
  onSort: (field: SortField) => void;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onToggleFavorite: (id: string) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
  onEditVehicle: (vehicle: Vehicle) => void;
  onDeleteVehicle: (id: string) => void;
}

export const VehicleTable: React.FC<VehicleTableProps> = ({
  vehicles,
  selectedIds,
  sort,
  onSort,
  onToggleSelect,
  onToggleSelectAll,
  onToggleFavorite,
  onSelectVehicle,
  onEditVehicle,
  onDeleteVehicle,
}) => {
  const allSelected = vehicles.length > 0 && vehicles.every((v) => selectedIds.includes(v.id));

  const renderSortHeader = (label: string, field: SortField) => {
    const active = sort.field === field;
    return (
      <button
        type="button"
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap ${
          active ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <span>{label}</span>
        {active ? (
          sort.direction === 'asc' ? (
            <ArrowUp className="w-3 h-3 shrink-0" />
          ) : (
            <ArrowDown className="w-3 h-3 shrink-0" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-40 shrink-0" />
        )}
      </button>
    );
  };

  return (
    <div className="border border-slate-800/80 rounded-lg bg-[#11151E] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800/90 bg-[#0E1219]">
              <th className="py-2.5 pl-4 pr-2 w-10">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleSelectAll}
                  aria-label="全選目前篩選車輛"
                  className="w-3.5 h-3.5 rounded border-slate-600 bg-slate-900 text-amber-500 focus:ring-amber-500/40 cursor-pointer accent-amber-500"
                />
              </th>
              <th className="py-2.5 px-2 w-9" aria-label="收藏" />
              <th className="py-2.5 px-3 min-w-[160px]">{renderSortHeader('車庫', 'garage')}</th>
              <th className="py-2.5 px-3 min-w-[120px]">{renderSortHeader('廠牌', 'manufacturer')}</th>
              <th className="py-2.5 px-3 min-w-[200px]">{renderSortHeader('車輛', 'name')}</th>
              <th className="py-2.5 px-3 min-w-[240px]">{renderSortHeader('備註', 'notes')}</th>
              <th className="py-2.5 pl-2 pr-4 text-right text-xs font-medium text-slate-400 whitespace-nowrap w-24">
                操作
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {vehicles.map((vehicle) => {
              const isSelected = selectedIds.includes(vehicle.id);

              return (
                <tr
                  key={vehicle.id}
                  onClick={() => onSelectVehicle(vehicle)}
                  className={`group cursor-pointer transition-colors ${
                    isSelected ? 'bg-amber-500/10' : 'hover:bg-[#171C28]'
                  }`}
                >
                  <td
                    className="py-2.5 pl-4 pr-2"
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleSelect(vehicle.id)}
                      aria-label={`選取 ${vehicle.name}`}
                      className="w-3.5 h-3.5 rounded border-slate-600 bg-slate-900 text-amber-500 focus:ring-amber-500/40 cursor-pointer accent-amber-500"
                    />
                  </td>
                  <td
                    className="py-2.5 px-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(vehicle.id);
                    }}
                  >
                    <button
                      type="button"
                      aria-label={vehicle.isFavorite ? '取消收藏' : '加入收藏'}
                      className="p-1 rounded hover:bg-slate-800 transition-colors"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          vehicle.isFavorite
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-600 group-hover:text-slate-400'
                        }`}
                      />
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-300 whitespace-nowrap">
                    {vehicle.garage || '未分類車庫'}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-300 whitespace-nowrap">
                    {vehicle.manufacturer || '—'}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="text-sm font-medium text-slate-100 group-hover:text-amber-300 transition-colors">
                      {vehicle.name}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-400 max-w-[360px]">
                    <span className="line-clamp-1">{vehicle.notes || '—'}</span>
                  </td>
                  <td
                    className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditVehicle(vehicle)}
                        title="編輯車輛"
                        aria-label={`編輯 ${vehicle.name}`}
                        className="p-1.5 rounded text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteVehicle(vehicle.id)}
                        title="刪除車輛"
                        aria-label={`刪除 ${vehicle.name}`}
                        className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
