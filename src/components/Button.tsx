import React from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'custom';
type ButtonSize = 'small' | 'medium' | 'icon';

type ButtonProps = React.ComponentPropsWithoutRef<'button'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'custom', size = 'medium', className = '', type = 'button', ...props }, ref,
) {
  const classes = variant === 'custom'
    ? className
    : `button button--${variant} button--${size} ${className}`;
  return <button ref={ref} type={type} className={classes || undefined} {...props} />;
});
