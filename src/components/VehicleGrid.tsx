import React from 'react';
import { Pencil, Star, Trash2 } from 'lucide-react';
import { Vehicle } from '../types/vehicle';

interface VehicleGridProps {
  vehicles: Vehicle[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
  onEditVehicle: (vehicle: Vehicle) => void;
  onDeleteVehicle: (id: string) => void;
}

export const VehicleGrid: React.FC<VehicleGridProps> = ({
  vehicles,
  selectedIds,
  onToggleSelect,
  onToggleFavorite,
  onSelectVehicle,
  onEditVehicle,
  onDeleteVehicle,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {vehicles.map((vehicle) => {
        const isSelected = selectedIds.includes(vehicle.id);

        return (
          <article
            key={vehicle.id}
            onClick={() => onSelectVehicle(vehicle)}
            className={`group cursor-pointer rounded-lg border p-4 transition-colors flex flex-col justify-between ${
              isSelected
                ? 'bg-amber-500/10 border-amber-500/40'
                : 'bg-[#11151E] border-slate-800/80 hover:border-slate-700 hover:bg-[#151A25]'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                    <span className="truncate">{vehicle.garage || '未分類車庫'}</span>
                    {vehicle.manufacturer && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{vehicle.manufacturer}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-slate-100 group-hover:text-amber-300 transition-colors truncate">
                    {vehicle.name}
                  </h3>
                </div>

                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(vehicle.id)}
                    aria-label={vehicle.isFavorite ? '取消收藏' : '加入收藏'}
                    className="p-1.5 rounded hover:bg-slate-800 transition-colors"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        vehicle.isFavorite
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-600 hover:text-slate-400'
                      }`}
                    />
                  </button>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(vehicle.id)}
                    aria-label={`選取 ${vehicle.name}`}
                    className="w-3.5 h-3.5 rounded border-slate-600 bg-slate-900 accent-amber-500 cursor-pointer ml-1"
                  />
                </div>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed mt-3 pt-3 border-t border-slate-800/70 line-clamp-2 min-h-[2.5rem]">
                {vehicle.notes || '無備註內容'}
              </p>
            </div>

            <div className="flex items-center justify-end gap-1 mt-3 pt-2.5 border-t border-slate-800/70">
              <div
                className="flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => onEditVehicle(vehicle)}
                  className="p-1.5 rounded text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition-colors"
                  aria-label={`編輯 ${vehicle.name}`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteVehicle(vehicle.id)}
                  className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                  aria-label={`刪除 ${vehicle.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};
