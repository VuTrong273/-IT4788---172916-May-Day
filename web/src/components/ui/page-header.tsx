import type { ReactNode } from 'react';

export function PageHeader({ eyebrow, title, description, actions, showTitle = false }: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  showTitle?: boolean;
}) {
  if (!showTitle && !description && !actions) return <h1 className="sr-only">{title}</h1>;

  return (
    <header className={`page-header${showTitle ? '' : ' page-header--compact'}`}>
      <div className="page-header__copy">
        {showTitle && eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1 className={showTitle ? undefined : 'sr-only'}>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="page-header__actions">{actions}</div> : null}
    </header>
  );
}
