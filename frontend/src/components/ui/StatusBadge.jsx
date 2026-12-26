import { Badge } from './Badge';

export function StatusBadge({ variant = 'neutral', children, pulse = false, className }) {
  return (
    <Badge variant={variant} dot pulse={pulse} className={className}>
      {children}
    </Badge>
  );
}

export default StatusBadge;
