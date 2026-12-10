import { BarChart3, FilePlus2, FileText, Layers } from 'lucide-react';
import workshopBg from '../../assets/images/login-bg-workshop.jpg';
import gearBlueprintImg from '../../assets/images/login-gear-blueprint.jpg';
import logoImg from '../../assets/images/mechtech-logo.jpg';
import './AuthLayout.css';

const CAPABILITY_TILES = [
  { icon: FilePlus2, label: 'Create Quotation' },
  { icon: Layers, label: 'Manage Versions' },
  { icon: BarChart3, label: 'Track Status' },
  { icon: FileText, label: 'Generate PDF' },
];

export function AuthLayout({ children }) {
  return (
    <div
      className="auth-layout"
      style={{ backgroundImage: `url(${workshopBg})` }}
    >
      <div className="auth-shell">
        <aside className="auth-brand-panel">
          <div
            className="auth-gear-bg"
            style={{ backgroundImage: `url(${gearBlueprintImg})` }}
            aria-hidden="true"
          />
          <div className="auth-gear-overlay" aria-hidden="true" />

          <div className="auth-brand-main">
            <div className="auth-logo-header">
              <img src={logoImg} alt="MechTech Engineers" className="auth-brand-logo" />
              <div className="auth-subtitle-divider">
                <span>Quotation Management Software</span>
              </div>
            </div>

            <h2 className="auth-hero-title">
              Create. Manage. Track.
              <br />
              <span className="auth-hero-highlight">Quotations</span> Effortlessly.
            </h2>

            <p className="auth-hero-desc">
              A complete quotation management solution for engineering and
              manufacturing businesses.
            </p>
          </div>

          <div className="auth-tiles-col" aria-hidden="true">
            {CAPABILITY_TILES.map(({ icon: Icon, label }) => (
              <div key={label} className="auth-tile">
                <Icon size={21} strokeWidth={1.75} />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </aside>

        <main className="auth-content-panel">{children}</main>
      </div>
    </div>
  );
}

export default AuthLayout;
