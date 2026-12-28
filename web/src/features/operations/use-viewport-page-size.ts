import { useLayoutEffect, useRef, useState } from 'react';

export function useViewportPageSize(enabled: boolean, toolbarSelector: string, extraSelector?: string, extraSpace = 0) {
  const pageRef = useRef<HTMLDivElement>(null);
  const [pageSize, setPageSize] = useState(3);

  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!page || !enabled) return;
    const header = page.querySelector<HTMLElement>('.page-header');
    const toolbar = page.querySelector<HTMLElement>(toolbarSelector);
    const panelHeader = page.querySelector<HTMLElement>('.ops-resource .panel__header');
    const measure = () => {
      // Auto-height pages must not resize their own query in response to new rows.
      if (window.matchMedia('(max-width: 992px), (max-height: 720px)').matches) {
        setPageSize(10);
        return;
      }
      const panel = page.querySelector<HTMLElement>('.ops-resource');
      const firstRow = page.querySelector<HTMLElement>('.data-table tbody tr');
      if (!panel || !firstRow) return;
      const panelStyle = getComputedStyle(panel);
      const height = (element: HTMLElement | null, fallback = 0) => element?.getBoundingClientRect().height ?? fallback;
      const margin = (element: HTMLElement | null) => element ? parseFloat(getComputedStyle(element).marginBottom) || 0 : 0;
      const occupied = height(header) + margin(header) + height(toolbar) + margin(toolbar)
        + height(panelHeader, 50) + margin(panelHeader)
        + parseFloat(panelStyle.paddingTop) + parseFloat(panelStyle.paddingBottom)
        + height(page.querySelector<HTMLElement>('.data-table thead'), 48)
        + height(page.querySelector<HTMLElement>('.table-footer'), 52)
        + (extraSelector ? [...page.querySelectorAll<HTMLElement>(extraSelector)].reduce((sum, element) => sum + height(element) + margin(element), 0) : 0)
        + extraSpace + 12;
      const rowHeight = height(firstRow, 58);
      setPageSize(Math.max(1, Math.min(20, Math.floor((page.clientHeight - occupied) / rowHeight))));
    };
    const resize = new ResizeObserver(measure);
    for (const element of [page, header, toolbar, panelHeader]) if (element) resize.observe(element);
    const mutations = new MutationObserver(measure);
    mutations.observe(page, { childList: true, subtree: true });
    measure();
    return () => { resize.disconnect(); mutations.disconnect(); };
  }, [enabled, toolbarSelector, extraSelector, extraSpace]);

  return { pageRef, pageSize };
}
