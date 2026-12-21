import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

const PageTitleContext = createContext(null);

export function PageTitleProvider({ children }) {
  const [pageTitle, setPageTitle] = useState("");
  const value = useMemo(() => ({ pageTitle, setPageTitle }), [pageTitle]);
  return <PageTitleContext.Provider value={value}>{children}</PageTitleContext.Provider>;
}

export function usePageTitleValue() {
  return useContext(PageTitleContext);
}

/**
 * Push a page's title to the shared layout topbar.
 * Cleanup only clears the value if it is still the title owned by this page.
 */
export function usePageTitle(title) {
  const context = useContext(PageTitleContext);
  const setPageTitle = context?.setPageTitle;
  const nextTitle = title || "";

  useEffect(() => {
    if (!setPageTitle) return undefined;
    setPageTitle(nextTitle);
    return () => {
      setPageTitle((current) => (current === nextTitle ? "" : current));
    };
  }, [setPageTitle, nextTitle]);
}