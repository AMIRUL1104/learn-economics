export default function Spinner({ label = "Loading", size = 20 }) {
  return (
    <span role="status" aria-label={label} className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className="animate-spin rounded-full border-2 border-current border-r-transparent"
        style={{ width: size, height: size }}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
