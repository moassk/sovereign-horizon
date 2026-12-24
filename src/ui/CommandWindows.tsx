/** The wide windows for the player's economy and forces: every spending and military control. */
import { WINDOWS_AR } from '../i18n/ar';
import { WideModal } from './components/WideModal';
import { EconomyPolicyTab } from './EconomyPolicyTab';
import { MilitaryTab } from './MilitaryTab';
import { useSimStore } from './store';

export function CommandWindows() {
  const open = useSimStore((s) => s.commandWindow);
  const setOpen = useSimStore((s) => s.setCommandWindow);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playing = useSimStore((s) => s.phase === 'playing');

  const close = () => {
    // The tank designer opens on top of the forces window, so Escape closes it first.
    const st = useSimStore.getState();
    if (st.tankCustomizerOpen) st.setTankCustomizerOpen(false);
    else setOpen(null);
  };

  if (!playing) return null;

  return (
    <>
      <WideModal open={open === 'economy'} title={WINDOWS_AR.economyTitle} onClose={close}>
        <div className="mx-auto max-w-2xl">
          <EconomyPolicyTab countryIndex={playerCountry} isPlayer />
        </div>
      </WideModal>
      <WideModal open={open === 'forces'} title={WINDOWS_AR.forcesTitle} onClose={close}>
        <div className="mx-auto max-w-2xl">
          <MilitaryTab countryIndex={playerCountry} isPlayer />
        </div>
      </WideModal>
    </>
  );
}
