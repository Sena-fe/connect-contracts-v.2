import copilotLogo from '@/assets/ai/copilot-logo.jpg';

export function AiProviderIcon({ className = 'size-5' }: { className?: string }) {
  return <span aria-hidden="true" className={`inline-grid shrink-0 place-items-center overflow-hidden rounded bg-white ${className}`}>
    <img src={copilotLogo} alt="" className="h-full w-full scale-125 object-cover" />
  </span>;
}
