/** A beer mug whose foam is a crown. public/icons and favicon.ico hold the same drawing. */
export function Logo({ size = 96 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 100 100" fill="none">
      <path d="M66 52h9a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8h-9" stroke="#fffcf4" strokeWidth="7" />
      <path d="M22 44h46v36a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8z" fill="#ffc84a" />
      <path d="M36 58v17M54 58v17" stroke="#1c1026" strokeWidth="5" strokeLinecap="round" />
      <path d="M19 20l13 10 13-15 13 15 13-10-3 26H22z" fill="#fffcf4" stroke="#fffcf4" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}
