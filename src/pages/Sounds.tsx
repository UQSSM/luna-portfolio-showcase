import { MixManager } from '../sounds/MixManager'
import { SoundLibrary } from '../sounds/SoundLibrary'
import { soundArt } from '../sounds/visuals'
import { useI18n } from '../i18n'
import { soundsMessages as m } from '../i18n/messages/sounds'
import '../sounds/mixer.css'
import './sounds.css'

export function Sounds() {
  const { t } = useI18n()

  return (
    <div className="sounds-page">
      <header className="page-heading sounds-hero" style={soundArt('Nature', '#405681', 'ocean-waves')}>
        <div className="sounds-hero__content">
          <div className="sounds-hero__row">
            <h1>{t(m.title)}</h1>
            <a className="button button--secondary" href="#browse-sounds" aria-label={t(m.browse)}>
              <span className="sounds-hero__browse-wide">{t(m.browse)}</span>
              <span className="sounds-hero__browse-short">{t(m.browseCompact)}</span>
            </a>
          </div>
          <p>{t(m.subtitle)}</p>
        </div>
      </header>

      <MixManager />
      <SoundLibrary />
    </div>
  )
}

export default Sounds
