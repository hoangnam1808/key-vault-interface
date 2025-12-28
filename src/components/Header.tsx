import { ConnectButton } from '@rainbow-me/rainbowkit';

type HeaderProps = {
  onAddClick: () => void;
};

export function Header({ onAddClick }: HeaderProps) {
  return (
    <>
      <header className="key-vault-topbar">
        <div className="topbar-content">
          <div className="topbar-title">
            <h1></h1>
          </div>
          <div className="topbar-actions">
            <ConnectButton />
          </div>
        </div>
      </header>

      <aside className="key-vault-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <div className="logo-icon">
              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
              </svg>
            </div>
            <div>
              <h2 className="sidebar-title">KeyVault</h2>
              <p className="sidebar-subtitle">Secure Credentials</p>
            </div>
          </div>
        </div>
        
        <nav className="sidebar-nav">
          <button 
            type="button" 
            className="sidebar-action-button" 
            onClick={onAddClick}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span>New Entry</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-info">
            <p className="sidebar-info-text">
              Powered by <strong>FHE</strong>
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
