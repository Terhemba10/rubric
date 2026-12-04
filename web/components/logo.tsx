// The same drawing as public/logo.svg.
export function Logo({ size = 32 }: { size?: number }) {
  const seats = [
    [5.6, 19, 1.9], [6.9, 13.7, 1.9], [10.6, 9.9, 1.9], [16, 8.4, 2.6], [21.4, 9.9, 1.9], [25.1, 13.7, 1.9], [26.4, 19, 1.9],
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#4338CA" />
      {seats.map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} fill="#FFFFFF" />
      ))}
      <path d="M12.6 19.4l2.4 2.4 4.6-4.9" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
