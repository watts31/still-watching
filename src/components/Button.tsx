import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'frosted';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: ReactNode;
  /** Square, icon-only. Requires aria-label. */
  iconOnly?: boolean;
  grow?: boolean;
}

/**
 * Primary = white, for the screen's one main verb (Mark Watched).
 * Secondary = quiet fill. Frosted = only over imagery.
 */
export function Button({ variant = 'secondary', icon, iconOnly, grow, className = '', children, ...rest }: ButtonProps) {
  const cls = ['btn', `btn--${variant}`, iconOnly && 'btn--icon', grow && 'btn--grow', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} {...rest}>
      {icon}
      {!iconOnly && children}
    </button>
  );
}
