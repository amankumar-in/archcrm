/**
 * ArchCRM logo: a measuring tape curling into a lowercase "a", with the
 * "Arch" + "CRM" wordmark. Colors come from ADS tokens (see base.css).
 * The mark's geometry lives in design/logo/build.py.
 */
import { LogoMarkSvg } from './LogoMarkSvg';

export function LogoMark({ className = 'logo-mark' }: { className?: string }) {
  return <LogoMarkSvg className={className} />;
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
