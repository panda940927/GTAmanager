import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { Vehicle } from '../types/vehicle';
import { MergedGarageRow } from './GarageManagerModal';

interface VehicleStatsViewProps {
  vehicles: Vehicle[];
  garages: MergedGarageRow[];
  onFilterByGarage: (garageName: string) => void;
  onFilterByManufacturer: (manufacturerName: string) => void;
  onFilterByKeyword: (keyword: string) => void;
}

const NOTE_KEYWORDS = [
  '超跑',
  '跑車',
  '經典跑車',
  '肌肉車',
  '休旅',
  '越野',
  '機車',
  '武裝',
  '裝甲',
  'HSW',
  '伊馬尼',
  '防鎖定',
  '競速',
  '差事',
];

export const VehicleStatsView: React.FC<VehicleStatsViewProps> = ({
  vehicles,
  garages,
  onFilterByGarage,
  onFilterByManufacturer,
  onFilterByKeyword,
}) => {
  const stats = useMemo(() => {
    const total = vehicles.length;
    const favoriteCount = vehicles.filter((v) => v.isFavorite).length;
    const withNotesCount = vehicles.filter((v) => v.notes.trim() !== '').length;

    const mfgMap = new Map<string, number>();
    vehicles.forEach((v) => {
      const m = v.manufacturer.trim() || '未填寫廠牌';
      mfgMap.set(m, (mfgMap.get(m) ?? 0) + 1);
    });
    const topManufacturers = Array.from(mfgMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const keywordStats = NOTE_KEYWORDS.map((kw) => {
      const lower = kw.toLowerCase();
      const count = vehicles.filter(
        (v) =>
          v.notes.toLowerCase().includes(lower) ||
          v.name.toLowerCase().includes(lower) ||
          v.garage.toLowerCase().includes(lower)
      ).length;
      return { keyword: kw, count };
    })
      .filter((k) => k.count > 0)
      .sort((a, b) => b.count - a.count);

    const activeGarages = garages.filter((g) => g.vehicleCount > 0);
    const avgPerGarage =
      activeGarages.length > 0 ? (total / activeGarages.length).toFixed(1) : '0.0';
    const topGarage =
      garages.length > 0
        ? [...garages].sort((a, b) => b.vehicleCount - a.vehicleCount)[0]
        : null;

    const totalCapacity = garages.reduce((sum, g) => sum + (g.capacity ?? 0), 0);
    const vehiclesInCapacityGarages = garages
      .filter((g) => g.capacity && g.capacity > 0)
      .reduce((sum, g) => sum + g.vehicleCount, 0);

    return {
      total,
      favoriteCount,
      favoriteRate: total > 0 ? Math.round((favoriteCount / total) * 100) : 0,
      withNotesCount,
      notesRate: total > 0 ? Math.round((withNotesCount / total) * 100) : 0,
      topManufacturers,
      keywordStats,
      avgPerGarage,
      topGarage,
      totalCapacity,
      vehiclesInCapacityGarages,
    };
  }, [vehicles, garages]);

  const maxGarageCount = Math.max(1, ...garages.map((g) => g.vehicleCount));
  const maxMfgCount = Math.max(1, ...stats.topManufacturers.map((m) => m.count));

  if (vehicles.length === 0) {
    return (
      <div className="border border-slate-800/80 rounded-lg bg-[#11151E] p-12 text-center">
        <p className="text-sm text-slate-300">目前沒有任何車輛資料可供統計</p>
        <p className="text-xs text-slate-500 mt-1">請先匯入 CSV 或新增車輛後查看統計圖表。</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-lg border border-slate-800/80 bg-[#11151E]">
          <div className="text-xs text-slate-400">平均每車庫載具</div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono-nums">
            <span className="text-2xl font-semibold text-slate-100">{stats.avgPerGarage}</span>
            <span className="text-xs text-slate-500">輛 / 車庫</span>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-800/80 bg-[#11151E]">
          <div className="text-xs text-slate-400">最多車輛車庫</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-amber-400 truncate">
              {stats.topGarage?.name ?? '—'}
            </span>
            <span className="text-xs font-mono-nums text-slate-400 shrink-0">
              {stats.topGarage ? `${stats.topGarage.vehicleCount} 輛` : ''}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-800/80 bg-[#11151E]">
          <div className="text-xs text-slate-400">備註完整度</div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono-nums">
            <span className="text-2xl font-semibold text-emerald-400">{stats.notesRate}%</span>
            <span className="text-xs text-slate-500">
              ({stats.withNotesCount} / {stats.total})
            </span>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-800/80 bg-[#11151E]">
          <div className="text-xs text-slate-400">
            {stats.totalCapacity > 0 ? '已設定車位使用率' : '收藏車輛比例'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono-nums">
            {stats.totalCapacity > 0 ? (
              <>
                <span className="text-2xl font-semibold text-slate-100">
                  {Math.round((stats.vehiclesInCapacityGarages / stats.totalCapacity) * 100)}%
                </span>
                <span className="text-xs text-slate-500">
                  ({stats.vehiclesInCapacityGarages} / {stats.totalCapacity})
                </span>
              </>
            ) : (
              <>
                <span className="text-2xl font-semibold text-amber-400">
                  {stats.favoriteRate}%
                </span>
                <span className="text-xs text-slate-500">({stats.favoriteCount} 輛)</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Two-column detailed charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Garage distribution bar chart */}
        <section className="border border-slate-800/80 rounded-lg bg-[#11151E] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">各車庫載具分佈</h3>
              <p className="text-xs text-slate-400 mt-0.5">點擊列項可立即篩選該車庫車輛</p>
            </div>
            <span className="text-xs font-mono-nums text-slate-500">
              共 {garages.length} 個車庫
            </span>
          </div>

          <div className="space-y-3">
            {garages.map((g) => {
              const pct = stats.total > 0 ? Math.round((g.vehicleCount / stats.total) * 100) : 0;
              const barWidth = g.capacity
                ? Math.min(100, Math.round((g.vehicleCount / g.capacity) * 100))
                : Math.round((g.vehicleCount / maxGarageCount) * 100);
              const isFull = g.capacity ? g.vehicleCount >= g.capacity : false;

              return (
                <button
                  key={g.name}
                  type="button"
                  onClick={() => onFilterByGarage(g.name)}
                  className="w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-200 group-hover:text-amber-300 transition-colors truncate pr-2">
                      {g.name}
                    </span>
                    <span className="font-mono-nums text-slate-400 shrink-0">
                      {g.capacity ? `${g.vehicleCount}/${g.capacity} 輛` : `${g.vehicleCount} 輛`}
                      <span className="text-slate-600 ml-1.5">({pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isFull ? 'bg-rose-500' : 'bg-amber-400 group-hover:bg-amber-300'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Manufacturer distribution bar chart */}
        <section className="border border-slate-800/80 rounded-lg bg-[#11151E] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">製造廠牌排行</h3>
              <p className="text-xs text-slate-400 mt-0.5">點擊廠牌可立即篩選該廠牌所有車輛</p>
            </div>
            <span className="text-xs font-mono-nums text-slate-500">
              共 {stats.topManufacturers.length} 個分類
            </span>
          </div>

          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {stats.topManufacturers.map((m) => {
              const pct = stats.total > 0 ? Math.round((m.count / stats.total) * 100) : 0;
              const barWidth = Math.round((m.count / maxMfgCount) * 100);

              return (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => onFilterByManufacturer(m.name)}
                  className="w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-200 group-hover:text-amber-300 transition-colors truncate pr-2">
                      {m.name}
                    </span>
                    <span className="font-mono-nums text-slate-400 shrink-0">
                      {m.count} 輛
                      <span className="text-slate-600 ml-1.5">({pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 group-hover:bg-emerald-400 transition-all duration-300"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Notes keyword breakdown */}
      {stats.keywordStats.length > 0 && (
        <section className="border border-slate-800/80 rounded-lg bg-[#11151E] p-5">
          <div className="flex items-center justify-between mb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">備註關鍵字與載具特性統計</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                自動彙整車名與備註中的常見車種與改裝關鍵字，點擊即可快速搜尋
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {stats.keywordStats.map((k) => (
              <button
                key={k.keyword}
                type="button"
                onClick={() => onFilterByKeyword(k.keyword)}
                className="flex items-center justify-between px-3 py-2.5 rounded-md border border-slate-800 bg-[#0B0E14] hover:border-amber-500/40 hover:bg-amber-500/10 transition-colors text-left group"
              >
                <span className="text-xs font-medium text-slate-200 group-hover:text-amber-300 truncate">
                  {k.keyword}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-mono-nums text-slate-400 shrink-0 ml-2">
                  {k.count}
                  <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-amber-400 transition-opacity" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
