const Line = ({ children, ...p }) => <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="miter" aria-hidden="true" {...p}>{children}</svg>;

export const ArrowIcon = () => <Line className="icon arrow"><path d="M4 12h15M13 6l6 6-6 6" /></Line>;
export const OutIcon = () => <Line className="icon arrow-out"><path d="M7 17 17 7M8 7h9v9" /></Line>;
export const DownloadIcon = () => <Line><path d="M12 3v12M6.5 10 12 15.5 17.5 10M4 20h16" /></Line>;
export const CopyIcon = () => <Line><path d="M9 9h11v11H9zM5.5 15H4V4h11v1.5" /></Line>;
export const CheckIcon = () => <Line strokeWidth="2.2"><path d="m4.5 12.5 5 5L20 7" /></Line>;
export const CloseIcon = () => <Line><path d="M5 5l14 14M19 5 5 19" /></Line>;
export const GearIcon = () => <Line><path d="M4 7h9M17 7h3M4 17h3M11 17h9M13 4.5h4v5h-4zM7 14.5h4v5H7z" /></Line>;
export const CapIcon = () => <Line strokeWidth="1.3" strokeLinejoin="round"><path d="M12 4 1.800 9 12 14l10.200-5zM6 11.200v5.300c0 1.300 2.700 2.700 6 2.700s6-1.400 6-2.700v-5.300M22.200 9v6.200M22.200 15.200l-1 3h2z" /></Line>;
export const SoundIcon = ({ off }) => <Line><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" />{off ? <path d="m16 9.5 5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}</Line>;

const tabs = {
  games: <path d="M3 5h18v11H3zM8 20h8M7 9v3M5.5 10.5h3M15 9.5h.01M17.5 11.5h.01" />,
  play: <path d="M12 3 21 8v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8" />,
  about: <path d="M12 3a4 4 0 0 1 4 4c0 2.6-1.8 4.6-4 4.6S8 9.600 8 7a4 4 0 0 1 4-4zM4 21c.6-4.600 3.600-6.800 8-6.800s7.400 2.200 8 6.800" />,
  careers: <path d="M3 20h5v-4.500h4.500V11H17V6h4M17 3v3" />,
  systems: <path d="M12 4v5M12 15v5M5 7l4.500 3.200M19 7l-4.500 3.200M5.500 18l4-3.500M18.500 18l-4-3.500M12 9l3 3-3 3-3-3z" />,
  contact: <path d="M3 5.500h18v13H3zM3.500 6 12 13l8.500-7" />,
  options: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M13 4.500h4v5h-4zM7 14.500h4v5H7z" />,
  more: <path d="M12 2.500l3 3-3 3-3-3zM5.500 9l3 3-3 3-3-3zM18.500 9l3 3-3 3-3-3zM12 15.500l3 3-3 3-3-3z" />,
  resume: <path d="M5 3h10l4 4v14H5zM14.500 3v4.500H19M8.500 12h7M8.500 16h7" />,
};
export const TabIcon = ({ name }) => <Line>{tabs[name]}</Line>;

export const LinkedInIcon = () => <svg className="icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M0 1.146C0 .513.526 0 1.175 0h13.65C15.474 0 16 .513 16 1.146v13.708c0 .633-.526 1.146-1.175 1.146H1.175C.526 16 0 15.487 0 14.854zm4.943 12.248V6.169H2.542v7.225zm-1.200-8.212c.837 0 1.358-.554 1.358-1.248-.015-.709-.520-1.248-1.342-1.248S2.400 3.226 2.400 3.934c0 .694.521 1.248 1.327 1.248zm4.908 8.212V9.359c0-.216.016-.432.080-.586.173-.431.568-.878 1.232-.878.869 0 1.216.662 1.216 1.634v3.865h2.401V9.250c0-2.220-1.184-3.252-2.764-3.252-1.274 0-1.845.700-2.165 1.193v.025h-.016l.016-.025V6.169h-2.400c.030.678 0 7.225 0 7.225z" /></svg>;
export const GitHubIcon = () => <svg className="icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.580 0 0 3.580 0 8c0 3.540 2.290 6.530 5.470 7.590.400.070.550-.170.550-.380 0-.190-.010-.820-.010-1.490-2.010.370-2.530-.490-2.690-.940-.090-.230-.480-.940-.820-1.130-.280-.150-.680-.520-.010-.530.630-.010 1.080.580 1.230.820.720 1.210 1.870.870 2.330.660.070-.520.280-.870.510-1.070-1.780-.200-3.640-.890-3.640-3.950 0-.870.310-1.590.820-2.150-.080-.200-.360-1.020.080-2.120 0 0 .670-.210 2.200.820.640-.180 1.320-.270 2-.270s1.360.090 2 .270c1.530-1.040 2.200-.820 2.200-.820.440 1.100.160 1.920.080 2.120.510.560.820 1.270.820 2.150 0 3.070-1.870 3.750-3.650 3.950.290.250.540.730.540 1.480 0 1.070-.010 1.930-.010 2.200 0 .210.150.460.550.380A8.010 8.010 0 0 0 16 8c0-4.420-3.580-8-8-8" /></svg>;
