import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { GarageItem, Vehicle } from '../types/vehicle';
import { DEFAULT_VEHICLES } from '../data/defaultVehicles';

const VEHICLES_COLLECTION = 'vehicles';
const GARAGES_COLLECTION = 'garages';
const SETTINGS_COLLECTION = 'settings';
const PREFS_DOC_ID = 'preferences';
const LEGACY_LOCAL_STORAGE_KEY = 'ls_garage_vehicles_v2';

export function makeValidDocId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'doc';
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 6);
  return `${safePrefix}-${Date.now()}-${rand}`.slice(0, 120);
}

function sanitizeVehiclePayload(v: Omit<Vehicle, 'id'>) {
  return {
    garage: String(v.garage || '未分類車庫').trim().slice(0, 120),
    manufacturer: String(v.manufacturer || '').trim().slice(0, 120),
    name: String(v.name || '未命名車輛').trim().slice(0, 160) || '未命名車輛',
    notes: String(v.notes || '').trim().slice(0, 1000),
    isFavorite: Boolean(v.isFavorite),
    updatedAt: String(v.updatedAt || new Date().toISOString()).slice(0, 64),
  };
}

function sanitizeGaragePayload(g: Omit<GarageItem, 'id'>) {
  const payload: {
    name: string;
    order: number;
    updatedAt: string;
    capacity?: number | null;
    notes?: string;
  } = {
    name: String(g.name || '未分類車庫').trim().slice(0, 120) || '未分類車庫',
    order: Math.max(0, Math.min(10000, Math.round(Number(g.order) || 0))),
    updatedAt: String(g.updatedAt || new Date().toISOString()).slice(0, 64),
  };

  if (g.capacity !== undefined && g.capacity !== null && Number.isFinite(g.capacity) && g.capacity >= 1) {
    payload.capacity = Math.min(1000, Math.round(g.capacity));
  } else {
    payload.capacity = null;
  }

  if (g.notes !== undefined) {
    payload.notes = String(g.notes).trim().slice(0, 500);
  }

  return payload;
}

async function commitInChunks(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
  path: string
) {
  const CHUNK_SIZE = 450;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((op) => op(batch));
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function ensureInitialFirestoreSeed(): Promise<void> {
  const prefRef = doc(db, SETTINGS_COLLECTION, PREFS_DOC_ID);
  try {
    const prefSnap = await getDoc(prefRef);
    if (prefSnap.exists() && prefSnap.data()?.seeded === true) {
      return;
    }

    // Migrate any existing localStorage items on first Firebase connection, otherwise seed defaults
    let seedVehicles: Vehicle[] = DEFAULT_VEHICLES;
    try {
      const saved = localStorage.getItem(LEGACY_LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          seedVehicles = parsed;
        }
      }
    } catch {
      // Ignore localStorage parsing errors
    }

    const now = new Date().toISOString();
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    const uniqueGarageNames: string[] = [];
    seedVehicles.forEach((v) => {
      const gName = (v.garage || '未分類車庫').trim();
      if (gName && !uniqueGarageNames.includes(gName)) {
        uniqueGarageNames.push(gName);
      }
      const docId = /^[a-zA-Z0-9_-]+$/.test(v.id) ? v.id.slice(0, 120) : makeValidDocId('veh');
      ops.push((batch) => {
        batch.set(doc(db, VEHICLES_COLLECTION, docId), sanitizeVehiclePayload(v));
      });
    });

    uniqueGarageNames.forEach((gName, idx) => {
      const gId = makeValidDocId('gar');
      ops.push((batch) => {
        batch.set(
          doc(db, GARAGES_COLLECTION, gId),
          sanitizeGaragePayload({
            name: gName,
            order: idx,
            capacity: null,
            notes: '',
            updatedAt: now,
          })
        );
      });
    });

    ops.push((batch) => {
      batch.set(prefRef, {
        seeded: true,
        manufacturerOrder: [],
        updatedAt: now,
      });
    });

    await commitInChunks(ops, VEHICLES_COLLECTION);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SETTINGS_COLLECTION}/${PREFS_DOC_ID}`);
  }
}

export function subscribeVehicles(
  onData: (vehicles: Vehicle[]) => void,
  onError: (error: unknown) => void
) {
  return onSnapshot(
    query(collection(db, VEHICLES_COLLECTION), limit(2000)),
    (snapshot) => {
      const list: Vehicle[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          garage: String(data.garage ?? '未分類車庫'),
          manufacturer: String(data.manufacturer ?? ''),
          name: String(data.name ?? ''),
          notes: String(data.notes ?? ''),
          isFavorite: Boolean(data.isFavorite),
          updatedAt: String(data.updatedAt ?? ''),
        };
      });
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, VEHICLES_COLLECTION);
    }
  );
}

export function subscribeGarages(
  onData: (garages: GarageItem[]) => void,
  onError: (error: unknown) => void
) {
  return onSnapshot(
    query(collection(db, GARAGES_COLLECTION), limit(500)),
    (snapshot) => {
      const list: GarageItem[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            order: Number(data.order ?? 0),
            capacity: data.capacity === null || data.capacity === undefined ? null : Number(data.capacity),
            notes: data.notes ? String(data.notes) : '',
            updatedAt: String(data.updatedAt ?? ''),
          };
        })
        .sort((a, b) => a.order - b.order);
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, GARAGES_COLLECTION);
    }
  );
}

export function subscribePreferences(
  onData: (prefs: { manufacturerOrder: string[] }) => void,
  onError: (error: unknown) => void
) {
  return onSnapshot(
    doc(db, SETTINGS_COLLECTION, PREFS_DOC_ID),
    (snap) => {
      if (!snap.exists()) {
        onData({ manufacturerOrder: [] });
        return;
      }
      const data = snap.data();
      const order = Array.isArray(data?.manufacturerOrder)
        ? data.manufacturerOrder.map((x) => String(x))
        : [];
      onData({ manufacturerOrder: order });
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.GET, `${SETTINGS_COLLECTION}/${PREFS_DOC_ID}`);
    }
  );
}

export async function saveVehicleDoc(
  data: Omit<Vehicle, 'id' | 'updatedAt'>,
  existingId?: string,
  existingGarages: GarageItem[] = []
): Promise<string> {
  const now = new Date().toISOString();
  const id = existingId && /^[a-zA-Z0-9_-]+$/.test(existingId) ? existingId : makeValidDocId('veh');
  const payload = sanitizeVehiclePayload({ ...data, updatedAt: now });

  try {
    await setDoc(doc(db, VEHICLES_COLLECTION, id), payload);

    // Ensure garage exists in garages collection if non-empty
    const garageName = payload.garage;
    if (garageName && !existingGarages.some((g) => g.name === garageName)) {
      const nextOrder =
        existingGarages.length > 0 ? Math.max(...existingGarages.map((g) => g.order)) + 1 : 0;
      const gId = makeValidDocId('gar');
      await setDoc(
        doc(db, GARAGES_COLLECTION, gId),
        sanitizeGaragePayload({
          name: garageName,
          order: nextOrder,
          capacity: null,
          notes: '',
          updatedAt: now,
        })
      );
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${VEHICLES_COLLECTION}/${id}`);
  }
}

export async function toggleVehicleFavoriteDoc(id: string, nextValue: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, VEHICLES_COLLECTION, id), {
      isFavorite: nextValue,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${VEHICLES_COLLECTION}/${id}`);
  }
}

export async function deleteVehicleDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, VEHICLES_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${VEHICLES_COLLECTION}/${id}`);
  }
}

export async function batchDeleteVehicles(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const ops = ids.map((id) => (batch: ReturnType<typeof writeBatch>) => {
    batch.delete(doc(db, VEHICLES_COLLECTION, id));
  });
  await commitInChunks(ops, VEHICLES_COLLECTION);
}

export async function batchMoveVehiclesGarage(
  ids: string[],
  targetGarage: string,
  existingGarages: GarageItem[]
): Promise<void> {
  if (ids.length === 0) return;
  const now = new Date().toISOString();
  const cleanGarage = targetGarage.trim().slice(0, 120) || '未分類車庫';

  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = ids.map(
    (id) => (batch) => {
      batch.update(doc(db, VEHICLES_COLLECTION, id), {
        garage: cleanGarage,
        updatedAt: now,
      });
    }
  );

  if (!existingGarages.some((g) => g.name === cleanGarage)) {
    const nextOrder =
      existingGarages.length > 0 ? Math.max(...existingGarages.map((g) => g.order)) + 1 : 0;
    const gId = makeValidDocId('gar');
    ops.push((batch) => {
      batch.set(
        doc(db, GARAGES_COLLECTION, gId),
        sanitizeGaragePayload({
          name: cleanGarage,
          order: nextOrder,
          capacity: null,
          notes: '',
          updatedAt: now,
        })
      );
    });
  }

  await commitInChunks(ops, VEHICLES_COLLECTION);
}

export async function restoreVehiclesSnapshot(
  snapshotVehicles: Vehicle[],
  currentVehicleIds: string[]
): Promise<void> {
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  const snapshotIdSet = new Set(snapshotVehicles.map((v) => v.id));

  currentVehicleIds.forEach((id) => {
    if (!snapshotIdSet.has(id)) {
      ops.push((batch) => batch.delete(doc(db, VEHICLES_COLLECTION, id)));
    }
  });

  snapshotVehicles.forEach((v) => {
    const docId = /^[a-zA-Z0-9_-]+$/.test(v.id) ? v.id : makeValidDocId('veh');
    ops.push((batch) => {
      batch.set(doc(db, VEHICLES_COLLECTION, docId), sanitizeVehiclePayload(v));
    });
  });

  await commitInChunks(ops, VEHICLES_COLLECTION);
}

export async function importVehiclesToFirestore(
  imported: Vehicle[],
  mode: 'append' | 'replace',
  existingVehicleIds: string[],
  existingGarages: GarageItem[]
): Promise<void> {
  const now = new Date().toISOString();
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  if (mode === 'replace') {
    existingVehicleIds.forEach((id) => {
      ops.push((batch) => batch.delete(doc(db, VEHICLES_COLLECTION, id)));
    });
  }

  const knownGarageNames = new Set(
    mode === 'replace' ? [] : existingGarages.map((g) => g.name)
  );
  if (mode === 'replace') {
    existingGarages.forEach((g) => {
      ops.push((batch) => batch.delete(doc(db, GARAGES_COLLECTION, g.id)));
    });
  }

  let nextOrder =
    mode === 'replace' || existingGarages.length === 0
      ? 0
      : Math.max(...existingGarages.map((g) => g.order)) + 1;

  imported.forEach((v) => {
    const docId = makeValidDocId('veh');
    const clean = sanitizeVehiclePayload(v);
    ops.push((batch) => {
      batch.set(doc(db, VEHICLES_COLLECTION, docId), clean);
    });

    if (clean.garage && !knownGarageNames.has(clean.garage)) {
      knownGarageNames.add(clean.garage);
      const gId = makeValidDocId('gar');
      const assignedOrder = nextOrder++;
      ops.push((batch) => {
        batch.set(
          doc(db, GARAGES_COLLECTION, gId),
          sanitizeGaragePayload({
            name: clean.garage,
            order: assignedOrder,
            capacity: null,
            notes: '',
            updatedAt: now,
          })
        );
      });
    }
  });

  await commitInChunks(ops, VEHICLES_COLLECTION);
}

export async function createGarageDoc(
  name: string,
  order: number,
  capacity?: number | null,
  notes?: string
): Promise<string> {
  const now = new Date().toISOString();
  const id = makeValidDocId('gar');
  try {
    await setDoc(
      doc(db, GARAGES_COLLECTION, id),
      sanitizeGaragePayload({ name, order, capacity, notes, updatedAt: now })
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${GARAGES_COLLECTION}/${id}`);
  }
}

export async function updateGarageAndVehicles(
  garageId: string,
  oldName: string,
  newName: string,
  order: number,
  capacity: number | null,
  notes: string,
  affectedVehicleIds: string[]
): Promise<void> {
  const now = new Date().toISOString();
  const cleanNewName = newName.trim().slice(0, 120) || '未分類車庫';
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  ops.push((batch) => {
    batch.set(
      doc(db, GARAGES_COLLECTION, garageId),
      sanitizeGaragePayload({
        name: cleanNewName,
        order,
        capacity,
        notes,
        updatedAt: now,
      })
    );
  });

  if (oldName !== cleanNewName) {
    affectedVehicleIds.forEach((vid) => {
      ops.push((batch) => {
        batch.update(doc(db, VEHICLES_COLLECTION, vid), {
          garage: cleanNewName,
          updatedAt: now,
        });
      });
    });
  }

  await commitInChunks(ops, GARAGES_COLLECTION);
}

export async function saveGaragesOrder(orderedGarages: Array<{ id?: string; name: string; capacity?: number | null; notes?: string }>): Promise<void> {
  const now = new Date().toISOString();
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = orderedGarages.map(
    (g, idx) => (batch) => {
      const id = g.id && /^[a-zA-Z0-9_-]+$/.test(g.id) ? g.id : makeValidDocId('gar');
      batch.set(
        doc(db, GARAGES_COLLECTION, id),
        sanitizeGaragePayload({
          name: g.name,
          order: idx,
          capacity: g.capacity ?? null,
          notes: g.notes ?? '',
          updatedAt: now,
        })
      );
    }
  );
  await commitInChunks(ops, GARAGES_COLLECTION);
}

export async function deleteGarageAndHandleVehicles(
  garageDocId: string | undefined,
  strategy: 'unassign' | 'deleteVehicles',
  affectedVehicleIds: string[]
): Promise<void> {
  const now = new Date().toISOString();
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  if (garageDocId) {
    ops.push((batch) => {
      batch.delete(doc(db, GARAGES_COLLECTION, garageDocId));
    });
  }

  affectedVehicleIds.forEach((vid) => {
    ops.push((batch) => {
      if (strategy === 'deleteVehicles') {
        batch.delete(doc(db, VEHICLES_COLLECTION, vid));
      } else {
        batch.update(doc(db, VEHICLES_COLLECTION, vid), {
          garage: '未分類車庫',
          updatedAt: now,
        });
      }
    });
  });

  await commitInChunks(ops, GARAGES_COLLECTION);
}

export async function saveManufacturerOrder(order: string[]): Promise<void> {
  const cleanOrder = order.slice(0, 200).map((s) => s.slice(0, 120));
  try {
    await setDoc(
      doc(db, SETTINGS_COLLECTION, PREFS_DOC_ID),
      {
        manufacturerOrder: cleanOrder,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SETTINGS_COLLECTION}/${PREFS_DOC_ID}`);
  }
}

export async function clearManufacturerFromVehicles(
  affectedVehicleIds: string[]
): Promise<void> {
  if (affectedVehicleIds.length === 0) return;
  const now = new Date().toISOString();
  const ops = affectedVehicleIds.map((vid) => (batch: ReturnType<typeof writeBatch>) => {
    batch.update(doc(db, VEHICLES_COLLECTION, vid), {
      manufacturer: '',
      updatedAt: now,
    });
  });
  await commitInChunks(ops, VEHICLES_COLLECTION);
}
