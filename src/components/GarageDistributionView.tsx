import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Vehicle } from '../types/vehicle';
import { MergedGarageRow } from './GarageManagerModal';

interface GarageDistributionViewProps {
  vehicles: Vehicle[];
  garages: MergedGarageRow[];
  onSelectGarageFilter: (garageName: string) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
}

export const GarageDistributionView: React.FC<GarageDistributionViewProps> = ({
  vehicles,
  garages,
  onSelectGarageFilter,
  onSelectVehicle,
}) => {
  const grouped = React.useMemo(() => {
    const vehicleMap = new Map<string, Vehicle[]>();
    vehicles.forEach((v) => {
      const key = v.garage || '未分類車庫';
      const list = vehicleMap.get(key) ?? [];
      list.push(v);
      vehicleMap.set(key, list);
    });

    // Preserve custom garage ordering while also showing any filtered-only garages
    const orderedResult: Array<{
      garage: MergedGarageRow;
      items: Vehicle[];
    }> = [];

    const seen = new Set<string>();
    garages.forEach((g) => {
      const items = vehicleMap.get(g.name) ?? [];
      if (items.length > 0 || g.vehicleCount === 0) {
        orderedResult.push({ garage: g, items });
        seen.add(g.name);
      }
    });

    vehicleMap.forEach((items, name) => {
      if (!seen.has(name)) {
        orderedResult.push({
          garage: { name, order: 9999, vehicleCount: items.length },
          items,
        });
      }
    });

    return orderedResult;
  }, [vehicles, garages]);

  if (grouped.length === 0) {
    return (
      <div className="border border-slate-800/80 rounded-lg bg-[#11151E] p-12 text-center">
        <p className="text-sm text-slate-300">目前沒有任何車庫資料</p>
        <p className="text-xs text-slate-500 mt-1">請匯入 CSV 檔案、新增車庫或手動新增車輛。</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {grouped.map(({ garage, items }) => (
        <section
          key={garage.name}
          className="border border-slate-800/80 rounded-lg bg-[#11151E] flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3.5 border-b border-slate-800/80 bg-[#0E1219] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-100 truncate">{garage.name}</h3>
              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono-nums mt-0.5">
                <span>
                  {garage.capacity
                    ? `${items.length} / ${garage.capacity} 輛載具`
                    : `${items.length} 輛載具`}
                </span>
                {garage.notes && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate font-sans">{garage.notes}</span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectGarageFilter(garage.name)}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded hover:bg-amber-500/10 transition-colors"
            >
              篩選此車庫
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {items.length === 0 ? (
            <div className="px-4 py-6 text-xs text-slate-500 text-center">此車庫目前尚無車輛</div>
          ) : (
            <div className="divide-y divide-slate-800/50 max-h-[260px] overflow-y-auto">
              {items.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectVehicle(v)}
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#171C28] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-200 truncate">{v.name}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {v.manufacturer || '未填寫廠牌'}
                      {v.notes ? ` · ${v.notes}` : ''}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
};
