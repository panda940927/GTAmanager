import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { COMMON_GARAGES, COMMON_MANUFACTURERS, Vehicle } from '../types/vehicle';

interface VehicleFormModalProps {
  open: boolean;
  initialVehicle: Vehicle | null; // null = create mode
  existingGarages: string[];
  existingManufacturers: string[];
  onClose: () => void;
  onSave: (vehicleData: Omit<Vehicle, 'id' | 'updatedAt'>, existingId?: string) => void;
}

const EMPTY_FORM: Omit<Vehicle, 'id' | 'updatedAt'> = {
  garage: '事務所車庫 B1',
  manufacturer: '',
  name: '',
  notes: '',
  isFavorite: false,
};

export const VehicleFormModal: React.FC<VehicleFormModalProps> = ({
  open,
  initialVehicle,
  existingGarages,
  existingManufacturers,
  onClose,
  onSave,
}) => {
  const [form, setForm] = useState<Omit<Vehicle, 'id' | 'updatedAt'>>(EMPTY_FORM);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (initialVehicle) {
        const { id: _id, updatedAt: _u, ...rest } = initialVehicle;
        setForm(rest);
      } else {
        setForm(EMPTY_FORM);
      }
      setError('');
    }
  }, [open, initialVehicle]);

  if (!open) return null;

  const mergedGarages = Array.from(new Set([...COMMON_GARAGES, ...existingGarages])).filter(Boolean);
  const mergedManufacturers = Array.from(
    new Set([...existingManufacturers, ...COMMON_MANUFACTURERS])
  ).filter(Boolean);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('請輸入車輛名稱');
      return;
    }
    onSave(
      {
        garage: form.garage.trim() || '未分類車庫',
        manufacturer: form.manufacturer.trim(),
        name: form.name.trim(),
        notes: form.notes.trim(),
        isFavorite: form.isFavorite,
      },
      initialVehicle?.id
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-lg bg-[#11151E] border border-slate-800 rounded-xl shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              {initialVehicle ? '編輯車輛資料' : '新增車輛至車庫'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              欄位格式對應 CSV：車庫、廠牌、車輛、備註
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">車庫</label>
            <input
              type="text"
              list="garage-location-options"
              value={form.garage}
              onChange={(e) => setForm({ ...form, garage: e.target.value })}
              placeholder="選擇或輸入車庫名稱，例如：事務所車庫 B1"
              className="w-full px-3 py-2 text-sm bg-[#0B0E14] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500"
            />
            <datalist id="garage-location-options">
              {mergedGarages.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">廠牌</label>
            <input
              type="text"
              list="manufacturer-options"
              value={form.manufacturer}
              onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
              placeholder="例如：Pegassi, Benefactor, Grotti"
              className="w-full px-3 py-2 text-sm bg-[#0B0E14] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500"
            />
            <datalist id="manufacturer-options">
              {mergedManufacturers.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              車輛 <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="例如：Krieger (克里格)"
              className="w-full px-3 py-2 text-sm bg-[#0B0E14] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">備註</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="記錄車種、塗裝、改裝設定或用途..."
              className="w-full px-3 py-2 text-sm bg-[#0B0E14] border border-slate-800 rounded-md text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-500 resize-none"
            />
          </div>

          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-slate-800 bg-[#0B0E14] text-xs text-slate-200 cursor-pointer hover:border-slate-700">
            <input
              type="checkbox"
              checked={form.isFavorite}
              onChange={(e) => setForm({ ...form, isFavorite: e.target.checked })}
              className="rounded border-slate-600 accent-amber-500"
            />
            <span>加入最愛收藏</span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-slate-100 border border-slate-700 rounded-md hover:bg-slate-800 transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors"
            >
              {initialVehicle ? '儲存變更' : '新增車輛'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
