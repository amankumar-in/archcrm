/**
 * ArchCRM's own buttons. Every button in the app is one of these four, so their look is set in one place
 * (styles/ui.css, classes .btn*). The props are the ones the screens already used.
 */
import Tooltip from '@atlaskit/tooltip';
import type { NewCoreIconProps } from './icons';
import { showMissing } from './show-missing';
import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ComponentType, type ReactNode, type Ref } from 'react';
import { Link } from 'react-router';

export type ButtonAppearance = 'default' | 'primary' | 'subtle' | 'danger' | 'warning' | 'discovery';
type IconType = ComponentType<NewCoreIconProps>;

interface Shared {
  appearance?: ButtonAppearance;
  /** "compact" is the small size used inside rows and cards. */
  spacing?: 'default' | 'compact';
  isDisabled?: boolean;
  isSelected?: boolean;
  isLoading?: boolean;
  shouldFitContainer?: boolean;
  testId?: string;
}

interface WithText extends Shared {
  iconBefore?: IconType;
  iconAfter?: IconType;
  children?: ReactNode;
}

interface WithIcon extends Shared {
  icon: IconType;
  /** What the button does, read out and shown on hover. */
  label: string;
  shape?: 'default' | 'circle';
  isTooltipDisabled?: boolean;
  tooltip?: { position?: 'top' | 'bottom' | 'left' | 'right' };
}

type NativeButton = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled' | 'className' | 'style' | 'children'>;
type NativeLink = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'style' | 'children' | 'href'> & { href: string };

export type ButtonProps = WithText & NativeButton;
export type IconButtonProps = WithIcon & NativeButton;
export type LinkButtonProps = WithText & NativeLink;
export type LinkIconButtonProps = WithIcon & NativeLink;

function cls(p: Shared, extra = '') {
  return [
    'btn',
    `btn-${p.appearance ?? 'default'}`,
    p.spacing === 'compact' ? 'btn-sm' : '',
    p.isSelected ? 'is-selected' : '',
    p.isLoading ? 'is-loading' : '',
    p.shouldFitContainer ? 'btn-fill' : '',
    extra,
  ]
    .filter(Boolean)
    .join(' ');
}

function Inner({ iconBefore: Before, iconAfter: After, isLoading, children }: Pick<WithText, 'iconBefore' | 'iconAfter' | 'isLoading' | 'children'>) {
  return (
    <>
      {isLoading && <span className="btn-spin" aria-hidden="true" />}
      {Before && (
        <span className="btn-ic">
          <Before label="" color="currentColor" />
        </span>
      )}
      {children != null && children !== false && <span className="btn-text">{children}</span>}
      {After && (
        <span className="btn-ic">
          <After label="" color="currentColor" />
        </span>
      )}
    </>
  );
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { appearance, spacing, isDisabled, isSelected, isLoading, shouldFitContainer, testId, iconBefore, iconAfter, children, type = 'button', ...rest },
  ref,
) {
  // The main button of a form still answers while something is missing: it goes there.
  const waiting = Boolean(isDisabled) && !isLoading && appearance === 'primary';
  return (
    <button
      {...rest}
      onClick={
        waiting
          ? (e) => {
              e.preventDefault();
              showMissing(e.currentTarget);
            }
          : rest.onClick
      }
      ref={ref}
      type={type}
      className={cls({ appearance, spacing, isSelected, isLoading, shouldFitContainer }, waiting ? 'is-waiting' : '')}
      disabled={(isDisabled && !waiting) || isLoading}
      aria-disabled={waiting || undefined}
      aria-busy={isLoading || undefined}
      aria-pressed={isSelected && rest['aria-expanded'] === undefined ? true : undefined}
      data-testid={testId}
    >
      <Inner iconBefore={iconBefore} iconAfter={iconAfter} isLoading={isLoading}>
        {children}
      </Inner>
    </button>
  );
});
export default Button;

function withTip(label: string, off: boolean | undefined, position: 'top' | 'bottom' | 'left' | 'right' | undefined, node: JSX.Element) {
  // A finger cannot hover: the tip would only stay open over what the press opened.
  return off || window.matchMedia?.('(hover: none)').matches ? node : (
    <Tooltip content={label} position={position ?? 'bottom'} hideTooltipOnClick>
      {node}
    </Tooltip>
  );
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { appearance, spacing, isDisabled, isSelected, isLoading, shouldFitContainer, testId, icon: Icon, label, shape, isTooltipDisabled, tooltip, type = 'button', ...rest },
  ref,
) {
  return withTip(
    label,
    isTooltipDisabled,
    tooltip?.position,
    <button
      {...rest}
      ref={ref}
      type={type}
      className={cls({ appearance: appearance ?? 'subtle', spacing, isSelected, isLoading, shouldFitContainer }, shape === 'circle' ? 'btn-icon btn-round' : 'btn-icon')}
      disabled={isDisabled || isLoading}
      aria-label={label}
      data-testid={testId}
    >
      {isLoading ? <span className="btn-spin" aria-hidden="true" /> : <span className="btn-ic"><Icon label="" color="currentColor" /></span>}
    </button>,
  );
});

/** Links inside the app move without reloading the page; anything else is a normal link. */
function Anchor({ href, linkRef, children, ...rest }: NativeLink & { className: string; linkRef: Ref<HTMLAnchorElement>; children: ReactNode; 'data-testid'?: string }) {
  const inApp = href.startsWith('/') && !href.startsWith('//') && !rest.target && rest.download === undefined;
  return inApp ? (
    <Link {...rest} ref={linkRef} to={href}>
      {children}
    </Link>
  ) : (
    <a {...rest} ref={linkRef} href={href} rel={rest.rel ?? (rest.target === '_blank' ? 'noreferrer' : undefined)}>
      {children}
    </a>
  );
}

export const LinkButton = forwardRef<HTMLAnchorElement, LinkButtonProps>(function LinkButton(
  { appearance, spacing, isDisabled, isSelected, isLoading, shouldFitContainer, testId, iconBefore, iconAfter, children, href, ...rest },
  ref,
) {
  return (
    <Anchor {...rest} href={href} linkRef={ref} className={cls({ appearance, spacing, isSelected, isLoading, shouldFitContainer }, isDisabled ? 'is-disabled' : '')} aria-disabled={isDisabled || undefined} data-testid={testId}>
      <Inner iconBefore={iconBefore} iconAfter={iconAfter} isLoading={isLoading}>
        {children}
      </Inner>
    </Anchor>
  );
});

export const LinkIconButton = forwardRef<HTMLAnchorElement, LinkIconButtonProps>(function LinkIconButton(
  { appearance, spacing, isDisabled, isSelected, isLoading, shouldFitContainer, testId, icon: Icon, label, shape, isTooltipDisabled, tooltip, href, ...rest },
  ref,
) {
  return withTip(
    label,
    isTooltipDisabled,
    tooltip?.position,
    <Anchor {...rest} href={href} linkRef={ref} className={cls({ appearance: appearance ?? 'subtle', spacing, isSelected, isLoading, shouldFitContainer }, `${shape === 'circle' ? 'btn-icon btn-round' : 'btn-icon'}${isDisabled ? ' is-disabled' : ''}`)} aria-label={label} aria-disabled={isDisabled || undefined} data-testid={testId}>
      <span className="btn-ic"><Icon label="" color="currentColor" /></span>
    </Anchor>,
  );
});
