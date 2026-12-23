const Icon = ({ children, ...props }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" {...props}>{children}</svg>
);

export const ArrowIcon = () => (
  <Icon className="arrow" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 12h14M13 6l6 6-6 6" /></Icon>
);
export const OutIcon = () => (
  <Icon className="arrow arrow-out" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M7 17 17 7M8 7h9v9" /></Icon>
);
export const DownloadIcon = () => (
  <Icon fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 4v11M6.5 10.5 12 16l5.5-5.5M5 20h14" /></Icon>
);
