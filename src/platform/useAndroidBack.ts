import { useEffect } from 'react';
import { androidBuild } from './environment';

export interface AndroidBackState {
  adventure: boolean;
  bookDetails: boolean;
  busy: boolean;
  genresOpen: boolean;
  searchOpen: boolean;
  section?: string;
  settingsOpen: boolean;
  shelfLayoutPickerOpen: boolean;
  closeSettings: () => void;
  closeShelfLayoutPicker: () => void;
  closeBookDetails: () => void;
  leaveAdventure: () => void;
  closeSearch: () => void;
  closeGenres: () => void;
  goToShelf: () => void;
}

/**
 * Handles the `kalandpolc:android-back` event sent by MainActivity: closes the topmost layer, otherwise
 * steps back one screen. Only active in the Android build.
 */
export function useAndroidBack(state: AndroidBackState) {
  const {
    adventure,
    bookDetails,
    busy,
    genresOpen,
    searchOpen,
    section,
    settingsOpen,
    shelfLayoutPickerOpen,
    closeSettings,
    closeShelfLayoutPicker,
    closeBookDetails,
    leaveAdventure,
    closeSearch,
    closeGenres,
    goToShelf,
  } = state;

  useEffect(() => {
    if (!androidBuild) return;

    function handleBack() {
      // A layer that is not a native <dialog> (the save dialog) handles the event itself.
      if (document.querySelector('[data-android-back-layer]')) return;
      const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
      const dialog = dialogs[dialogs.length - 1];
      if (dialog) {
        dialog.close();
      } else if (shelfLayoutPickerOpen) {
        closeShelfLayoutPicker();
      } else if (settingsOpen) {
        const choices = document.querySelector<HTMLDetailsElement>('.settings-startup[open]');
        if (choices) {
          choices.open = false;
          choices.querySelector('summary')?.focus();
        } else closeSettings();
      } else if (bookDetails) {
        if (!busy) closeBookDetails();
      } else if (adventure) {
        const back = document.querySelector<HTMLButtonElement>('button[data-android-back]');
        if (back) back.click();
        else leaveAdventure();
      } else if (section === 'shelf' && searchOpen) {
        closeSearch();
      } else if (section === 'shelf' && genresOpen) {
        closeGenres();
      } else if (section === 'resume' || section === 'characters') {
        goToShelf();
      }
    }

    window.addEventListener('kalandpolc:android-back', handleBack);
    return () => window.removeEventListener('kalandpolc:android-back', handleBack);
    // The callbacks only call state setters, so they are intentionally not dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adventure, bookDetails, busy, genresOpen, searchOpen, section, settingsOpen, shelfLayoutPickerOpen]);
}
