import { useState } from 'react';
import lantern from '../../adventures/lantern-keeper/manifest.json';
import signal from '../../adventures/csendes-jel/manifest.json';
import clock from '../../adventures/haromszor-ellopott-ora/manifest.json';
import night from '../../adventures/orokolt-ejszaka/manifest.json';
import { adventureManifestSchema } from './adventure';
import { Bookshelf } from './Bookshelf';
import { useLanguage } from './language';
import { PlatformHeading } from './PlatformHeading';
import { shelfLayouts, type ShelfLayout } from './shelfLayouts';
import lanternCover from './shelf-preview/lantern-keeper.webp';
import signalCover from './shelf-preview/csendes-jel.webp';
import clockCover from './shelf-preview/haromszor-ellopott-ora.webp';
import nightCover from './shelf-preview/orokolt-ejszaka.webp';

const previewBooks = [
  { manifest: adventureManifestSchema.parse(lantern), coverUrl: lanternCover, builtIn: true },
  { manifest: adventureManifestSchema.parse(signal), coverUrl: signalCover, builtIn: true },
  { manifest: adventureManifestSchema.parse(clock), coverUrl: clockCover, builtIn: true },
  { manifest: adventureManifestSchema.parse(night), coverUrl: nightCover, builtIn: true },
];

const choices = Object.keys(shelfLayouts) as ShelfLayout[];

export function ShelfLayoutPicker({
  current,
  onBack,
  onApply,
}: {
  current: ShelfLayout;
  onBack: () => void;
  onApply: (value: ShelfLayout) => void;
}) {
  const { locale, t } = useLanguage();
  const [selected, setSelected] = useState(current);
  const title = t('Polc elrendezése', 'Shelf layout');

  return (
    <>
      <PlatformHeading title={title} onBack={onBack} />
      <div className="settings-content shelf-picker">
        <section className="shelf-picker__preview" aria-labelledby="shelf-preview-heading">
          <div className="shelf-picker__caption">
            <h2 id="shelf-preview-heading">{t('Előnézet', 'Preview')}</h2>
            <span>{shelfLayouts[selected][locale]}</span>
          </div>
          <div className="shelf-picker__viewport" key={selected}>
            <div className="shelf-picker__shelf">
              <Bookshelf layout={selected} entries={previewBooks} />
            </div>
          </div>
        </section>

        <fieldset className="shelf-picker__options" aria-label={title}>
          {choices.map((value) => (
            <label key={value} className="shelf-picker__option">
              <input
                type="radio"
                name="shelf-layout"
                checked={selected === value}
                onChange={() => setSelected(value)}
              />
              <span>{shelfLayouts[value][locale]}</span>
            </label>
          ))}
        </fieldset>

        <button
          type="button"
          className="btn btn--primary shelf-picker__apply"
          onClick={() => onApply(selected)}
        >
          {t('Alkalmazás', 'Apply')}
        </button>
      </div>
    </>
  );
}
