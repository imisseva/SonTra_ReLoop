export function getCartStorageKey(user) {
  const scope = user?.id ?? (user?.email ? String(user.email).trim().toLowerCase() : null);
  return `sontra_tour_cart:${scope || 'guest'}`;
}

export function buildCartItemKey(tourId, scheduleId) {
  return `${Number(tourId)}:${Number(scheduleId)}`;
}

export function readStoredCart(storageKey) {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeStoredCart(storageKey, items) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!items || items.length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function clampGuestCounts(adults, children, isIndividual, remainingSlots) {
  const safeAdults = Math.max(1, Number(adults) || 1);
  const safeChildren = isIndividual ? 0 : Math.max(0, Number(children) || 0);
  const maxSlots = Number(remainingSlots);
  if (!Number.isFinite(maxSlots) || maxSlots <= 0) {
    return { adults_count: safeAdults, children_count: safeChildren, clamped: false };
  }
  if (safeAdults + safeChildren <= maxSlots) {
    return { adults_count: safeAdults, children_count: safeChildren, clamped: false };
  }
  const clampedAdults = Math.min(safeAdults, maxSlots);
  const clampedChildren = isIndividual
    ? 0
    : Math.min(safeChildren, Math.max(0, maxSlots - clampedAdults));
  return {
    adults_count: Math.max(1, clampedAdults),
    children_count: clampedChildren,
    clamped: true,
  };
}

export function mergeCartItem(items, incoming) {
  const key = buildCartItemKey(incoming.tour_id, incoming.schedule_id);
  const isIndividual = incoming.tour_type === 'individual';
  const existingIndex = items.findIndex((item) => item.key === key);

  if (existingIndex === -1) {
    const { adults_count, children_count, clamped } = clampGuestCounts(
      incoming.adults_count,
      incoming.children_count,
      isIndividual,
      incoming.remaining_slots
    );
    const nextItem = {
      ...incoming,
      key,
      adults_count,
      children_count,
      selected: incoming.selected !== false,
    };
    return { items: [...items, nextItem], clamped, merged: false };
  }

  const current = items[existingIndex];
  const maxSlots = Number(incoming.remaining_slots ?? current.remaining_slots);
  const { adults_count, children_count, clamped } = clampGuestCounts(
    Number(current.adults_count || 1) + Number(incoming.adults_count || 1),
    Number(current.children_count || 0) + Number(incoming.children_count || 0),
    isIndividual,
    maxSlots
  );
  const updated = {
    ...current,
    ...incoming,
    key,
    adults_count,
    children_count,
    selected: incoming.selected !== false,
  };
  const nextItems = items.map((item, idx) => (idx === existingIndex ? updated : item));
  return { items: nextItems, clamped, merged: true };
}

export function updateCartItemCounts(items, key, field, delta) {
  return items.map((item) => {
    if (item.key !== key) return item;
    const isIndividual = item.tour_type === 'individual';
    const currentAdults = Math.max(1, Number(item.adults_count || 1));
    const currentChildren = isIndividual ? 0 : Math.max(0, Number(item.children_count || 0));
    const nextAdults =
      field === 'adults_count' ? Math.max(1, currentAdults + delta) : currentAdults;
    const nextChildren = isIndividual
      ? 0
      : field === 'children_count'
        ? Math.max(0, currentChildren + delta)
        : currentChildren;
    const maxSlots = Number(item.remaining_slots);
    if (Number.isFinite(maxSlots) && maxSlots > 0 && nextAdults + nextChildren > maxSlots) {
      return item;
    }
    return {
      ...item,
      adults_count: nextAdults,
      children_count: nextChildren,
    };
  });
}

export function removeCartItem(items, key) {
  return items.filter((item) => item.key !== key);
}

export function removeCartItems(items, keys) {
  const keySet = new Set(Array.isArray(keys) ? keys : []);
  if (keySet.size === 0) return items;
  return items.filter((item) => !keySet.has(item.key));
}

export function toggleCartItemSelected(items, key) {
  return items.map((item) =>
    item.key === key ? { ...item, selected: item.selected === false } : item
  );
}

export function toggleAllCartItemsSelected(items, checked) {
  const nextSelected = Boolean(checked);
  return items.map((item) => ({ ...item, selected: nextSelected }));
}

export function replaceCartItemSchedule(items, oldKey, nextSchedule) {
  const oldIndex = items.findIndex((item) => item.key === oldKey);
  if (oldIndex === -1 || !nextSchedule?.id) {
    return { items, merged: false, clamped: false };
  }
  const source = items[oldIndex];
  const isIndividual = source.tour_type === 'individual';
  const nextScheduleId = Number(nextSchedule.id);
  const newKey = buildCartItemKey(source.tour_id, nextScheduleId);
  const nextSlots = Number(nextSchedule.remaining_slots ?? source.remaining_slots ?? 0);
  const nextTimeSlot =
    nextSchedule.time_slot ||
    (nextSchedule.start_time && nextSchedule.end_time
      ? `${String(nextSchedule.start_time).slice(0, 5)} - ${String(nextSchedule.end_time).slice(0, 5)}`
      : source.time_slot || '');
  const nextDate = nextSchedule.formatted_date || nextSchedule.departure_date || source.departure_date || '';
  const nextUnitPrice = Number(nextSchedule.price ?? source.unit_price ?? 0);

  const existingIndex = items.findIndex((item, idx) => idx !== oldIndex && item.key === newKey);
  if (existingIndex !== -1) {
    const existing = items[existingIndex];
    const { adults_count, children_count, clamped } = clampGuestCounts(
      Number(existing.adults_count || 1) + Number(source.adults_count || 1),
      Number(existing.children_count || 0) + Number(source.children_count || 0),
      isIndividual,
      nextSlots
    );
    const mergedItem = {
      ...existing,
      schedule_id: nextScheduleId,
      departure_date: nextDate,
      time_slot: nextTimeSlot,
      unit_price: nextUnitPrice,
      remaining_slots: nextSlots,
      adults_count,
      children_count,
      selected: existing.selected !== false || source.selected !== false,
    };
    const nextItems = items
      .map((item, idx) => (idx === existingIndex ? mergedItem : item))
      .filter((_, idx) => idx !== oldIndex);
    return { items: nextItems, merged: true, clamped };
  }

  const { adults_count, children_count, clamped } = clampGuestCounts(
    source.adults_count,
    source.children_count,
    isIndividual,
    nextSlots
  );
  const updated = {
    ...source,
    key: newKey,
    schedule_id: nextScheduleId,
    departure_date: nextDate,
    time_slot: nextTimeSlot,
    unit_price: nextUnitPrice,
    remaining_slots: nextSlots,
    adults_count,
    children_count,
  };
  const nextItems = items.map((item, idx) => (idx === oldIndex ? updated : item));
  return { items: nextItems, merged: false, clamped };
}

export function getPendingCartOrderStorageKey(user) {
  const scope = user?.id ?? (user?.email ? String(user.email).trim().toLowerCase() : null);
  return `sontra_pending_cart_order:${scope || 'guest'}`;
}

function readActiveUserFromStorage() {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem('user_info');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writePendingCartOrder(user, payload) {
  if (typeof window === 'undefined' || !window.localStorage || !payload?.orderId) return;
  try {
    window.localStorage.setItem(
      getPendingCartOrderStorageKey(user || readActiveUserFromStorage()),
      JSON.stringify({
        orderId: Number(payload.orderId),
        keys: Array.isArray(payload.keys) ? payload.keys : [],
      })
    );
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function readPendingCartOrder(user) {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(
      getPendingCartOrderStorageKey(user || readActiveUserFromStorage())
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.orderId ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPendingCartOrder(user) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(
      getPendingCartOrderStorageKey(user || readActiveUserFromStorage())
    );
  } catch {
    // Ignore storage errors
  }
}

export function finalizePendingCartOrderPayment(orderId, user = null) {
  const targetId = Number(orderId);
  if (!Number.isFinite(targetId) || targetId <= 0) return false;
  const resolvedUser = user || readActiveUserFromStorage();
  const pending = readPendingCartOrder(resolvedUser);
  if (!pending || Number(pending.orderId) !== targetId) return false;
  const cartKey = getCartStorageKey(resolvedUser);
  const currentItems = readStoredCart(cartKey);
  const remaining = removeCartItems(currentItems, pending.keys);
  writeStoredCart(cartKey, remaining);
  clearPendingCartOrder(resolvedUser);
  return true;
}

export function clearPendingCartOrderIfMatches(orderId, user = null) {
  const targetId = Number(orderId);
  if (!Number.isFinite(targetId) || targetId <= 0) return false;
  const resolvedUser = user || readActiveUserFromStorage();
  const pending = readPendingCartOrder(resolvedUser);
  if (!pending || Number(pending.orderId) !== targetId) return false;
  clearPendingCartOrder(resolvedUser);
  return true;
}
