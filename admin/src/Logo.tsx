/**
 * ArchCRM logo: a wall corner from a floor plan sheltering an arched doorway,
 * with the "Arch" + "CRM" wordmark. Colors come from ADS tokens (see shell.css).
 */
export function LogoMark({ className = 'logo-mark' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path className="logo-wall" d="M6 42V6h36" />
      <path className="logo-arch" d="M18 42V30a8 8 0 0 1 16 0v12" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <LogoMark />
      <span className="logo-word">
        <span className="logo-word-strong">Arch</span>
        <span className="logo-word-light">CRM</span>
      </span>
    </span>
  );
}
