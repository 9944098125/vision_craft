import { Sparkles } from 'lucide-react';
import { Button, Tooltip } from '@/components/ui';

export function AIAssistButton({
  label = 'AI Assist',
  disabled = false,
  unavailable = false,
  size = 'sm',
  variant = 'secondary',
  className = '',
  onClick,
  ariaLabel,
}) {
  const btn = (
    <Button
      type="button"
      size={size}
      variant={variant}
      disabled={disabled}
      aria-label={ariaLabel || label}
      leftIcon={<Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />}
      className={className}
      onClick={onClick}
    >
      {label}
    </Button>
  );

  if (unavailable) {
    return (
      <Tooltip content="AI assistance is currently disabled or unavailable — click to see details">
        {btn}
      </Tooltip>
    );
  }

  return btn;
}

export default AIAssistButton;
