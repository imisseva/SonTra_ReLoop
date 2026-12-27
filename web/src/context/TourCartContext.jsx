import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getCartStorageKey,
  mergeCartItem,
  readStoredCart,
  removeCartItem,
  removeCartItems,
  replaceCartItemSchedule,
  toggleAllCartItemsSelected,
  toggleCartItemSelected,
  updateCartItemCounts,
  writeStoredCart,
} from '../utils/tourCartStorage';

const TourCartContext = createContext(null);

export function TourCartProvider({ currentUser, children }) {
  const storageKey = useMemo(() => getCartStorageKey(currentUser), [currentUser?.id, currentUser?.email]);
  const [items, setItems] = useState(() => readStoredCart(storageKey));
  const [isOpen, setIsOpen] = useState(false);
  const prevStorageKeyRef = useRef(storageKey);

  useEffect(() => {
    if (prevStorageKeyRef.current !== storageKey) {
      prevStorageKeyRef.current = storageKey;
      setItems(readStoredCart(storageKey));
    }
  }, [storageKey]);

  useEffect(() => {
    if (prevStorageKeyRef.current === storageKey) {
      writeStoredCart(storageKey, items);
    }
  }, [storageKey, items]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((incoming) => {
    let outcome = { clamped: false, merged: false };
    setItems((prev) => {
      const res = mergeCartItem(prev, incoming);
      outcome = { clamped: res.clamped, merged: res.merged };
      return res.items;
    });
    return outcome;
  }, []);

  const updateItemCounts = useCallback((key, field, delta) => {
    setItems((prev) => updateCartItemCounts(prev, key, field, delta));
  }, []);

  const removeItem = useCallback((key) => {
    setItems((prev) => removeCartItem(prev, key));
  }, []);

  const removeItems = useCallback((keys) => {
    setItems((prev) => removeCartItems(prev, keys));
  }, []);

  const toggleItemSelected = useCallback((key) => {
    setItems((prev) => toggleCartItemSelected(prev, key));
  }, []);

  const toggleAllSelected = useCallback((checked) => {
    setItems((prev) => toggleAllCartItemsSelected(prev, checked));
  }, []);

  const replaceItemSchedule = useCallback((oldKey, nextSchedule) => {
    let outcome = { merged: false, clamped: false };
    setItems((prev) => {
      const res = replaceCartItemSchedule(prev, oldKey, nextSchedule);
      outcome = { merged: res.merged, clamped: res.clamped };
      return res.items;
    });
    return outcome;
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalGuests = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.adults_count || 1) + Number(item.children_count || 0), 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      itemCount: items.length,
      totalGuests,
      isOpen,
      openCart,
      closeCart,
      addItem,
      updateItemCounts,
      removeItem,
      removeItems,
      replaceItemSchedule,
      toggleItemSelected,
      toggleAllSelected,
      clearCart,
    }),
    [
      items,
      totalGuests,
      isOpen,
      openCart,
      closeCart,
      addItem,
      updateItemCounts,
      removeItem,
      removeItems,
      replaceItemSchedule,
      toggleItemSelected,
      toggleAllSelected,
      clearCart,
    ]
  );

  return <TourCartContext.Provider value={value}>{children}</TourCartContext.Provider>;
}

export function useTourCart() {
  return useContext(TourCartContext);
}
