// Logo: una imagen para el modo claro y otra para el oscuro; index.css muestra la que corresponde.
export default function Logo({ alto = 'h-7', className = '' }) {
  return (
    <span className={`inline-flex ${className}`}>
      <img src="/logos/trackly-logo.png" alt="Trackly" className={`logo-modo-claro ${alto} w-auto`} />
      <img src="/logos/trackly-logo-oscuro.png" alt="Trackly" className={`logo-modo-oscuro ${alto} w-auto`} />
    </span>
  )
}
