import React, { useState } from 'react';
import type { AuthSession, PersonProfile } from '../core/types';
import ModalShell from './shared/ModalShell';
import AccountSettingsContent from './account/AccountSettingsContent';

export interface AccountSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: AuthSession;
  profile: PersonProfile | null;
  onProfileUpdated: (profile: PersonProfile, session: AuthSession) => void;
  onLogout: () => void;
  onStartRegisterNewAccount: () => void;
}

const AccountSwitchModal: React.FC<AccountSwitchModalProps> = ({
  isOpen,
  onClose,
  session,
  profile,
  onProfileUpdated,
  onLogout,
  onStartRegisterNewAccount,
}) => {
  const [busy, setBusy] = useState(false);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      busy={busy}
      mobileVariant="sheet"
      maxWidthClass="max-w-3xl"
      panelClassName="bg-obsidian-elevated border border-amber-500/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
    >
      <AccountSettingsContent
        mode="modal"
        session={session}
        profile={profile}
        onProfileUpdated={onProfileUpdated}
        onLogout={onLogout}
        onStartRegisterNewAccount={onStartRegisterNewAccount}
        onClose={onClose}
        onBusyChange={setBusy}
      />
    </ModalShell>
  );
};

export default AccountSwitchModal;
