// The Kisti logo: dark lettering in light mode, light lettering in dark mode.
export default function Logo({ className = 'h-9' }) {
  return (
    <span className="inline-flex items-center">
      <img src="/brand/kisti-mark-dark-text.png" alt="কিস্তি Kisti" className={className + ' w-auto dark:hidden'} />
      <img src="/brand/kisti-mark-light-text.png" alt="কিস্তি Kisti" className={className + ' hidden w-auto dark:block'} />
    </span>
  );
}
