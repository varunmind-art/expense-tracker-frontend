const BrandMark = ({ className = 'h-7 w-7' }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="1.5"
      y="1.5"
      width="25"
      height="25"
      rx="6.5"
      className="fill-slate-900 dark:fill-slate-100 glass:fill-white/15 stroke-slate-900 dark:stroke-slate-100 glass:stroke-white/30"
      strokeWidth="1.5"
    />
    <path
      d="M8.5 9.5H19.5M8.5 13.5H16.5M12.5 9.5C14.7 9.5 16 10.7 16 12.6C16 14.6 14.5 15.8 11.9 15.8H9.2L15.8 20.5"
      className="stroke-white dark:stroke-slate-900 glass:stroke-emerald-300"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export default BrandMark;
